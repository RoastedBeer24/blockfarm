import { defineConfig } from "vite";

// play.html은 게임, index.html은 그림 시안 보기
export default defineConfig({
  base: "./",
  build: { target: "es2022", chunkSizeWarningLimit: 4000, rollupOptions: { input: { play: "play.html", index: "index.html" } } },
});
