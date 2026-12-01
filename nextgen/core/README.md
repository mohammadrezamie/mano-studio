# Mano Core (Generation 2)

Independent standard-library Rust crate. Current scope: ideal binary combinational networks with INPUT, AND, OR, XOR, NOT and PROBE. The engine is authoritative for displayed desktop simulation results via typed local Tauri IPC; the existing browser-only prototype retains its JS engine and uses it as a draft connection preflight in the desktop. Native errors never silently fall back to JS. The result revision suppresses stale asynchronous responses. Native startup smoke now requires a Rust-derived half-adder result. Full-adder literal truth table, missing/invalid wires, multiple drivers, cycle detection and a 10,000-node iterative chain are covered by independent tests. Unknown is conservative, not electrical X/Z or timing simulation. No RTL, CPU, React or final renderer implementation yet. Desktop lock/provenance and independent clean Windows acceptance remain outstanding.

Run: `cargo test --locked` from this folder.

## Initial native RTL recognizer

`rtl::translate_shorthand` recognizes the bounded compact instruction-level grammar for all 25 named instructions (32 addressing forms); token boundaries, explicit aliases, repeated operands and 12-bit range are validated. The API returns all-or-nothing instructions with source lines or one diagnostic. Independent literal fixture from the existing regression suite; ASCII/Unicode, BOM/CRLF, invalid cases. This is not a port of the full Python translator: no timing labels, SC/fetch/decode, split microsteps, arbitrary RTL, symbol resolution or desktop UI integration yet. Ambiguous register-like hexadecimal addresses need zero padding. Do not promote as parity or replace the root Python file. Next: structured timed parser and actual UI integration after independent tests.
