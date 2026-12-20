export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const personalOnly = query.personal === "1";
  if (!personalOnly) await requireUserSession(event);

  const db = event.context.cloudflare.env.ACHDB;
  const statement = db.prepare(
    `
SELECT 
  r.id,
  r.title,
  r.description,
  r.servings,
  r.prep_time,
  r.cook_time,
  r.category,
  r.updated_at,
  r.image_key,
  s.source,
  s.source_detail,
  s.note,
  s.source_type_id,

  st.source_type

FROM recipes r
LEFT JOIN sources s 
  ON s.recipe_id = r.id

LEFT JOIN source_types st 
  ON st.stid = s.source_type_id
    ${personalOnly ? "WHERE st.source_type = ? COLLATE NOCASE" : ""}
  `,
  );

  const { results } = personalOnly
    ? await statement.bind("Persönlich").all()
    : await statement.all();

  return results;
});
