/// <reference types="vitest" />
/// <reference types="vite/client" />

import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "url";
import path from "path";
import { readdirSync, readFileSync } from "node:fs";
import { queryHotelCatalog } from "./src/server/hotel-catalog";
import { loadEnv } from "vite";
import { searchKeys, serpSearch, type SerpSecrets } from "./src/server/serp-search";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: "local-serp-search",
    configureServer(server) {
      const directory = path.join(server.config.root, "data", "destination-hotels");
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url || "/", "http://localhost");
        if (req.method !== "GET" || url.pathname !== "/api/hotels") return next();
        const catalog = Object.fromEntries(readdirSync(directory).filter(f => f.endsWith(".json"))
          .map(f => [path.basename(f, ".json"), JSON.parse(readFileSync(path.join(directory, f), "utf8"))]));
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(queryHotelCatalog(catalog, url.searchParams)));
      });
      const env: Record<string, string | undefined> = { ...loadEnv(server.config.mode, server.config.envDir, "SERP"), ...process.env };
      const keys = searchKeys(env as SerpSecrets);
      if (!keys.length) return;
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url || "/", "http://localhost");
        if (url.pathname !== "/api/serp") return next();
        const response = await serpSearch(url.searchParams, keys);
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(await response.text());
      });
    },
  }],
  server: {
    proxy: {
      "/api": {
        target: "https://discovery-react.mkmkataria07.workers.dev",
        changeOrigin: true,
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(fileURLToPath(new URL(".", import.meta.url)), "./src"),
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: "./vitest.setup.ts",
    css: true,
  },
});
