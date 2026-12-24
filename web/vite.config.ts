import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import { mockDevServerPlugin } from "vite-plugin-mock-dev-server";

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    enabled: false,
    // Remove this `apply` property to enable devtools for build as well
    apply: "serve",
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
    extensions: [".ts", ".tsx", ".js", ".jsx", ".json"],
  },
  plugins: [
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    mockDevServerPlugin({
      enabled: true,
      dir: "./mock",
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      "^/api": {
        target: "http://localhost:5173",
        changeOrigin: true,
      },
    },
  },
});
