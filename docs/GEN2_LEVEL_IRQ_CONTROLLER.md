# Shared bus level-sensitive interrupt controller

Follow-on to #836 and the broader platform roadmap. The existing Chapter 11 native interrupt lab uses latched requests and nested priority service; it is retained unchanged. This new functional teaching controller models a different, level-sensitive, non-nested interface and is connected to the shared ROM/RAM/GPIO/timer bus.

The controller occupies 5000–501F in the fixed 16-bit teaching address map. Six aligned 32-bit registers:
- 5000 mask (R/W, low four bits).
- 5004 raw source levels (R).
- 5008 eligible levels (R).
- 500C claim (R, side effect: return winning ID or 0, and mark winning ID active).
- 5010 completion (W, only matching nonzero active ID accepted).
- 5014 active ID (R).

Reset mask/active zero. ID 1 (highest) is the existing timer's IRQ output, IDs 2–4 are three external input levels fixed per run. While an ID is active, all further claims return 0 (non-nested). A claim does not clear a source; correct completion releases the active ID, and a still-asserted enabled level immediately reappears. Clearing the timer pending flag and completing the controller claim are distinct actions. Invalid width, alignment, register value, reserved register, write-only read, read-only write and wrong completion preserve state. Only explicit T commands consume modeled timer ticks. No CPU exception entry, architectural vector, real MCU/PLIC/GIC compliance, electrical timing or actual interrupts are claimed.

The bilingual shared-bus lab shows external level controls, mask/raw/eligible/winner/active/IRQ and the timer state together. Includes a concrete premature-completion/reclaim/source-clear/complete example. Existing RAM, ROM, GPIO and timer exercises remain available.

Exact fetched model 04c4586356e9992795ccc7fc8db5c42fd137f649, bus 6cddfe5eb6a904ddc5fef0a76a30238a1b171730 and test 437cb8a7caca8622e8cfc04b9c54eedc8c7d6fce: 592,362 authoring-runtime assertions passed across five committed model test callbacks. This includes 547,509 existing bus assertions and 44,853 new assertions. All 16 source levels × 16 masks × 5 active states verified against independent candidate selection, plus completion matching, rejection atomicity, timer reassertion and all external input combinations. Extended bilingual Chromium journey is committed but integrated compilation/browser/Windows qualification remains pending.

Graphify snapshot 3ce8e18 consulted; exact forward shared bus, standalone timer and native io_control source reviewed. Stacked on exact #836 head c5234dfd; no publication, signing, native IPC, dependency, business or external server changes.
