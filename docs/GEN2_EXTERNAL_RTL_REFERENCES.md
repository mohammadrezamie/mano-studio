# External Mano implementation review (2026-12-05)

Search scope: public GitHub repository names/descriptions for RTL-to-assembly,
RTL-to-ASM, RTL2ASM, Mano assembler/simulator and microprogram simulator, plus
public web results. No separate comprehensive Basic Computer RTL-to-assembly
translator was identified by these searches. An assembler or CPU simulator is
not the same thing as an RTL recognizer. Use independent implementations as
cross-checks, not an unconditional correctness oracle.

## Inspected candidates

| Project | Pinned commit | License observed | Decision |
| --- | --- | --- | --- |
| [hussam-alhassan/mano-lib](https://github.com/hussam-alhassan/mano-lib/tree/123713c605d6c0ee7498657f7726ee9d80d6a6a5) | 123713c605d6c0ee7498657f7726ee9d80d6a6a5 | MIT, copyright 2025 Husam Musleh | Primary Rust notation/encoding reference; no wholesale import |
| [TomerAberbach/mano-simulator](https://github.com/TomerAberbach/mano-simulator/tree/f671f10b476335e92de881ab7833873f7427925c) | f671f10b476335e92de881ab7833873f7427925c | MIT, copyright 2018 Tomer Aberbach | Independent encoding reference; potential differential-test target |
| [Prk10/COE341_Simulator_Assembler](https://github.com/Prk10/COE341_Simulator_Assembler/tree/8082d4b7537b56d9b772cff4cb6dbbfd1e1c03b7) | 8082d4b7537b56d9b772cff4cb6dbbfd1e1c03b7 | Custom academic/personal permissions, excludes commercial use | No code import |
| [MohsenSafari83/Mano-Vision](https://github.com/MohsenSafari83/Mano-Vision) | Not pinned for code reuse | No license identified in repository review | No code import |
| [mamadmr/Mano-MicroProgram-Simulator](https://github.com/mamadmr/Mano-MicroProgram-Simulator) | Not pinned for code reuse | No license identified in repository review | Different microprogram scope; no code import |

Reviewed files: mano-lib LICENSE, src/assembler.rs, src/cpu.rs,
tests/assembler_test.rs; mano-simulator license and
src/main/java/com/tomeraberbach/mano/assembly/Instruction.java;
COE341 LICENSE.md. Both MIT instruction tables agree on all 25 named Basic
Computer machine-word bases. However, mano-lib's assembler takes a postfix
lowercase indirect modifier and has its own symbol/address logic; its CPU
selects a single register/I/O bit, and its I/O trace coverage is incomplete.
Do not replace the strict existing engine with it or assume its parser is
an oracle for malformed input.

## First implementation improvement

The pinned Rust CPU trace demonstrates explicit register-reference and I/O
bit-selector notation, including D7I'T3rB11 and D7IT3pB7, and parentheses
around a single skip action. These notations are accepted by the current
increment only when the full canonical microoperations match and the
instruction-bit mask agrees with the existing assembler's FIXED table.
No control condition is silently discarded. Wrong decoder group, undefined
bit and conflicting transfer remain failures. Full machine words are not
inferred from unspecified addresses. This increment does not implement
arbitrary boolean control equations, combined register instructions, or
verbatim trace log prefixes such as a mnemonic before the timing label.

Implementation and tests are original to Mano Studio, inspired by the
reviewed notation and the textbook encoding, not copied upstream code.
No external package is added to the runtime or fetched by CI. If code is
imported later, pin exact commit/file, review behavior and licensing,
retain original copyright/license in distribution, and document adaptation.
All new regression cases must compare independent expected answers and
require rejection of contradictions. Fresh exact-head CI is required.
