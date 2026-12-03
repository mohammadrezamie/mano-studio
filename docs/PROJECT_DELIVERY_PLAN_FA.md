# Mano Studio delivery plan and status snapshot — 28 November 2026

> **Historical evidence:** use [verified downloads](DOWNLOADS.md) for current packages, hashes, and release limitations. The links, test counts, and decisions here describe their stated revisions only. This page retains its original path for existing links.

The snapshot covered 15 open issues and 34 open pull requests, 32 of them drafts, in [mohammadrezamie/mano-studio](https://github.com/mohammadrezamie/mano-studio). Test results apply to the particular commit and package tested. The sequence below was a proposed plan, not authorization or evidence that later work shipped. [Issues](https://github.com/mohammadrezamie/mano-studio/issues) · [Pull requests](https://github.com/mohammadrezamie/mano-studio/pulls)

## 1. Status at the time

Mano Studio is an offline computer architecture learning environment. The classroom assignment is to convert supported RTL for Mano's Basic Computer to Assembly. The labs supplement this assignment; each lab's coverage should be demonstrated by a runnable exercise with explicit limits. [Project specification](PROJECT.md) · [RTL contract](RTL.md) · [Translator walkthrough](TRANSLATOR.md)

| Track | Recorded status | Work not yet completed |
| --- | --- | --- |
| Classroom delivery, Stable 1.0.0 | Workbench was merged to `release/stable-native-tls` at `b292422`. The classroom package came from `d448863`. 1,582 local tests, 163 focused Windows tests, Portable verification, and CI install, launch, and uninstall passed. A separate successful run on the merged branch produced a different package. [PR #106](https://github.com/mohammadrezamie/mano-studio/pull/106) · [Classroom package run](https://github.com/mohammadrezamie/mano-studio/actions/runs/46192154445) · [Merged-branch run](https://github.com/mohammadrezamie/mano-studio/actions/runs/46192459306) | Accept this exact Setup on the classroom device and record usability and legibility feedback. |
| Public Stable 1.0.0 | Draft `460598745` pointed to older source `926272ff` and held older assets. The classroom Workbench used Windows system TLS and did not bundle OpenSSL. [Package evidence](https://github.com/mohammadrezamie/mano-studio/issues/102#issuecomment-7246143742) · [Release policy](RELEASE_POLICY.md) | Independent Windows acceptance, security and Qt redistribution review, then match the draft to the accepted source and final package bytes. |
| Public Beta 1.1.0-beta.1 | Draft `460607136` was private. An older remediated package was built from product source `2dd55994` with OpenSSL `3.5.10-dev` and tested in CI. Earlier notice-branch run 46110092703 was cancelled. [Remediated build](https://github.com/mohammadrezamie/mano-studio/actions/runs/46151649796) · [Technical evidence](https://github.com/mohammadrezamie/mano-studio/blob/release/source-evidence/docs/EXACT_REMEDIATED_RELEASE_HANDOFF.md) | Choose a supported runtime, review security and licensing, and retest the selected package's exact bytes. |
| Stable 1.0.1 maintenance | `maintenance/stable-next` at `c1bdc4c`: full Ubuntu and Windows regressions and the Windows package job passed. [Run 46188706528](https://github.com/mohammadrezamie/mano-studio/actions/runs/46188706528) · [PR #62](https://github.com/mohammadrezamie/mano-studio/pull/62) | Compare with Workbench and selectively backport essential fixes, validating each revision. |
| Beta 1.1.0-beta.2 development | `develop/next-beta` at `bd27e90`: onboarding merged; full Windows and Ubuntu regressions were running at inspection. [PR #91](https://github.com/mohammadrezamie/mano-studio/pull/91) · [Run 46188707332](https://github.com/mohammadrezamie/mano-studio/actions/runs/46188707332) | Record that exact CI result, accept onboarding, check native file compatibility, and plan Beta exercises. |

The historical [exact Workbench artifact](https://github.com/mohammadrezamie/mano-studio/actions/runs/46192154445/artifacts/15282396123) was not Authenticode-signed. Its Setup SHA-256 was `cddd38ef8599201d8635bb1addfb2a048b5b3ec35a79cbf1db78e223d8a61f15`. The bundled standalone converter was compared byte for byte with repository source. Qt redistribution, corresponding source and relinking, and independent Windows acceptance remained open. Package reconciliation checked 236 accompanying documents. [Guide for that package](https://github.com/mohammadrezamie/mano-studio/blob/d4488635b662048b51b74ec721f48e3f418d76b6/docs/CLASSROOM_DEMO_FA.md) · [Classroom evidence](https://github.com/mohammadrezamie/mano-studio/issues/102#issuecomment-7246143742)

## 2. Proposed product design and architecture

| Area | Proposed design | Acceptance criteria |
| --- | --- | --- |
| Main experience | The RTL Workbench is the entry point: file, text, or example → conversion → diagnostics → copy or export. Text, the symbol pad, and the visual builder use one document. Full-screen presentation mode zooms the code together. | All three input methods give the same output. Selecting a diagnostic opens the corresponding line. Export and transfer to the simulator remain disabled until errors are fixed. |
| Academic contract | Keep the readable, standard-library-only `rtl_translator.py` at the root. Cover 25 named instructions across the 32 standard project forms and report error line and column. The Qt UI calls the same `translate()` function. | Test UTF-8 input, direct and indirect forms, no partial output on error, isolated one-file CLI operation, and exact installed source. Add the instructor's examples when received. |
| Assembly and simulation | Keep the two-pass assembler and CPU separate from the translator. Send valid programs to Program Lab with the example's teaching data. Step, reverse, and inspect registers and memory from the actual trace. | Compare register and memory results to independent expectations. The addition example stores 8 at `102`. Use separate cases for indirect addressing, subroutines, and I/O. |
| Reverse translation | Offer `asm_to_rtl` in the same Workbench under a separate contract. Reconstruct the standard form from a named instruction and hexadecimal operand. | Round-trip every supported form. Explicitly reject labels, directives, or invalid input with actionable feedback and preserve the original file. |
| Labs and learning | Build and analyze circuits in Logic Lab, execute architecture programs in Program Lab, and discover exercises in Learning Center through stable links to the same tools. Measure progress from recorded practice. | Every page has a runnable exercise, an expected result, a route back, a reversible action, and data-compatible saving. Circuit symbols, pins, and connections are readable without color. |
| Documents and projects | Keep RTL/ASM files for the assignment and interchange. Use a recoverable, versioned schema for Beta `.mano` files. Validate before mutating state and write atomically. | Test old files, save cancellation, invalid files, reopening, and data retention after upgrades. Every schema addition has an explicit migration path. |
| Visual design | Workbench, Computer, and Logic share an identity, type and color system, and three themes. Persian interface text is RTL; code is LTR. Animation follows an action or actual model change. | Verify real interactions at small window and classroom display sizes, 100% and 150% scaling, both languages, keyboard navigation, visible focus, and reduced motion. |
| Releases and updates | Offer an offline single-file Setup with a bundled private runtime and a Portable option. Check updates manually per channel; notifications are optional and off by default under #63. | Install as a standard user, work offline, preserve files and settings on upgrade, and uninstall. Enable in-app download and execution only after publisher verification and recovery testing. |

The Qt interface depends on tool and model contracts; CPU, circuit, and memory models do not depend on the interface. The one-file academic translator has UI and CLI callers. Curriculum and navigation are catalog data; persistent state lives in documents or local settings. Development PR #100 proposed directory boundaries for that architecture. [Technology](TECH_STACK.md) · [CPU architecture](SIMULATOR.md) · [Learning and navigation](LEARNING_CENTER.md) · [Proposed layout #100](https://github.com/mohammadrezamie/mano-studio/pull/100)

## 3. Proposed sequence and completion gates

| Stage | Work and dependencies | Acceptance evidence |
| --- | --- | --- |
| P0: classroom | Identify one Workbench package by hash. Install on classroom Windows x64 under a standard account. Verify offline addition, register operations, indirect addressing, import, a deliberate error, ASM export, and presentation mode. | Record three real outputs, Windows version, scaling, hands-on acceptance, and evidence under #102. Report any presentation blocker with reproduction steps. |
| P0: public Stable | Review the exact runtime and package, corresponding source, relinking instructions, and notices. Test clean installation and upgrade, then align draft and SHA and publish under the release policy. | Tag and draft match the accepted SHA. Setup and Portable show checksums and signing status. Public downloads are verified independently. |
| P1: public Beta and Stable maintenance | Accept the Beta runtime and package independently. In 1.0.1 fix correctness and stability and selectively backport Workbench changes. Verify onboarding and native files in next-beta. | Each channel has exact-source regression, a separate package, and a migration report. Do not reopen Stable 1.0.0 for feature work. |
| P1: build and documentation debt | Use one status reference and a row per commit, asset, or result. Verify #100 on a new development head on both operating systems, covering CLI, imports, capture, and freeze. | A complete run for that exact change; unchanged standalone translator blob and reversible file layout. Compare CI parallelism with complete coverage and measured time. |
| P2: exercises through projects | Complete Basic Computer and architecture practice, then extend multibit circuits, multi-part documents, RAM/I/O, and learning routes. Deliver each chapter unit independently. | Defined model and input, boundary tests, independent outputs, a runnable main example, bilingual help, persistence tests, and visual acceptance. |
| P3: extension and maintenance | Evaluate advanced textbook families, additional platforms, and secure updates. Arrange publisher identity before enabling an in-app installer. | Windows x64 failure, upgrade, and rollback scenarios; documented decisions for ARM64 and x86; shared models and formats maintained across platforms. |

At the snapshot, the critical path was accepting Workbench on the classroom Windows machine and preparing Stable release evidence. #100, textbook coverage, and Update Center could progress independently. Record the classroom device conditions on a clean install and test an upgrade on an already configured machine. Report hosted CI, hands-on results, and package SHA separately. [#102](https://github.com/mohammadrezamie/mano-studio/issues/102) · [Windows readiness](WINDOWS_READINESS.md) · [Release policy](RELEASE_POLICY.md)

## 4. Issue dispositions proposed at the snapshot

| Issue | Recorded state | Proposed action and close criteria |
| --- | --- | --- |
| [#102](https://github.com/mohammadrezamie/mano-studio/issues/102) Classroom | Workbench and a CI-verified Windows package were available. | Record real classroom results and three cases with package SHA; cross-link public release work in #4 and #23. |
| [#2](https://github.com/mohammadrezamie/mano-studio/issues/2) Academic acceptance | Three input modes and 25 instructions were implemented. #34 tracked operation without typing. | Record the instructor examples contract, a defensible walkthrough, installed package tests, and indirect-form coverage. |
| [#10](https://github.com/mohammadrezamie/mano-studio/issues/10) Stable accessibility | Offline use, motion preferences, and themes existed; native acceptance was incomplete. | Capture keyboard operation, both languages, actual DPI, success and failure flows, and offline testing. |
| [#4](https://github.com/mohammadrezamie/mano-studio/issues/4) Stable release | Multiple evidence generations existed; the draft still pointed to older assets. | Keep one accepted source → artifact → acceptance → release chain. Finish security, source and license, installation, and public release checks. |
| [#23](https://github.com/mohammadrezamie/mano-studio/issues/23) Beta plan | Combined release, distribution, native workspace, and future features. | Keep as the Beta reference; record precise release acceptance independently of the feature roadmap. |
| [#58](https://github.com/mohammadrezamie/mano-studio/issues/58) Startup and input | Workbench had a new logo and splash; an older issue used the wrong spelling of Siavash Eshaghi's name. | Correct the issue spelling with evidence. Test the shared RTL/ASM entry, native DPI, and onboarding compatibility separately. |
| [#56](https://github.com/mohammadrezamie/mano-studio/issues/56) Onboarding | #91 merged into next-beta; the issue was still open. | Test first run, Skip, Replay, existing profile, and offline mode on a real device; compare #59 and #60 with #91. |
| [#12](https://github.com/mohammadrezamie/mano-studio/issues/12) Integrated UX | Navigation and connections among translator, learning, and labs existed in multiple revisions. | Verify round trips, document preservation, and keyboard focus in Beta. Record visual changes separately with evidence. |
| [#8](https://github.com/mohammadrezamie/mano-studio/issues/8) Reverse translation | The Workbench could reconstruct standard RTL. | Check 32 round trips, rejection of directives and labels, and separate file export. After accepting the initial capability, track semantic extensions separately. |
| [#3](https://github.com/mohammadrezamie/mano-studio/issues/3) CPU | Execution, reversal, timing, and real examples existed. #32, #33, and #39 tracked evidence or extensions. | Use an independent oracle for interrupt and timing cases and compare program behavior over multiple inputs. |
| [#11](https://github.com/mohammadrezamie/mano-studio/issues/11) Circuit and waveforms | Circuit construction, combinational and sequential models, waveforms, and state design existed. | Preserve documents, check wiring and pins, distinguish crossings from connected nodes, and test export for multibit and sequential cases. |
| [#13](https://github.com/mohammadrezamie/mano-studio/issues/13) Textbook coverage | All 13 chapters had entries in the ledger; revision boundaries and complete topics still needed recording. | Complete a chapter, section, edition, example, and test map. Judge completion by learning output and evidence per topic. |
| [#5](https://github.com/mohammadrezamie/mano-studio/issues/5) Updates, learning, and credits | Learning Center, the credits view, and some release checks existed. | Route installer security to #63, learning UX to #12, and credits to #58. Close initial scope only after accepting the evidence. |
| [#63](https://github.com/mohammadrezamie/mano-studio/issues/63) Update Center | Development branches had check/download progress; trusted publisher identity for running an installer was not yet provisioned. | Test channel/version selection, download/cancel, publisher and digest checks, user confirmation, and upgrade/recovery on clean and configured machines. |
| [#54](https://github.com/mohammadrezamie/mano-studio/issues/54) x86/ARM64 | Distribution targeted Windows x64. Qt/PySide x86 constraints and separate ARM64 acceptance were recorded. | Evaluate demand, supported options, and a real target-architecture trial independently of x64 release. |

## 5. Proposed disposition of the 34 open pull requests

These were group recommendations, not closure instructions. Inspect source differences and evidence before declaring a PR superseded, and link any older PR to the verified replacement. Draft alone does not justify closing it. [Repository pull requests](https://github.com/mohammadrezamie/mano-studio/pulls)

| Group | PRs | Proposed next step |
| --- | --- | --- |
| Stable reference and older baselines | #98, #99, #83, #72, #70, #24, #22 | Keep #98 as the Workbench source lane and #99 as historical reconciliation evidence. Identify unique changes elsewhere and compare with the selected package before integrating. |
| Beta packaging | #71, #37, #36 | Keep one release baseline and one development line. Backport based on the exact delta against `develop/next-beta` and tested heads. |
| Binary, source, and Windows reviews | #51, #50, #49, #55, #68, #69, #84, #90, #97 | Bring usable evidence into #4 or #23. Keep corresponding source, build artifacts, and the native report together for the accepted package. |
| Layout and CI | #100, #47, #44, #42, #40 | #100 migration generation passed; Windows and Ubuntu validation in the two related runs was cancelled. Revalidate the chosen head. Pick a sharding design by runtime and exact test-set equivalence. [Migration run](https://github.com/mohammadrezamie/mano-studio/actions/runs/46187576924) · [PR run](https://github.com/mohammadrezamie/mano-studio/actions/runs/46187661356) |
| Beta acceptance and features | #59, #60, #41, #39, #34, #33, #32, #25 | Compare with #91 and the Beta head at evaluation. Extract useful samples and assertions separately; link interaction and keyboard acceptance to #2, #3, #12, and #56. |
| Maintenance and documentation | #62, #20 | Keep #62 as the Stable maintenance track. Compare #20 against the current documentation and preserve only applicable changes. Update README status from current evidence. |

## 6. Proposed learning map for all 13 chapters

Each row identifies a first teachable exercise and its next gap. This was tentatively mapped to the third edition (1993); fix section names and exercise numbers once the instructor's edition is confirmed. [Coverage ledger](CURRICULUM_COVERAGE.md) · [Detailed #41 branch review](https://github.com/mohammadrezamie/mano-studio/blob/feature/reactive-glass-audit/docs/TEXTBOOK_AND_UX_GAPS.md)

| Chapter | Existing exercise foundation | Proposed next step |
| --- | --- | --- |
| 1. Digital logic | Adders, truth table, Karnaugh maps, and state analysis | Multibit hierarchical circuits and hazard analysis with an explicit event model |
| 2. Digital components | Multiplexers, decoders, counters, and memory expansion | More parameters, signed comparison, and a reusable library |
| 3. Data representation | Two's complement, BCD, Gray, and Hamming | Fractions and fixed point, SECDED, and separating historical format from binary16 |
| 4. RTL and microoperations | 32-form translation and bus transfers | Dedicated lab for simultaneous operations, resource conflicts, and arithmetic/logic/shift units |
| 5. Basic Computer | Register changes on actual cycles, interrupts, and reverse stepping | Independent oracle for timing groups and combined instruction-bit rules |
| 6. Programming | Two-pass assembly, memory addition, and indirect addressing | Multiword programs, subroutines, polling, and interrupts with measurable output |
| 7. Microprogrammed control | Control memory, microassembler, and sequencer | Mapping/fetch and conflicting control-field exercises |
| 8. CPU organization | General registers, stack, and addressing modes | Compare RISC and CISC with two equivalent programs and their instruction formats |
| 9. Pipeline and vector processing | Five-stage pipeline, hazards, and vector model | Variable latency, throughput experiments, and scheduling policy comparisons |
| 10. Computer arithmetic | Booth multiplication, division, BCD, and binary16 | Decimal multiplication/division, textbook floating-point algorithms, and independent rounding tests |
| 11. I/O organization | Flags, handshaking, DMA, FIFO, and serial I/O | Memory-mapped I/O and connection of a device model to a CPU program |
| 12. Memory organization | RAM/ROM, cache, CAM, paging, and TLB | Multilevel hierarchy, cost and timing, and page-access permissions |
| 13. Multiprocessors | Bus, crossbar, and synchronization experiments | Compare networks, fairness, deadlocks, and cache-coherence examples |

### Evidence to capture for each delivery

Record the issue, branch, commit, test command and result, package version and SHA, device and display scaling, acceptance result, and observed gaps. [STATUS](STATUS.md) tracks current status; the repository README provides entry points. Model guides describe technical contracts and limitations. A passing run on one branch is not evidence for a different branch or package. [Documentation policy](DOCUMENTATION_POLICY.md)
