# Forward brand: faceted IC/M orbit

Development-only design, based on `48a37d29bdf00672c851e353c06d041ffec6e06e`. The existing public artwork and frozen Beta 2 candidate remain unchanged. Graphify located the canonical geometry, rasterizer, React mark and native icon generator at index `1e1d36a` (older than development); exact branch files were inspected.

The new mark keeps the original chip/M identity, adds chamfered metallic silicon surfaces, twelve exposed contacts, a segmented orbital track, and a high-contrast M. The restrained palette is midnight navy, steel, and ice-blue highlights. Facets are vector geometry, not a rendered 3D model. No external fonts, image files, remote requests or new dependencies. One source generates SVG, NSIS header/sidebar and multi-size native icons. The existing icon generator and installer output checks remain intact.

Executed in a JS isolate: seven independent color samples and 40,000 pixel locations for valid RGB output; updated deterministic installer tests. Actual icon build, small-size visual inspection, native UI captures and installer qualification are pending. Do not treat this proposal as approved final brand artwork or backport into Beta 2.
