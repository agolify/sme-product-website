import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [react()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("/node_modules/")) return undefined;
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return "react-vendor";
          if (/\/node_modules\/(react-router|react-router-dom|@remix-run)\//.test(id)) return "router-vendor";
          if (/\/node_modules\/@radix-ui\//.test(id)) return "radix-vendor";
          if (/\/node_modules\/lucide-react\//.test(id)) return "icons-vendor";
          if (/\/node_modules\/@tanstack\//.test(id)) return "query-vendor";
          return undefined;
        },
      },
    },
  },
}));
