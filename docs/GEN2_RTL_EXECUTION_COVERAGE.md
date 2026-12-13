# Gen 2 RTL and Basic Computer execution coverage

Checkpoint: 10 December 2026. Parent quality issue: #246. This ledger distinguishes instruction-semantic scenarios from named Rust test functions, and verified candidate results from landed Beta source. It is not a claim of exhaustive machine-state or arbitrary RTL correctness.

## Named instruction coverage

The supported model has seven memory-reference instructions (direct and indirect), twelve register-reference instructions and six I/O instructions. These independent oracles drive actual RTL through translation and machine encoding before checking the instruction-boundary and clock-level implementations. Counts in the table are scenario counts, not Rust test-function counts. Some groups deliberately overlap the same machine states; do not aggregate them as unique states.

| Instructions | Independent matrix | Scenario scope | Status at checkpoint |
| --- | --- | --- | --- |
| AND, LDA, STA | #547 | 49,152 address/mode/E cases + 18 aliases | Merged into Beta |
| ADD | #570, #572 | 524,288: every AC, both initial E states, both modes, two carry-boundary operands | Passed combined candidate; merged into Beta via #572 |
| BUN | #555, #568, #572 | 65,536 address/PC/E cases + 8,192 self-branch/alias cases | Passed combined candidate; merged into Beta via #572 |
| BSA | #530 | 32,752 call/return configurations + two aliases; BUN indirect return | Merged into Beta |
| ISZ | #473, #571, #572 | 262,144 full clock-domain data/mode/E cases + 12,288 aliases; extends the earlier 48 clock-level cases | Earlier #473 merged; extended matrix merged via #572 |
| CLA, CLE, INC, HLT | #551 | 524,288: every AC/E pair per instruction | Merged into Beta |
| CMA, CME, CIR, CIL | #554, #568, #572 | 524,288: every AC/E pair per instruction | Passed combined candidate; merged into Beta via #572 |
| SPA, SNA, SZA, SZE, SKI, SKO | #535 | 786,432: PC/flag/sign/zero combinations and full AC sweep at wrap for three AC predicates | Merged into Beta |
| INP, OUT, ION, IOF | #549 | 1,048,576 INP/OUT + 131,072 ION/IOF + eight enabled/no-pending cases; selected input mapping, not all byte combinations | Merged into Beta |

All 25 named instructions are represented by these independent matrix groups. This does not imply that every possible input, parser spelling, multi-instruction sequence, device state, or combination of register and memory values has been tested.

## Exact combined qualification

- Tested pre-integration Beta: `47dad787d62ff1c3ec0005a43a9ea1f794b0b324`; landed Beta: `7abddad841df286e3d480d5e3c974d4e3ef243e4`.
- #572 head: `2c8ea45d97ba44d167e56078227923e5091949a0`; synthetic tested merge: `0668444ca69c18c5d4c4d46f6f230a0317274f90`.
- [Core run 48543233168](https://github.com/mohammadrezamie/mano-studio/actions/runs/48543233168): 280 named test functions passed on each of Ubuntu and Windows (jobs 149140509972 and 149140510578). All seven new test functions explicitly passed; 1,396,736 paired scenarios in the four new matrices, plus five negative RTL fixtures.
- [Parity run 48543233213](https://github.com/mohammadrezamie/mano-studio/actions/runs/48543233213), [general tests 48543233129](https://github.com/mohammadrezamie/mano-studio/actions/runs/48543233129) and [Portable 48543233204](https://github.com/mohammadrezamie/mano-studio/actions/runs/48543233204) passed. [NSIS 48543233105](https://github.com/mohammadrezamie/mano-studio/actions/runs/48543233105) also passed. All five workflows completed successfully.
- #572 was squash-merged into Beta. Git tree SHA `6eb1bb8b120d9473103cdce4033646585cdc0539` is identical between tested synthetic merge and landed commit. Superseded #554, #555, #568, #570 and #571 must not be merged separately.

## Entire 16-bit word domain

#573 adds a separate classification oracle for the documented named-instruction model: 57,344 memory-reference encodings + 12 named register controls + six named I/O controls = 57,362 supported words. The remaining 8,174 control words are unsupported by this model, not necessarily illegal on all physical implementations. Every one of the 65,536 words is tested against both CPU models, with 8,174 additional rejection scenarios at a populated post-LDA boundary.

The initial stacked head `fbeabd7557dd189ceb864569a7ae9b03fa24b97a` passed the [general tests](https://github.com/mohammadrezamie/mano-studio/actions/runs/48544291244) and [parity](https://github.com/mohammadrezamie/mano-studio/actions/runs/48544291293) workflows. Their job logs do not establish execution of the new Rust matrix; no dedicated Rust core run appeared for the stacked base. Local cargo/rustc unavailable in the chat runtime. The rebased #573 candidate passed both dedicated Rust jobs on Windows and Ubuntu (run 48546287753, jobs 149151197280 and 149151196626; synthetic merge fa99f904ec094a04a84656fa58bf9cce2e3364f6). Both word-domain test functions explicitly passed. The larger integrated debugger milestone now carries the unchanged matrix; fresh combined exact-tree CI remains required. Do not waive missing tests.

## Remaining correctness gates

- Keep explicit rejection of combined control words and pending interrupts; the current CPU does not service interrupts.
- Preserve the distinction between strict named RTL translation, Guided lowering and unsupported arbitrary RTL. A named-opcode test cannot certify all source notations.
- Prioritize independent multi-instruction programs with aliased/self-modifying memory, source-to-trace provenance and honest stopping states. Extend only demonstrable gaps, not redundant counts.
- Native normal-launch, manual/offline installation, publisher and Update Center signing acceptance remain separate from engine tests. No release or installer promotion is authorized by this ledger alone.

Graphify: scoped repository `mohammadrezamie/mano-studio`, indexed main `c6d3b2fe0d2e5424853ba37f9858aba60a51cc85`, not Beta. Computer impact and micro.rs tests-for identify both execution models and weak baseline test links; index results do not prove execution. The exact branch, PR metadata and CI logs above are authoritative.

## Two-byte polling program follow-up

A new independent matrix covers 256 first bytes and four second-byte choices (1,024 configurations, duplicates intentional) using the same editable polling example shipped in the live debugger. Original and RTL-round-tripped images must match all 15 literal machine words. Both native executions check SKI/SKO/BUN polling, old output preservation under backpressure, input overwrite refusal, mid-cycle device refusal, AC upper byte and E preservation, final acknowledgment and halt with unchanged memory. This is separate from the earlier single-instruction matrices; Rust CI is still required. No runtime source changes.
