# Gen 2 circuit migration: three- and four-input gates

Gen 1 Circuit Lab can write three- and four-input AND, OR, XOR, NAND, NOR and XNOR gates. Accept these exact gate types and declared inputs from supported Qt circuit projects. Home and Circuit Lab use the same validated importer. Explicit part coordinates, part identifiers, connection order and output names are retained; unsupported kinds or layouts are not approximated.

Circuit Lab can also create the same gates: choose two, three or four inputs in the component library, then add or drag a gate. The selector does not alter existing components, INPUT, NOT or PROBE. The canvas, wire anchors, keyboard pins and inspector use the actual input count. XOR is odd parity, XNOR is even parity, and NAND/NOR invert the complete conjunction/disjunction. An unconnected input remains unknown. The native and browser truth tables calculate the same ideal logical function, not electrical or device timing.

Native-format circuit projects write an optional node `arity` only for three- and four-input gates. Omission retains the original gate's pin count and earlier two-input files are unchanged. Strict older builds can reject native files containing wide gates; there is no silent flattening or downgrade. Keep the original Gen 1 file if older-version interoperability is required. Native project import rejects invalid arities and pins, and normal circuit-graph validation still rejects feedback, duplicate drivers and invalid relationships before replacing an active circuit.

## Qualification

The browser regression opens a Qt-writer fixture with all twelve wider originals in the actual workbench, compares all 192 truth cells against independent masks in two locales, checks keyboard-labeled pins, verifies coordinates and pin numbers in downloaded project bytes, reopens the export, and rejects an invalid arity without changing the prior circuit. Rust core regression independently covers all 144 wide-gate input/gate combinations and invalid or unconnected input handling. The Windows smoke checks the actual native Tauri truth-table and simulation commands. Browser preview evidence is not a native Windows result, physical acceptance, or a release. Explicit project and installer release gates remain unchanged.


## Independent Qt probe names

A Qt output may have the same visible name as an input or a gate even when it reads a different signal. Gen 2 preserves the original label and coordinates, assigns an independent graph identity to the probe, and keeps the original wire source. The original name is shown in the canvas, accessible pin, inspector, live results and truth table. A native-format export stores the optional probe label with its separate identifier; older builds may reject files with this metadata. Ordinary projects do not acquire a label automatically, even if an existing native identifier starts with `QtProbe-`. Duplicate visible Qt outputs, malformed aliases and out-of-bounds explicit layouts still fail without changing the open circuit.

The bilingual browser case imports a Qt-writer fixture whose probe A reads B, verifies its exact table, and exports and reopens the wired layout. The installed Windows smoke independently checks the exact input and output identities and values across the Tauri truth-table call.


## Offset layouts

Some Qt diagrams are drawn left of zero or beyond the default Gen 2 canvas. If their actual part positions fit within one normal workbench frame, the importer now shifts the viewport instead of changing any stored coordinates. Missing coordinates are filled inside that frame; pointer and keyboard movement, deletion and undo, and file reopening use the same frame. The native envelope stores `canvasOrigin` only for an offset layout, while ordinary and older projects remain unchanged. Explicit positions keep their fractional values.

The coordinate envelope remains bounded to the Qt writer's signed 30,000-unit range. Diagrams that cannot fit a frame are still reported as unsupported and left untouched; no layout is scaled, clipped, or silently rewritten. Older builds may reject files with new viewport metadata. The bilingual browser regression uses an actual Qt-writer fixture with both a negative horizontal and an offset vertical layout, exercises editing and round-trip persistence, and checks rejection of malformed origins and genuinely oversized layouts.
