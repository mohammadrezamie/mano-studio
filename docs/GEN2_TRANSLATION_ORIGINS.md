# Native instruction origin explorer

The translator already returns physical instruction source anchors, but previously the UI used only their count. This forward milestone adds exact inclusive output-row ranges, emitted by the existing Rust path: ordinary/guided forward instructions, reverse compact/timed/execution/untimed/addressed blocks, and complete-program WORD ranges recorded during rendering. Source anchors are not necessarily every contributing microoperation; this is not CPU execution order or a proof of semantic equivalence. Generated data, layout directives, separator rows and trailing notes outside instruction blocks are deliberately not mapped. Existing output text, encoding, safety warnings, export and transfer contracts remain unchanged.

Both workspaces provide bilingual, paginated instruction-origin navigation, source and output selection, search of mapped text or exact s:source/o:output row, guided repetition and program caveats. Source selection supports plain text and Monaco actual line positions. Invalid supplied mappings fail closed; an absent optional field keeps older mocked/review adapters compatible without inventing ranges. Current desktop engine always emits it. No network, dependencies or extra IPC. New source/mode invalidates the result and map through existing lifecycle.

Tests: independent Rust full-program range fixture (including data, ORG and inherited notice), native forward/guided and five reverse mode cases; isolated V8 3 test bodies / 8632 assertions covering mixed newline/Unicode offsets, malformed range rejection, 4096-row pagination and exact search; browser syntax verified, actual Node/Playwright/Rust/native build pending. Browser fixture covers both locales, guided repeated anchor, reverse multirow range, invalid map and edit invalidation. Graphify main a2b6e4f queried; exact forward compiler, renderer, native bridge, Monaco and both workspaces reviewed. Stacked on #705 exact c4fb12a1d71a1ba3f95be3e8620f040102ad2a76; do not integrate before parent qualification. Not a December release prerequisite or change to frozen candidates.


Final integrated review adds actual Monaco row selection and switch-back to plain editor, full-program fixtures in both directions, data/layout gap checks, and mixed empty/terminal row offset cases. Selection now scans only through the requested final row rather than allocating all line offsets. Isolated V8 4 test bodies / 8703 assertions passed; browser module parses. No actual Playwright run claimed. Full qualification remains required.


#705 exact integrated head c4fb12a1d71a1ba3f95be3e8620f040102ad2a76 passed all six workflows (Tests 49116408809, Rust 49116408808, parity 49116408818, React 49116408840 with 251/251, Portable 49116408791, NSIS 49116408783 including actual install, local WebView launch and uninstall). Merged to 95c92d5fa70e63aa3fac9dd07a52776e42daadd9; exact tested-to-landed diff empty. #707 stacked parity 49117883427 passed. Reconcile actual ancestry without altering the implemented product code, and qualify the resulting exact head once against develop.


Integrated run 49118066625 failed one browser assertion at line 33: the immediate DOM count after native details toggle was zero before React had populated the panel. Rust, repository and parity and Portable succeeded. This correction controls the details state synchronously through its native summary activation, waits for actual rendered rows before asserting exact counts, and extends the same milestone with anchor/instruction/output coverage, bounded selectable unmapped ranges and previous/next selected instruction navigation across filtered pages. Unmapped rows are not translation errors. Added independent large coverage and search assertions, exact gap selection browser fixture and selected-row checks. Focused V8 6 test bodies / 16903 assertions passed; browser syntax verified, actual integrated CI still required. Preserve the previous failure rather than claiming a pass.


All six exact checks passed on 090152ebe4c8a39a33634948306514319082dd05 (React 49119320395, NSIS 49119320375, Rust 49119320367, Tests 49119320466, Portable 49119320417, parity 49119320393). Develop independently advanced to b43a234a8eb0ea1af391fec31fdd738eddd8f70b with four disjoint wide-gate migration files; preserve these exact files and ancestry, then qualify the integrated tree before merge. No product origin code changes in this reconciliation.

## Bilingual coordinate search

Both explorers accept a single source or output row and inclusive ranges such as `s:2` and `o:2–4`. Numeric coordinates accept ASCII, Persian and Arabic-Indic digits; text search matches literal mapped source and output text. Source ranges include every instruction whose engine anchor is in the interval; output ranges include instructions whose actual extent intersects it. An empty gap does not become an instruction. Results announce the count; Clear and Escape restore the full view without leaving the search field. Previews never truncate halfway through a supplementary Unicode character. Translation, saved code and origin mappings are unchanged.

## Bounded diagnostic jumps

The plain RTL editor, Assembly-to-RTL and Computer use the same physical-row locator as the origin explorer. A diagnostic jump does not split the whole source into lines or allocate a scalar array for a long row. The scalar scanner stops at the requested column, preserving document BOM adjustment, supplementary Unicode, EOF insertion points and Assembly operand selection. Monaco continues to use its line model and the same scalar-to-editor offsets. No change to diagnostics, translation, execution or files.

## Search complete mapped instruction text

Literal search checks the entire physical source anchor and every output row within its engine-reported range. It still excludes unmapped data, separators and notes. A result can show the matched excerpt and its exact output row without changing what the output button selects: the full native instruction range. Guided instructions reuse their shared source row, output ranges are disjoint, and the explorer still renders pages of at most 20 short previews. Coordinate queries, the translation itself, annotations and saved bytes are unchanged.

Matched excerpts keep the original Unicode spelling even when case-insensitive search expands a character. A failed Home project read must not destroy searchable converter text or select a partial output block.


## Keyboard continuity at navigation boundaries

Previous and Next keep keyboard focus when an instruction or page boundary is
reached. Boundary controls announce their disabled state and ignore another
activation; the current ordinal and page are announced without moving focus
to the editor. This is navigation only, not a change to the native map,
translation, source selection or exported content.
