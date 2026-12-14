# Chapter 3: data encoding and parity laboratory

Forward Beta educational slice. References: Morris Mano, Computer System Architecture, third edition, Chapter 3 (data representation and error-detecting codes). Original explanations, not reproduced textbook content. Graphify main a012eb2 was consulted for the existing RepresentationLesson and legacy data code models; exact forward f753541 was inspected. The legacy Python code is reference only.

## Experiments
- Reflected 8-bit Gray encoding, inverse prefix XOR, adjacent/wrap Hamming distance, live binary and Gray values.
- Two-digit unsigned packed BCD: 0–99, editable received nibbles, explicit invalid A–F digit patterns. No signed or arbitrary-width decimal arithmetic.
- Eight data bits plus a single even/odd parity bit. Explicit bit flips, receiver check, prediction and feedback; no error correction or guarantee for even-numbered flips.
- Independent three-question assessment, local best score and a guided exercise, bilingual labels. No network or new packages. The pure JS model follows the existing frontend representation lesson pattern; it is not a native CPU/RTL simulator and does not change CPU semantics.

## Verification
Authoring runtime checked the implemented model functions against 25,204 assertions: all 256 byte patterns, both Gray round trips, adjacent/wrap distances, all 100 BCD encodings and 256 decoded patterns, both parity modes for every byte, all nine single-bit flips and 36 distinct double-bit flips per mode. The repository test adds explicit invalid boundaries and literal BCD cases, and registers a Chromium journey in the existing guided-academy test suite. TypeScript build, actual browser journeys, native Windows acceptance, and visual/performance measurements remain pending. No new release or frozen installer modification. This is a bounded Chapter 3 improvement, not full chapter completion.
