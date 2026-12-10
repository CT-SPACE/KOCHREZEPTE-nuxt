export default defineEventHandler(async (event) => {
  const { achdbPasswordHash } = useRuntimeConfig(event);
  //   const body = await readBody<{ password?: unknown }>(event);
  const body = await readBody<{
    password?: unknown;
    rememberMe?: unknown;
  }>(event);
  const password = body?.password;

  if (!achdbPasswordHash) {
    throw createError({
      statusCode: 503,
      statusMessage: "Login ist noch nicht konfiguriert.",
    });
  }

  if (typeof body?.rememberMe !== "boolean") {
    throw createError({
      statusCode: 400,
      statusMessage: "Ungültige Eingabe.",
    });
  }

  if (typeof password !== "string" || !password || password.length > 256) {
    throw createError({
      statusCode: 400,
      statusMessage: "Ungültige Eingabe.",
    });
  }

  if (!(await verifyPassword(achdbPasswordHash, password))) {
    throw createError({
      statusCode: 401,
      statusMessage: "Anmeldung fehlgeschlagen.",
    });
  }

  await replaceUserSession(event, {
    user: { id: "achdb" },
    loggedInAt: Date.now(),
  });

  return { sucess: true };
});
