import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {defineConfig} from "vite";

// Monaco 0.58.0 embeds its own DOMPurify module, so an npm override alone
// cannot replace the implementation actually shipped in the editor bundle.
const patchedSanitizer = fileURLToPath(import.meta.resolve("dompurify"));
const normalizeId = id => id.replaceAll("\\", "/");
const embeddedSanitizer = "/monaco-editor/esm/vs/base/browser/dompurify/dompurify.js";

// Match the exact desktop build metadata in both browser preview and native bundles.
const {version: desktopVersion} = JSON.parse(readFileSync(new URL("../desktop/src-tauri/tauri.conf.json", import.meta.url), "utf8"));
if (typeof desktopVersion !== "string" || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(desktopVersion)) {
  throw new Error("Missing or invalid desktop release version");
}

export default defineConfig({
  define: {__MANO_DESKTOP_VERSION__: JSON.stringify(desktopVersion)},
  base: "./",
  server: {host: "127.0.0.1"},
  preview: {host: "127.0.0.1"},
  resolve: {
    alias: [{find: /^\.\/dompurify\/dompurify\.js$/, replacement: patchedSanitizer}],
  },
  plugins: [{
    name: "verify-editor-sanitizer",
    apply: "build",
    generateBundle(_options, bundle) {
      const moduleIds = Object.values(bundle)
        .flatMap(output => output.type === "chunk" ? Object.keys(output.modules) : [])
        .map(normalizeId);
      if (moduleIds.some(id => id.endsWith(embeddedSanitizer)) ||
          !moduleIds.includes(normalizeId(patchedSanitizer))) {
        this.error("The editor bundle must include only the reviewed DOMPurify package.");
      }
    },
  }],
  build: {target: "es2022"},
});
