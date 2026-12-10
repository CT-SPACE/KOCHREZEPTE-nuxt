// https://nuxt.com/docs/api/configuration/nuxt-config
import vuetify from "vite-plugin-vuetify";

import { defineNuxtConfig } from "nuxt/config";

export default defineNuxtConfig({
  devServer: { port: 3000 },
  css: ["vuetify/styles"],
  compatibilityDate: "2025-07-15",
  devtools: { enabled: false },
  build: { transpile: ["vuetify"] },
  vite: {
    plugins: [vuetify({ autoImport: true })],
  },
  nitro: {
    preset: "cloudflare-module",
    modules: ["nitro-cloudflare-dev"],
  },

  modules: ["@unocss/nuxt", "nuxt-auth-utils"],
  runtimeConfig: {
    // achdbPasswordHash: "",
    achdbPasswordHash:
      "$scrypt$n=16384,r=8,p=1$kMuXUyrszOXp6iYOIhwmYA$pxVvt2bm/LgfCziS4pC/nRL1QYWtGO9aIklxUS97OT6l9QVM00Q0cke0per3EfcPyUGSKGp/M2EFBl+yQuFnfw",
  },
});
