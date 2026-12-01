# Native icon pipeline — Graphite Architecture

Owner confirmed design discretion and the selected graphite/bronze direction. Retain the exact selected SVG rather than replacing it without a demonstrated improvement. Build-time Tauri CLI 2.12.6 derives the ICO from the canonical SVG; reject absent or malformed icon directories and missing 16/24/32/48/64/256 layers. NSIS uses that same icon. CI archives vector, ICO and source/output SHA-256 evidence. This introduces a pinned CLI invocation during build only, not runtime network access. The existing CLI toolchain already uses that version. Verify actual Windows executable/Setup/taskbar appearance and small-size legibility before final release; file association and animated mark are still separate tasks. See https://v2.tauri.app/develop/icons/.

# Owner-selected identity: Graphite Architecture — 2026-12-01

The owner selected option 02, Graphite Architecture, from the revised restrained SVG concepts. Use the exact selected vector in `nextgen/workbench/src/brand.svg` as the Gen2 source of truth: graphite/smoked glass tile, steel registers, bronze ALU, muted bus traces, no letters. This supersedes Phase Aperture and the earlier saturated cyan/violet concepts. The graphic is a brand motif, not a functional schematic. Header, splash, onboarding and About share the selected asset. Do not recolor or replace it without owner direction. Derive compact Windows executable/Setup/taskbar and .mano file icons from the same geometry after small-size visual review; installer, release artwork and README integration still pending. Native acceptance remains required.

# Owner rejects Phase Aperture preview — 2026-12-01

The owner explicitly rejected the provisional Phase Aperture logo. Do not treat it as approved or derive a final Windows/file-association/installer icon from it. Existing UI assets are temporary placeholders pending a new original, non-letter, recognizable icon design; retain history. Seek a distinct silhouette, strong small-size recognition, controlled color and depth, no generic chip or recycled aperture. Separate logo choice from installation functionality. Installer visual foundations may proceed without a final symbol: original restrained artwork, native NSIS layout, and clear accessible text. New brand approval and visual evidence required.

# Gen 2 brand preview and owner extension correction

The owner corrected the native project extension to `.mano` (name.mano). Do not advertise `.datmano` as the current format. Preserve transitional import compatibility. Gen2 reuses the established original non-letter Phase Aperture geometry as a provisional identity in `nextgen/workbench/src/brand.svg`. The SVG is shared across header, splash, onboarding and About. Do not equate this with final logo approval. Next derive multi-size Windows ICO, file association, installer and README artwork from the same approved source; validate 16px legibility and light/dark/reduced-motion variants. No third-party logo or Apple logo assets.

# Procedural brand and visual assets

> **Current direction (30 November 2026):** [Foundation reset](FOUNDATION_RESET.md) and the [documentation index](README.md) govern next-generation navigation. This document retains earlier design and implementation records. The Learning Center-first gateway is superseded by menu-first independent tools/labs and a separate course. The new shell is planned, not yet implemented.

Single source: ui/brand.py. Original non-letter Phase Aperture: opposed angular signal arcs surround a central diamond. This supersedes the rejected M monogram; a conceptual motif, not a schematic. SVG is generated locally; native icon sizes 16/24/32/48/64/128/256; small sizes simplify details. The same mark is painted into splash and header, with theme-aware glass and plain modes. The app's actual translation result triggers one 360ms pulse, never an artificial loading animation. Reduced motion and hidden widgets stop it. Keep the wordmark text editable and readable.

Use procedural graphics, vector symbols and real simulation traces before raster decoration. Generative artwork is allowed for optional illustrations or documentation if visibly valuable, with source/provenance and reviewed content. Generated image concepts from the conversation are not runtime assets or scientific diagrams. Do not use inaccurate generated gate drawings as instructional evidence. Never use an image as a replacement for interactive controls or actual data. Bundle approved assets locally; no streaming, arbitrary size cap, or copying incompatible licenses. Maintain clear separation between a conceptual preview and a verified screenshot.

See DESIGN_SYSTEM.md and ANIMATION_GUIDE.md. Native visual and installer acceptance remain pending.
