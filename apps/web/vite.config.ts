import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

/**
 * The landing page is a static file (public/index.html, the approved design, never processed by Vite).
 * The app lives under /app/ and is a single page: every /app/* path serves app.html (dev and preview).
 */
const appFallback = (): Plugin => {
  const rewrite = (req: { url?: string | undefined }, _res: unknown, next: () => void) => {
    if (req.url && /^\/app(\/|$)/.test(req.url) && !/\.[a-z0-9]+(\?|$)/i.test(req.url)) req.url = "/app.html";
    next();
  };
  return {
    name: "standing-app-fallback",
    configureServer: (s) =>
      void s.middlewares.use((req, res, next) => {
        if (req.url === "/" || req.url === "/index.html") {
          res.setHeader("content-type", "text/html; charset=utf-8");
          return void res.end(readFileSync(new URL("./public/index.html", import.meta.url)));
        }
        rewrite(req, res, next);
      }),
    configurePreviewServer: (s) => void s.middlewares.use(rewrite),
  };
};

export default defineConfig({
  plugins: [react(), tailwindcss(), appFallback()],
  define: { global: "globalThis" },
  build: {
    target: "es2022",
    rollupOptions: { input: { app: "app.html" } },
  },
});
