import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { loadEnv, type Plugin } from "vite";
import { defineConfig } from "vitest/config";

const PORT = 5173;

/**
 * Strict policy, added to index.html by `vite build` only: the dev server needs
 * inline scripts for hot reload. frame-ancestors cannot be set from a meta tag,
 * so the web server must send it (see README.md).
 */
function contentSecurityPolicy(apiUrl: string): Plugin {
  const policy = [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self'",
    `connect-src ${new URL(apiUrl).origin}`,
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
  return {
    name: "content-security-policy",
    apply: "build",
    transformIndexHtml: () => [
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: policy },
        injectTo: "head-prepend",
      },
    ],
  };
}

export default defineConfig(({ command, mode }) => {
  const apiUrl = loadEnv(mode, import.meta.dirname)["VITE_API_URL"] as string | undefined;
  if (command === "build" && !URL.canParse(apiUrl ?? "")) {
    throw new Error(
      "VITE_API_URL is missing or is not a full URL. Set it to the API address, for example " +
        "https://api.example.com/api/v1, then build again.",
    );
  }
  return {
    plugins: [react(), tailwindcss(), contentSecurityPolicy(apiUrl ?? "http://localhost:8000")],
    server: { port: PORT, strictPort: true },
    preview: { port: PORT, strictPort: true },
    // Fonts inlined as data: URLs would need a weaker policy.
    build: { assetsInlineLimit: 0 },
    test: {
      environment: "jsdom",
      setupFiles: ["src/test/setup.ts"],
      env: { VITE_API_URL: "http://api.test/api/v1", TZ: "America/New_York" },
      maxWorkers: 2,
      testTimeout: 20_000,
      coverage: {
        include: ["src/**/*.{ts,tsx}"],
        exclude: ["src/api/schema.d.ts", "src/test/**", "src/**/*.test.{ts,tsx}", "src/main.tsx"],
        thresholds: { lines: 80, statements: 80, functions: 80, branches: 70 },
      },
    },
  };
});
