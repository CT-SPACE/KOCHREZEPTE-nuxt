
import { getPersonalRecipesFromDB } from '../utils/personal.service'

const API = 'https://www.themealdb.com/api/json/v1/1'

const isOpen = ref(false)
const query = ref('')
const countryFilter = ref('')
const categoryFilter = ref('')
const ingredientFilter = ref('')

const countries = ref([])
const categories = ref([])
const ingredientsList = ref([])

const results = ref([])
const loading = ref(false)
const listsLoaded = ref(false)

const MIN_TERM_LENGTH = 3

const personalMeals = ref([])
const personalLoaded = ref(false)

let debounceTimer = null

const hasAnyFilter = computed(
    () =>
        !!query.value ||
        !!countryFilter.value ||
        !!categoryFilter.value ||
        !!ingredientFilter.value
)

async function fetchJson(url) {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Fehler beim Laden: ${url}`)
    return res.json()
}

async function loadLists() {
    if (listsLoaded.value) return
    try {
        const [catData, areaData, ingrData] = await Promise.all([
            fetchJson(`${API}/list.php?c=list`),
            fetchJson(`${API}/list.php?a=list`),
            fetchJson(`${API}/list.php?i=list`),
        ])

        categories.value = (catData.meals || [])
            .map((m) => m.strCategory)
            .filter(Boolean)
            .sort((a, b) => a.localeCompare(b))

        countries.value = ['Persönlich', ...(areaData.meals || [])
            .map((m) => m.strCountry)
            .filter(Boolean)
            .sort((a, b) => a.localeCompare(b))
        ]
        ingredientsList.value = (ingrData.meals || [])
            .map((m) => m.strIngredient)
            .filter(Boolean)
            .sort((a, b) => a.localeCompare(b))

        listsLoaded.value = true
    } catch (err) {
        console.error(err)
    }
}

async function loadPersonalMeals() {
    if (personalLoaded.value) return
    try {
        personalMeals.value = await getPersonalRecipesFromDB()
        personalLoaded.value = true
    } catch (err) {
        console.error(err)
    }
}

function intersectByIdMeal(lists) {
    if (lists.length === 0) return []
    if (lists.length === 1) return lists[0]

    return lists.reduce((acc, list) => {
        const ids = new Set(list.map((m) => m.idMeal))
        return acc.filter((m) => ids.has(m.idMeal))
    })
}

// async function enrichWithDetails(meals) {
//     const detailed = await Promise.all(
//         meals.map((m) => fetchJson(`${API}/lookup.php?i=${m.idMeal}`))
//     )
//     return detailed.map((d) => d.meals?.[0]).filter(Boolean)
// }

async function queryMatches() {
    if (!query.value) return null

    const nameReq = fetchJson(`${API}/search.php?s=${encodeURIComponent(query.value)}`)
    const extraReqs = []

    if (query.value.length >= MIN_TERM_LENGTH) {
        const q = query.value.toLowerCase()

        const matchedIngredients = ingredientsList.value
            .filter((i) => i.toLowerCase().includes(q))
            .slice(0, 6)
        const matchedCategories = categories.value
            .filter((c) => c.toLowerCase().includes(q))
            .slice(0, 6)
        const matchedCountries = countries.value
            .filter((c) => c !== 'Persönlich' && c.toLowerCase().includes(q))
            .slice(0, 6)

        extraReqs.push(
            ...matchedIngredients.map((i) => fetchJson(`${API}/filter.php?i=${encodeURIComponent(i)}`)),
            ...matchedCategories.map((c) =>
                fetchJson(`${API}/filter.php?c=${encodeURIComponent(c)}`).then((r) => ({
                    meals: (r.meals || []).map((m) => ({ ...m, strCategory: c })),
                }))
            ),
            ...matchedCountries.map((c) => fetchJson(`${API}/filter.php?a=${encodeURIComponent(c)}`))
        )
    }

    const responses = await Promise.all([nameReq, ...extraReqs])
    const merged = new Map()
    responses.flatMap((r) => r.meals || []).forEach((m) => merged.set(m.idMeal, m))

    return [...merged.values()]
    // return { meals: [...merged.values()], expanded: extraReqs.length > 0 }
}

function matchesPersonal(meal) {
    const q = query.value.trim().toLowerCase()

    const nameMatch = !q || meal.strMeal.toLowerCase().includes(q)
    const ingredientMatch =
        q.length >= MIN_TERM_LENGTH &&
        (meal.ingredientNames ?? []).some((i) => i.toLowerCase().includes(q))
    const categoryTextMatch =
        q.length >= MIN_TERM_LENGTH && !!meal.strCategory?.toLowerCase().includes(q)
    const queryMatch = !q || nameMatch || ingredientMatch || categoryTextMatch

    const categoryFilterMatch =
        !categoryFilter.value ||
        meal.strCategory?.toLowerCase() === categoryFilter.value.toLowerCase()

    const ingredientFilterMatch =
        !ingredientFilter.value ||
        (meal.ingredientNames ?? []).some(
            (i) => i.toLowerCase() === ingredientFilter.value.toLowerCase()
        )

    const countryFilterMatch = !countryFilter.value || meal.strCountry === countryFilter.value

    return queryMatch && categoryFilterMatch && ingredientFilterMatch && countryFilterMatch
}

async function performSearch() {
    if (!hasAnyFilter.value) {
        results.value = []
        return
    }

    loading.value = true

    try {
        const queryMeals = await queryMatches()

        const requests = []
        if (countryFilter.value && countryFilter.value !== 'Persönlich') {
            requests.push(
                fetchJson(`${API}/filter.php?a=${encodeURIComponent(countryFilter.value)}`)
            )
        }
        if (categoryFilter.value) {
            requests.push(
                fetchJson(`${API}/filter.php?c=${encodeURIComponent(categoryFilter.value)}`).then((r) => ({
                    meals: (r.meals || []).map((m) => ({ ...m, strCategory: categoryFilter.value })),
                }))
            )
        }
        if (ingredientFilter.value) {
            requests.push(
                fetchJson(`${API}/filter.php?i=${encodeURIComponent(ingredientFilter.value)}`)
            )
        }

        const responses = await Promise.all(requests)
        const otherLists = responses.map((r) => r.meals || [])
        const lists = queryMeals ? [queryMeals, ...otherLists] : otherLists
        const apiResults = intersectByIdMeal(lists)

        const personalResults = personalMeals.value.filter(matchesPersonal)

        results.value = [...personalResults, ...apiResults]
    } catch (err) {
        console.error(err)
        results.value = []
    } finally {
        loading.value = false
    }
}

function scheduleSearch() {
    clearTimeout(debounceTimer)
    debounceTimer = setTimeout(performSearch, 300)
}

async function openSearchLayer(initialQuery) {
    if (typeof initialQuery === 'string') {
        query.value = initialQuery
    }
    isOpen.value = true
    await Promise.all([loadLists(), loadPersonalMeals()])
    scheduleSearch()
}

function closeSearchLayer() {
    isOpen.value = false
    resetFilters()
}

function resetFilters() {
    query.value = ''
    countryFilter.value = ''
    categoryFilter.value = ''
    ingredientFilter.value = ''
    results.value = []
    clearTimeout(debounceTimer)
}

export function useRecipeSearch() {
    return {
        isOpen,
        query,
        countryFilter,
        categoryFilter,
        ingredientFilter,
        countries,
        categories,
        ingredientsList,
        results,
        loading,
        hasAnyFilter,
        openSearchLayer,
        closeSearchLayer,
        scheduleSearch,
        resetFilters,
    }
}
