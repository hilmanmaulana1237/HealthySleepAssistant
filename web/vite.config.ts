import { loadEnv, type Plugin } from "vite";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

function loadServerSecretsInDev(): Plugin {
  return {
    name: "healthysleep:server-dev-env",
    apply: "serve",
    configResolved(config) {
      const loaded = loadEnv(config.mode, process.cwd(), "");
      for (const key of [
        "RAG_API_BASE_URL",
        "RAG_INTERNAL_TOKEN",
        "RAG_CLIENT_MODE",
        "ALLOWED_ORIGIN",
      ]) {
        if (!process.env[key] && loaded[key]) {
          process.env[key] = loaded[key];
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [loadServerSecretsInDev()],
  nitro: {
    preset: process.env["NITRO_PRESET"] || (process.env["VERCEL"] ? "vercel" : "node-server"),
  },
  tanstackStart: {
    server: { entry: "server" },
  },
});
