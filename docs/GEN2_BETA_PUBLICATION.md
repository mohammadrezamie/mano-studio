# Exact Gen 2 Beta publication

This prepares publication of the frozen v1.1.0-beta.1 candidate only. No approval file is included in this change, and the workflow cannot publish on a pull request. The successful exact candidate and coexistence evidence must be separately reviewed and recorded before creating the approval file on main.

The approval pins the frozen candidate evidence hash, source tree, all six asset digests, notes hash, exact successful coexistence run/head/artifact/digest, reviewer, and explicit limits. The script rechecks the exact artifact and all Portable files, corresponding source, installer qualification and actual coexistence report before staging a draft. It verifies the draft assets and published tag without overwriting existing releases. A failed stage stays private; recovery requires the exact numeric draft ID and all hashes still matching.

The Beta is a prerelease, never Latest. The public Stable release ID 470656723 and its exact tag and asset inventory must remain unchanged before and after publication. Both channels are unsigned manual downloads at this stage, and the Beta does not contain the guarded native updater. No feed or key is provisioned. The candidate is separate from ongoing development, which must not be reset to the frozen release branch.

Required remaining acceptance: exact default-path Stable/Beta coexistence and independent uninstall; review of exact evidence; explicit limitation disclosure for clean missing-runtime, disconnected VM, legacy migration and incomplete settings isolation. No untested functionality is marked verified.
