# Mano Core (Generation 2)

Independent standard-library Rust crate. Current scope: ideal binary combinational networks with INPUT, AND, OR, XOR, NOT and PROBE. The engine is authoritative for displayed desktop simulation results via typed local Tauri IPC; the existing browser-only prototype retains its JS engine and uses it as a draft connection preflight in the desktop. Native errors never silently fall back to JS. The result revision suppresses stale asynchronous responses. Native startup smoke now requires a Rust-derived half-adder result. Full-adder literal truth table, missing/invalid wires, multiple drivers, cycle detection and a 10,000-node iterative chain are covered by independent tests. Unknown is conservative, not electrical X/Z or timing simulation. No RTL, CPU, React or final renderer implementation yet. Desktop lock/provenance and independent clean Windows acceptance remain outstanding.

Run: `cargo test --locked` from this folder.

## Initial native RTL recognizer

`rtl::translate_shorthand` recognizes the bounded compact instruction-level grammar for all 25 named instructions (32 addressing forms); token boundaries, explicit aliases, repeated operands and 12-bit range are validated. The API returns all-or-nothing instructions with source lines or one diagnostic. Independent literal fixture from the existing regression suite; ASCII/Unicode, BOM/CRLF, invalid cases. This is not a port of the full Python translator: no timing labels, SC/fetch/decode, split microsteps, arbitrary RTL, symbol resolution or desktop UI integration yet. Ambiguous register-like hexadecimal addresses need zero padding. Do not promote as parity or replace the root Python file. Next: structured timed parser and actual UI integration after independent tests.

## Timed trace recognizer (stacked development)

`translate_timed` is a separate strict API: ordered T labels, same-step parallel transfer sets, decoder consistency, exact optional fetch/decode and indirect path, and mandatory SC reset. It tests the full independent textbook fixture (32 forms), ASCII/Unicode, BOM/CRLF, qualified fragments and invalid timing/control. Emits X when address is unavailable. This is a bounded first timed implementation, not general parser parity: mixed timed/untimed blocks, semicolons, full alias grammar, numeric address extraction, symbolic operands, and broader semantic transformations remain unsupported. No UI integration yet.

## Automatic dialect and untimed execution recognition

`translate_auto` detects a labelled timed document without silently retrying failed timed input. Otherwise it recognizes existing shorthand plus complete untimed execution steps using the same semantic transfer sets, with optional canonical fetch/decode and explicitly indicated indirect access. A physical line is one parallel group. Final SC reset may be omitted in untimed execution; ADD carry-out and other data operations may not. Repeated same-time instructions now separate at completed SC reset; a split timed parallel step must place SC reset last. Tests include all 32 literal forms with and without T labels and SC resets, Unicode/ASCII and malformed/incomplete traces. Mixed labelled/unlabelled input, arbitrary microcode, ambiguous timing and broader aliases still fail closed. Native UI integration is a separate step.

## Explicit indirect execution fragments

Timed memory-reference fragments may begin with `D7'I T3: AR ← M[AR]` or `T3: IF I = 1 THEN AR ← M[AR]` without a preceding fetch; the explicit pointer control determines indirect addressing. All seven memory instructions have independent expected `I X` outputs. An unqualified unconditional pointer without fetch, invalid time/control, register-reference or I/O after a pointer, incomplete execution and extra transfers still fail closed. No inferred literal address, mixed-timing or Python parity claim. Fresh CI required.

## Complemented gate family

NAND, NOR and XNOR use two functional inputs and one output; XNOR is two-input equivalence, not an unspecified multi-input function. Original distinctive symbols add inversion bubbles and XNOR's extra input curve. Rust and browser implement the same conservative unknown policy (any missing input gives unknown); independent literal truth tables verify all 12 binary cases, plus native missing/pin tests, interactive browser construction and installed native IPC checks. No external dependency or copied graphics. Fresh CI and previous stacked checks required; no physical electrical or standards-certification claim.

## Notation and precise diagnostic increment

Memory `M(address)` is equivalent to `M[address]`, including nested indirect operands; mismatched delimiters remain invalid. `0x` hexadecimal literals disambiguate register-like values and preserve the 12-bit limit. Known AC/IR slices accept matching bracket or parenthesis delimiters and colon/dash ranges in either conventional endpoint order (fixed known slices only). Long left arrow and curly prime are accepted aliases. Timed lexer errors count the original full-line Unicode scalar column, including indentation and label. Exact semantic patterns distinguish wrong timing, contradictory decoder and mixed qualifiers; missing ADD carry is a specific error in timed/untimed modes. Auto preserves specific address errors when no valid interpretation exists. No silent partial output, missing-data inference, arbitrary RTL lowering or complete Python parity claim. Literal positive and negative regression and installed IPC/UI tests are added; fresh CI required.
