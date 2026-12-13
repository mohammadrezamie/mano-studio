# Guided logical accumulator shifts

The forward development line supports explicit standalone guided expressions `AC <- AC << n` and `AC <- AC >> n` for constant counts 0–16, including supported radix/localized literals and fully parenthesized constant arithmetic. Strict Mano matching is unchanged. The sequence uses real CLE/CIL or CLE/CIR instructions; each iteration inserts zero and E becomes the last discarded bit. A count of zero uses CMA twice and preserves E. No scratch word, invented opcode, arithmetic right shift, implicit wrapping of the count, or multi-assignment extension. PC, SC, timing and interrupt equivalence are not claimed. Existing guided warnings and annotated export identifiers are reused, with localized count error and shift explanation.

Independent test enumerates 2 directions × 17 counts × 65,536 AC values × 2 initial E states = 4,456,448 cases, plus production CPU edge tests and malformed-input cases. This is a planned test count, not a passed result until actual CI completes. Graphify Mano a2b6e4f and current exact sources reviewed. Frozen release candidates unchanged.

## Classroom integration

Four bilingual Chapter 4 examples cover left/right, zero count and all sixteen bits, including explicit final E effects. The example library searches contiguous shift operators regardless of surrounding whitespace and localized digit aliases, never normalizing a split operator. The RTL symbol keyboard inserts each exact two-character operator at the user's selection and labels them as guided-only. The installed native catalogue smoke already checks every declared example through the actual engine; browser tests check matching, preview, replacement, keyboard insertion, and both locales. The previously tested core implementation is unchanged by this integration; rerun exact head qualification before merging.

## Interactive bit-state mini-lab

All four catalogue lessons now show a bounded local visual data-state model, with editable initial hexadecimal AC and initial E, 17 labeled bits, per-instruction state transitions, changed-bit underlines, exact final state, keyboard-accessible step controls and reset on lesson/input changes. The model is explicitly not native CPU execution, timing or translation. It has no network, persistence, dependency or extra privilege. Independent literal/sampled math tests and bilingual browser checks cover invalid inputs, localized digits, individual clear/rotate states and final 16-bit carry. Native catalogue qualification remains separate.
