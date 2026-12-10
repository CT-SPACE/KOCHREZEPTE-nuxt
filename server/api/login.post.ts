import { defaults as sealDefaults } from "iron-webcrypto";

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

  await replaceUserSession(
    event,
    {
      user: { id: "achdb" },
      loggedInAt: Date.now(),
    },
    body.rememberMe
      ? { maxAge: 30 * 24 * 60 * 60 }
      : {
          maxAge: 0,
          seal: {
            ...sealDefaults,
            ttl: 12 * 60 * 60 * 1000,
          },
        },
  );
});
