# Integrated product milestone — 2026-12-09

Base: 27e98ce62b4d2172b8525966121a12726f9135fe; #523 playback merged with four green checks and 84/84 browser tests. Integrate exact current source of #522 (source Save As), #524 (memory history index), #525 (ADD lesson), #526 (capture waveform) without discarding earlier playback or ISZ tests. Shared browser tests are independently appended, not replaced. Individual PRs remain historical review evidence and must not be merged separately if this combined tree lands. All integrated checks must pass before merge; no release promotion. #524 local benchmark is algorithm-only, not a whole-app speed claim. Signing remains separately gated and free-only per #521.

## Browser qualification repair

Standalone capture waveform run 48298961314 built successfully but failed the browser test at `getByTestId('nav-learn')` (job 148285798624). The existing Learn header action lacked that ID; the integrated ADD lesson also uses it. Add the same stable test identifier convention as the existing RTL, CPU and sequential header actions. Keep the actual navigation behavior, accessibility label and all assertions unchanged. Fresh exact integrated tests required; this is a confirmed test-navigation mismatch, not evidence that the lesson logic passed.
