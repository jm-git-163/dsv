import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

// 새 React 앱은 /new/ 에서 열린다(빌드 결과: ../static/new). 기존 앱(/)은 전환이 끝날 때까지 안전망으로 남는다.
export default defineConfig({
  base: "/new/",
  plugins: [react(), tailwindcss()],
  // @art = 기존 앱이 쓰는 직접 그린 벡터 그림(static/art.js) — 두 앱이 같은 그림을 쓰도록 복사하지 않고 그대로 불러온다
  resolve: { alias: { "@art": path.resolve(__dirname, "../static/art.js"), "@walk": path.resolve(__dirname, "../static/walkgame.js"), "@": path.resolve(__dirname, "src") } },
  build: { outDir: "../static/new", emptyOutDir: true, sourcemap: false },
  server: { port: 5173, fs: { allow: [".."] }, proxy: { "/api": "http://127.0.0.1:8000", "/static": "http://127.0.0.1:8000" } },
});
