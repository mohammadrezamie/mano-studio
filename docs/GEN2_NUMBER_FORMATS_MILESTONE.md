# Integrated number-formats Academy milestone

Composes the completed signed representations/fixed-point work (#802) and follow-on binary16 inspector with a new packed BCD arithmetic laboratory. Rebased by copying exact source files onto landed forward source 95798db7; the four shared modified base blobs were checked against 7135460 before copying. The existing recovery and translator improvements are retained. The final integration extends the discovery aliases and common test entry.

BCD: two/four decimal digits, raw binary digit sum, +6 correction, propagated carry, nine's complement plus one for subtraction, explicit modulo residue and borrow semantics. Each digit requires a prediction/reveal before continuing; invalid nibbles do not produce output. Educational model, not a new native Mano instruction. English/Persian UI and responsive existing design tokens.

Evidence: #802 passed all five CI workflows at its original head. Exact authored fixed-point model passed 464,658 checks; exact fetched binary16 model passed 382,980; new BCD model passed 430,000 checks across all two-digit operand pairs and both operations, every four-digit encoding and selected deterministic four-digit pairings. Total 1,277,638 authoring-runtime checks, not a claim of exhaustive four-digit pairs or complete chapter coverage. New combined TypeScript/browser/native CI qualification pending. Graphify 5580de6 consulted; exact forward files and legacy decimal implementation reviewed.

No change to the published Beta 4, native translator, signing, dependencies, or automatic installation. The existing public release is immutable.
