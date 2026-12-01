# Mano Core (Generation 2)

Independent standard-library Rust crate. Current scope: ideal binary combinational networks with INPUT, AND, OR, XOR, NOT and PROBE. The engine is authoritative for displayed desktop simulation results via typed local Tauri IPC; the existing browser-only prototype retains its JS engine and uses it as a draft connection preflight in the desktop. Native errors never silently fall back to JS. The result revision suppresses stale asynchronous responses. Native startup smoke now requires a Rust-derived half-adder result. Full-adder literal truth table, missing/invalid wires, multiple drivers, cycle detection and a 10,000-node iterative chain are covered by independent tests. Unknown is conservative, not electrical X/Z or timing simulation. No RTL, CPU, React or final renderer implementation yet. Desktop lock/provenance and independent clean Windows acceptance remain outstanding.

Run: `cargo test --locked` from this folder.
