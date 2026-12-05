import {fileURLToPath} from "node:url";
import {defineConfig} from "vite";

// Monaco 0.58.0 embeds its own DOMPurify module, so an npm override alone
// cannot replace the implementation actually shipped in the editor bundle.
const patchedSanitizer = fileURLToPath(import.meta.resolve("dompurify"));
const normalizeId = id => id.replaceAll("\\", "/");
const embeddedSanitizer = "/monaco-editor/esm/vs/base/browser/dompurify/dompurify.js";

export default defineConfig({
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
