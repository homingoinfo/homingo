import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import { readFile, writeFile } from "node:fs/promises";
import path from "path";

const nonBlockingEntryCss = (): Plugin => ({
  name: "non-blocking-entry-css",
  apply: "build",
  async writeBundle(outputOptions, bundle) {
    const html = bundle["index.html"];
    if (!html || html.type !== "asset") return;

    const outputDir = outputOptions.dir ?? path.dirname(outputOptions.file ?? "dist/index.html");
    const htmlPath = path.join(outputDir, "index.html");
    const htmlSource = await readFile(htmlPath, "utf8");
    const nonBlockingHtml = htmlSource.replace(
      /<link\b[^>]*href="([^"]+\.css)"[^>]*>/g,
      (link, href: string) => link.includes('rel="stylesheet"')
        ? `<link rel="preload" as="style" href="${href}" onload="this.onload=null;this.rel='stylesheet'">`
        : link,
    );
    await writeFile(htmlPath, nonBlockingHtml);
  },
});

// https://vitejs.dev/config/
export default defineConfig(() => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [react(), nonBlockingEntryCss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
