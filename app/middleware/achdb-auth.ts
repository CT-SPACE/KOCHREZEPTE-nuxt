export default defineNuxtRouteMiddleware(async (_to, from) => {
  const session = useUserSession();
  await session.fetch();

  if (session.loggedIn.value) return;

  const returnPath = from.path === "/about" ? "/about" : "/";

  return navigateTo(
    { path: returnPath, query: { achdbLogin: "1" } },
    { replace: true },
  );
});
