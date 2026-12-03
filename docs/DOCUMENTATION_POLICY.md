# Documentation policy — living README

## Public product presentation (current owner decision)

README is the general engineering user's front door, not a classroom handoff. Explain purpose, implemented versus planned capabilities, downloads, reproducible examples, architecture, test evidence, development status, roadmap and team. Academic origin appears in acknowledgments only; keep older classroom records as history. Use exact names from [CONTRIBUTORS](../CONTRIBUTORS.md), without guessing account IDs or copyright ownership. Distinguish current generation and the proposed Gen 2 architecture. The earlier instructor-first and Python-only framing does not govern new product work.

## Current sources and historical classroom records

Keep the [public README](../README.md) concise and link the current download evidence. The [instructor review page](INSTRUCTOR_REVIEW.md) is the dedicated classroom entry point. [DOWNLOADS.md](DOWNLOADS.md) is the current evidence ledger; [README.md](README.md) is the docs index; [FOUNDATION_RESET.md](FOUNDATION_RESET.md) governs future UX. Refresh README and downloads together after successful exact-head packages. Clearly label sign-in/expiry, unsigned review versus release, historical screenshots and unsupported platforms. Retain evidence and distinguish it from current claims.

Owner decision, 2026-11-25. The README is the current entry point, not a one-time marketing document. This rule applies permanently to both Release and Next-generation tracks.

## Definition of done

Every meaningful change must update README.md and the affected documentation in the same work cycle, preferably the same PR/commit series. Record feature additions/removals, routes, UX, dependencies, compatibility, academic rules, known limitations, tests, packaging, release state, and roadmap changes. For an internal change that does not affect user-facing claims, update the status/handoff and explicitly record why the README needs no content change. Do not postpone a material README change until release.

- Before work: inspect live main, active release/feature heads, README and relevant docs.
- During work: keep the branch's feature/status descriptions accurate; label draft or unverified features.
- After work: reconcile README, STATUS, CONTINUE, affected guides, curriculum and issue/PR evidence. Verify relative links and asset paths at the actual branch.
- Before merge: reconcile concurrent documentation edits and distinguish the merged baseline from candidate and future features. Never restart active release CI simply to change marketing copy; use isolated docs updates and merge at a safe checkpoint.

## Evidence and visuals

Write repository prose, documentation, source comments, commit messages, issues, and pull requests in English. Keep the product interface and learning content bilingual; retain necessary Persian locale resources, exact names and attributions, and intentional language fixtures. Do not generate Persian text inside images. Follow the [brand system](BRAND_SYSTEM.md) rather than reusing superseded marks. Use restrained badges and a small number of representative screenshots. Record visual asset provenance. Do not present generated concepts as screenshots, fabricate official seals or endorsements, or link nonexistent images. Link verified artifact runs when screenshots are not bundled. Use accessible alt text and relative paths for local assets.

Every numerical or release claim must name the relevant commit/run, and pending tests must remain pending. CI screenshots are not native acceptance. Distinguish indexed chapters from complete textbook coverage, source merges from public releases, and the standalone academic translator from optional labs.

## Review checklist

- [ ] README reflects the meaningful changes, or a documented no-impact rationale exists.
- [ ] Release and next-generation states are clearly separated.
- [ ] Installation/CLI commands, links and local assets match actual files.
- [ ] STATUS, CONTINUE, affected guides and issue/PR evidence agree.
- [ ] Unverified features, limitations and tests are explicitly labeled.
- [ ] English repository prose, truthful captions, restrained images, and unchanged Persian/English product localization.
- [ ] Offline behavior, actual user data, required notices, and tested technical contracts are preserved; historic implementation choices do not constrain a verified transition.

This policy requires human/agent review; it does not claim that an automatic documentation freshness check is installed.
