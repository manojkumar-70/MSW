import { defineConfig, loadEnv } from "vite";
// import reactRefresh from "@vitejs/plugin-react-refresh";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const site = loadEnv(mode, process.cwd()).VITE_SITE_URL || "";
  const PORT = parseInt(process.env.PORT) || 5173;
  
  return {
    plugins: [
      react(),
      {
        name: "college-site-url",
        transformIndexHtml: {
          order: "pre",
          handler: html => html.replaceAll("%VITE_SITE_URL%", site ? new URL(site).origin : ""),
        },
      },
    ],
    build: {
      minify: mode === "production" ? "esbuild" : false,
      esbuild: {
        drop: ["console", "debugger"],
        legalComments: "none"
      },
      sourcemap: false,
      rollupOptions: {
        output: {
          compact: true
        }
      }
    },
    server: {
      port: PORT,
      proxy: {
        "/api": {
          target: "http://localhost:3000",
          changeOrigin: true,
        },
        "/socket.io": {
          target: "http://localhost:3000",
          ws: true,
          changeOrigin: true,
        },
      },
      headers: {
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "X-XSS-Protection": "1; mode=block",
        "Referrer-Policy": "strict-origin-when-cross-origin"
      }
    },
    test: {
      environment: "jsdom",
      setupFiles: "./src/setupTests.js",
      passWithNoTests: true,
      reporters: "default",
      coverage: {
        provider: "v8",
        reportsDirectory: "./coverage",
        reporter: ["text", "lcov"],
      },
    }
  };
});
