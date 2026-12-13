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
    // Keep Monaco's standalone editor features, but not the unrelated
    // language packs shipped by the pinned editor's aggregate entrypoint.
    name: "mano-rtl-monaco-bundle",
    apply: "build",
    enforce: "pre",
    transform(source, id) {
      if (!normalizeId(id).endsWith("/monaco-editor/esm/vs/index.js")) return;
      const lines = source.split(/\r?\n/);
      const kept = lines.filter(line =>
        !/^import '\.\/languages\/definitions\/[a-z0-9-]+\/register\.js';$/.test(line) &&
        !/^import \* as __src_languages_features_(css|html|json|typescript)_register_ts from '\.\/languages\/features\/\1\/register\.js';$/.test(line) &&
        !/^export \{ __src_languages_features_(css|html|json|typescript)_register_ts as \1 \};$/.test(line) &&
        !/^import \* as index from '\.\.\/external\/monaco-lsp-client\/out\/index\.js';$/.test(line) &&
        line !== "export { index as lsp };");
      if (lines.length - kept.length !== 91) {
        this.error("Monaco entrypoint changed; re-audit the RTL-only bundle filter before upgrading.");
      }
      return {code: kept.join("\n"), map: null};
    },
    generateBundle(_options, bundle) {
      const moduleIds = Object.values(bundle)
        .flatMap(output => output.type === "chunk" ? Object.keys(output.modules) : [])
        .map(normalizeId);
      const unexpected = moduleIds.find(id =>
        /\/monaco-editor\/(?:esm\/vs\/languages\/(?:definitions|features)\/|esm\/external\/monaco-lsp-client\/)/.test(id));
      if (unexpected) this.error("Unexpected non-RTL Monaco module in the production bundle: " + unexpected);
    },
  }, {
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
