# Integrated Beta qualification — full program, update assurance, arithmetic lab

Owner batch-development directive, refs #246, #581, #582, #583, #588, #589.

## Exact source and evidence

- Current Beta base: ec2818269fe30c4788c4d4134633f598b4e6a19a, including landed Qt Karnaugh preview #588.
- Full-program and report candidate #582 head 22b78a91a19bfd9f6073ce339ec48e5e7b3455cf, synthetic merge 1c0fedb5d5884bbf56f1ada5bd7979c928498a29, tree 18d96e57c293aef56d272d2e74776c94150c83e1: all six workflows passed. Browser job 149472860411 explicitly recorded 128/128; NSIS job 149472860230 passed, including native trace format/size test. Prior qualification remains valid for that tree only.
- Update readiness #583 head c5d44c821d7ff0910277d1e61b1c0b3b0085484a: stacked Tests 48636139018 and parity 48636139442 passed, not full desktop qualification.
- Arithmetic lab #589 head 7d10e8eb643c74bf20a1d8ee05741e427bd03524: stacked Tests 48638350292 and parity 48638350647 passed; 1,376,549 authored arithmetic scenarios still require actual Rust test evidence.

## Integration decision

Combine the existing related product milestone candidates into one direct Beta candidate for one full qualification cycle. Preserve exact feature blobs wherever disjoint. The only overlap with landed #588 is desktop-ready.mjs, where its exact unique Karnaugh acceptance hunk is applied after the existing wide-gate smoke. Extend the smoke-only stage guard through 57 so native diagnostic reporting covers the new acceptance. The current Beta Home, project parser, package test script, and Karnaugh assets/tests remain intact. No separate full-suite rebuilds of the three older candidates requested. Do not close superseded PRs until the combined candidate passes all applicable gates and lands; retain original branches and evidence.

Fresh core, parity, general, workbench, Portable and NSIS qualification required on the exact new synthetic merge. Graphify scoped main index 1e1d36a, assembly_to_rtl impact, arithmetic legacy tests-for and exact source trees consulted. No Stable or public release change, no trust-root introduction or update gate activation. No new dependencies beyond the already authored, locked updater delta. No local runtime test claim.
