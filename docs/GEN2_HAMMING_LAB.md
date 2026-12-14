# Chapter 3 follow-on: Hamming and SECDED

This branch builds on the frozen integrated academy candidate #792 at 66be64cdb66f7c6cb7a2d825d05ba9f06fbb741e without changing that candidate or starting another full packaging workflow. Graphify main a012eb2 was consulted for the legacy Hamming implementation and tests. The new implementation uses a pure frontend educational model, not the legacy engine or native CPU.

- Hamming (7,4): even parity at positions 1, 2, 4; data at 3, 5, 6, 7 from least significant to most significant. Extended (8,4) adds overall even parity at position 8. Display order is explicitly position 1 first.
- Decoder uses only received bits, computes the syndrome, distinguishes the overall parity condition and refuses to deliver corrected data on an indicated uncorrectable double-error pattern. Single-error correction is conditional on the code's error assumptions. Basic Hamming can miscorrect two errors; SECDED is not guaranteed for three or more.
- Live transmission and bit flipping, parity groups, prediction feedback, comparison with the transmitter only in the lab, independent double-error challenge with local progress, English and Persian, search aliases for Hamming/SECDED/ECC. No dependency or network changes.

Authoring-runtime model checks: 2,387 assertions passed, covering all 16 data nibbles, all single-bit errors in both modes, every distinct double-bit error in SECDED and literal codewords. Repository tests additionally cover invalid input, a concrete basic-Hamming miscorrection and bilingual interaction. These are not a full app build or browser/native qualification. Keep this branch separate until #792 is resolved, then integrate and qualify as a coherent later batch. No public release, installer or signing changes.
