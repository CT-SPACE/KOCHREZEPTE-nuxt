<script setup lang="ts">
import { loginToAchDB } from "../utils/achdb.service";

const { loggedIn, fetch: fetchSession } = useUserSession();

// const open = ref(false);
const loginOverlayOpen = useState("achdb-login-open", () => false);
const password = ref("");
const loading = ref(false);
const error = ref("");
const rememberMe = ref(true);

watch(loginOverlayOpen, (isOpen) => {
    if (!isOpen) {
        password.value = "";
        error.value = "";
    }
});

async function login() {
    if (loading.value || !password.value) return;

    loading.value = true;
    error.value = "";

    try {
        await loginToAchDB(password.value, rememberMe.value);
        await fetchSession();

        if (!loggedIn.value) {
            error.value = "Die Sitzung konnte nicht geladen werden.";
            return;
        }

        loginOverlayOpen.value = false;
        await navigateTo("/achdb");
    } catch {
        error.value = "Anmeldung fehlgeschlagen.";
    } finally {
        password.value = "";
        loading.value = false;
    }
}

const route = useRoute();

watch(
    () => route.query.achdbLogin,
    (value) => {
        if (value === "1") loginOverlayOpen.value = true;
    },
    { immediate: true },
);
</script>

<template>
    <NuxtLink v-if="loggedIn" to="/achdb">ACH DB</NuxtLink>

    <v-menu v-else v-model="loginOverlayOpen" location="top center" :close-on-content-click="false">
        <template #activator="{ props }">
            <a href="/achdb" v-bind="props" @click.prevent>ACH DB</a>
        </template>

        <v-card class="login-card">
            <v-card-title>Anmeldung</v-card-title>

            <v-card-text>
                <form @submit.prevent="login">
                    <v-text-field v-model="password" label="Passwort" type="password" autocomplete="current-password"
                        :disabled="loading" :error-messages="error" />
                    <v-checkbox v-model="rememberMe" label="Angemeldet bleiben" :disabled="loading" />
                    <button type="submit" color="primary" class="btn-color btn-pad float-right" :loading="loading"
                        :disabled="!password">
                        Anmelden
                    </button>
                </form>
            </v-card-text>
        </v-card>
    </v-menu>
</template>

<style scoped>
.login-card {
    border-radius: 8px !important;
    width: min(320px, 90vw);
}

.float-right {
    float: right;
}

.btn-pad {
    padding: 4px 10px;
}

.btn-color {
    color: white;
}
</style>
