/*
 * @Author: xtan tanxuan@163.com
 * @Date: 2026-12-18 15:31:50
 * @LastEditors: xtan
 * @LastEditTime: 2026-12-24 17:26:38
 * @Description: file content
 */
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";
import { defineConfig, loadEnv } from "vite";
import { mockDevServerPlugin } from "vite-plugin-mock-dev-server";

// https://vite.dev/config/
export default defineConfig((config) => {
  const env = loadEnv(config.mode, process.cwd(), "");
  return {
    devtools: {
      enabled: config.mode === "mock",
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
          target: env.VITE_SERVER_URL,
          changeOrigin: true,
        },
      },
    },
  };
});
