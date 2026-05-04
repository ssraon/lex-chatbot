import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: "src/widget/index.tsx",
      name: "ChatbotWidget",
      fileName: "chatbot-widget"
    }
  },
  server: {
    port: 5173
  }
});
