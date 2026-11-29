import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (id.includes("@xyflow")) return "topology";
            if (id.includes("recharts")) return "charts";
            if (
              id.includes("react-dom") ||
              id.includes("react/") ||
              id.includes("scheduler") ||
              id.includes("loose-envify")
            )
              return "react";
          }
        },
      },
    },
  },
});
