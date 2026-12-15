# Mano Studio — digital systems engineering platform direction

## Owner decision (15 December 2026)

Continue the existing Mano product and plan its gradual expansion from a textbook-oriented workbench into a broader educational and engineering platform for computer hardware engineering and digital electronic systems. The owner explicitly allows this scope expansion and considers it a potential Takin Pro product. Monetization and payment arrangements are deferred; there is no permission to buy a domain, deploy to the Takin server, introduce billing, alter the MIT license, split the repository, rename the product, or modify any other Takin repository in this checkpoint.

**Evolution, not replacement.** Mano remains the first supported architecture and an independent curriculum track. Preserve its instruction semantics, native Rust translator, project compatibility, Stable/Beta identities, offline-first operation, English/Persian UI and current release/trust policy. The 13-chapter Mano curriculum is not complete merely because every chapter has introductory content. No artificial completion percentages.

## Product tracks and sequence

| Track | First meaningful deliverable | Later scope | Exit evidence |
|---|---|---|---|
| Mano completion (P0) | Correct RTL/ASM, executable traces, reliable recovery and complete guided lab flows | Topic-level curriculum coverage, teaching-ready examples | Independent golden semantics, real desktop/file journeys, actual course feedback |
| Shared digital design (P1) | Architecture-neutral address decoder and memory map, combinational/sequential building blocks | Multi-bit buses, reusable FSM and timing models, four-state logic where justified | Deterministic independent oracle, invalid configurations, responsive bilingual interaction |
| Memory and interconnect (P1) | Address ranges, local offsets, chip-select, overlap and access permissions | MMIO, bus protocols, bank/width composition, cache/TLB hierarchy | Boundary and conflict tests; explicit model scope |
| Modern computer architecture (P2) | Separate RV32I architectural model with documented supported instruction subset | Pipeline, privilege, exceptions, memory and peripherals | Official specification version, independent reference/oracle, architectural trace parity |
| HDL and programmable logic (P2) | Small explicit synthesizable Verilog subset and diagnostics | SystemVerilog/VHDL, netlist and FPGA-oriented workflows | Parser and elaboration tests, simulator comparison; no false synthesis/device support |
| Embedded systems (P3) | Generic GPIO/timer/interrupt peripherals with documented semantics | Specific MCU profiles, firmware workflows, protocol analysis | Reference manual and independent trace tests; no claim of real board equivalence |
| Digital electronics (P3) | Educational CMOS switching abstractions | Timing, power estimates and digital VLSI concepts | Stated assumptions and independently verified models; no SPICE accuracy claim |
| Academy and classroom (parallel) | Authentic original bilingual learning material, guided labs, voluntary classroom feedback | Curriculum tracks beyond Mano; teacher-facing workflows when justified | Learning objectives, exercises, scientific tests, genuine user observations |
| Browser delivery (parallel design) | Inventory native IPC, local files and browser-safe engines; small reproducible browser slice | Rust/WASM adapter, static public try-it page, optional deployment | Native/browser semantic parity, resource bounds, accessibility, offline behavior |
| Product/business (deferred) | Collect actual user needs and adoption evidence | Optional services, institutional offerings and revenue experiments | Separate owner approval, legal/payment feasibility, license and signing review |

The proposed sequence is a prioritization, not a calendar promise. Finish coherent Mano releases while extracting reusable capabilities when there is a concrete second consumer. Do not start a full RISC-V or HDL rewrite before an agreed architecture-specific specification, acceptance plan and independent oracle.

## Architecture boundaries

The current pure Rust core already contains general combinational truth, sequential/composition, arithmetic, cache, memory, virtual memory, I/O and multiprocessor models, alongside Mano-specific RTL, Basic Computer and assembly modules. React/Tauri currently exposes both native IPC-backed labs and explicitly identified browser teaching models. Retain the former as the authoritative implementation where required; browser-only models must not impersonate native execution.

- **Domain contracts:** versioned typed requests/results, units, widths, explicit unknown/error states, bounded input sizes, deterministic trace semantics. Preserve existing project envelopes and provide explicit migrations rather than silently reinterpret old files.
- **Architecture profiles:** isolate instruction/register/address rules in each profile. Do not parameterize Mano's AC/E/12-bit addresses into fictitious compatibility with a modern ISA. Future generic memory-map regions use their own configuration and are educational until connected to a qualified CPU.
- **Shared simulation:** reuse independently validated logic, arithmetic, memory and trace primitives; separate electrical/timing abstractions from ideal logical models. Reuse shared bilingual UI and accessible keyboard controls.
- **Runtime:** desktop remains offline-first. Future browser adapter must explicitly list supported capabilities; never silently fall back to a fake native result. Evaluate WASM compilation and parity before adopting new dependencies. Keep optional remote services separated from local execution and data.
- **Security and persistence:** preserve bounded parsers, strict response validation, cancellation, draft/file recovery and versioned formats. No arbitrary HDL/firmware execution or unsafe online service assumptions.
- **Distribution:** existing Stable and Beta tags/assets immutable; full offline Setup remains mandatory. SignPath Foundation application was declined for insufficient recognition. Preserve unsigned manual-only distribution, no production keys or automated installation until trust qualification. No paid fallback or licensing change.

## Milestone gates

1. Keep the existing forward branch moving through qualified scientific and reliability milestones; do not interrupt a frozen release candidate with newer work.
2. First reusable extension: bounded address-map decoder with visible chip select, offsets, overlap and permission diagnostics, independent of the Mano ISA. Add it to the existing memory learning path before designing a CPU integration.
3. Build a capability and curriculum ledger: current implementation, actual evidence, limitations, planned and not yet assessed. A lesson title or model unit test is not a full hardware/language implementation.
4. Only after an independently validated vertical slice, decide the next shared model (bus/MMIO or FSM) and separately scope a modern architecture.
5. Before any public web service, domain, brand or payment work: owner review of infrastructure, actual costs, Iran-related payment/compliance constraints, privacy, license and signing compatibility. Keep this repository independent of other Takin projects until explicitly authorized.

No claims of market demand, commercial revenue, full curricula, RISC-V/HDL support, native/browser parity or university endorsements are implied by this roadmap. Use the existing [product milestones](PRODUCT_MILESTONES_AND_FREE_SIGNING.md), [release policy](RELEASE_POLICY.md), [classroom pilot](CLASSROOM_PILOT.md), and [SignPath reapplication plan](SIGNPATH_REAPPLICATION.md). Graphify snapshot f02c6cd and exact forward core/curriculum source 22d12fca reviewed.
