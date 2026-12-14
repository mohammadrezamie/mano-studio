# Explicit cross-session source recovery — forward workbench milestone

Base 981ea72aac44ef81a5873f15c8bc4f9cbba9c0bd. The existing useSessionDraft uses sessionStorage: refresh/navigation recovery, not an assurance of recovery after closing the application. This vertical slice adds explicit local copies to RTL, Assembly-to-RTL and CPU source editors without altering the existing session recovery behavior, project format, native engine, or saved-file semantics.

One copy per editor and application profile. Store exact source (including incomplete or invalid code), mode and display-only filename; the copy is separate from results and traces. Every keep/update, restore, or removal requires explicit confirmation. No automatic persistence or automatic replacement of a newer draft, no network/telemetry, no native IPC. A restore calls the existing invalidation paths before setting source/name/mode, so prior translation, diagnostic or CPU trace is not presented for restored code. Existing source file remains unchanged. Scope does not include permanent storage guarantee, cloud sync, other lab state, or actual installed update/rollback acceptance.

Bound records before parsing, validate schema/version/workspace/mode/UTF-8 length, reject unsafe filename labels and invalid timestamp. Compare observed raw value and live draft at confirmation to prevent stale operations; localStorage is not a transactional multi-window database, so this is not a cross-process locking guarantee. Unreadable records require explicit removal; storage errors do not intentionally erase an older copy or current source. No storage write per keystroke. Both locales, shared design tokens, narrow-layout wrapping, explicit safe Cancel/Escape, non-color state labels. Explain profile clearing may remove copy and normal Save source remains primary.

Focused isolated JS adapter: 4 test bodies / 45 assertions passed; actual Node and Playwright/native Windows pending. Browser test covers three workspaces, both languages, fresh page with the same local profile, no auto restore, cancel, storage quota, stale copy and removal. Exact app restart/upgrade/rollback and concurrent windows remain separate native acceptance. Graphify main a2b6e4f queried; current forward sessionDraft, project, source editor and lifecycle sources directly inspected. No public release or frozen-candidate change; does not delay December releases.


## Integrated interaction and safety review

Canonical record encoding rejects ambiguous duplicate fields and unexpected text representation rather than silently accepting a damaged copy. Stored UTF-8 byte count is memoized by saved-copy identity; no per-keystroke rescan of the saved text. Added current-versus-stored indication, explicit refresh for stale/unavailable storage, and post-render focus restoration on Escape/confirm. Browser acceptance now imports original Persian filenames, retains mode and exact text, confirms cancellation leaves active result intact, restores through existing invalidation (RTL/ASM result and CPU trace cleared), tests fresh page/profile persistence, stale conflict, corrupt record removal, quota and no external network requests. Actual Node/Playwright/native checks still pending. Final isolated adapter 4 bodies / 47 assertions passed. No changes to frozen candidates or public releases.

## Cancel a pending file read

RTL to Assembly, Assembly to RTL, and Computer each offer **Cancel file read** while a selected source file is still being read. Activate the button or use Escape while it has keyboard focus. Focus returns to the corresponding file-picker button. The current source and any completed result remain intact; a late completion or error cannot replace them or open a replacement prompt. This cancels application handling of the read, not necessarily the browser's underlying disk operation. Select a different file to try again. A successfully read, different source still needs the ordinary replacement confirmation when a draft exists.

If a read finishes while **Cancel file read** owns keyboard focus, focus returns to the picker instead of dropping to the page. A different file needing confirmation focuses the usual safe keep action. This return to the picker only runs if the disappearing Cancel action still owns focus; normal confirmation and draft-opening behavior is unchanged.

## Keyboard return after saving source or translation output

The active translator or Computer editor returns focus to the Save action
after a successful, cancelled, or failed native request if disabling that
action was what lost focus. A different focused control or workspace keeps
ownership; a removed or still-disabled action is never focused. Save remains
disabled while waiting, and file content, names, output annotations, result
status, and stale-result guards are unchanged. This covers source saves and
the translators' standard and annotated file exports, not audit/trace reports.
A browser regression uses delayed desktop-bridge responses in both languages;
actual Windows native dialog behavior remains separate from this UI check.

## Portable filenames for long or annotated source names

The suggested export name is bounded before native Save As and checked again
after byte clipping and trailing-space/dot removal. A valid imported filename
can otherwise shorten to a reserved Windows basename when the guided export
adds its longer suffix. Keep the existing protective prefix for such results,
without widening the byte limit or weakening the native file chooser checks.
If the source stem already ends in the guided marker, the annotated export
adds that marker only once. The original source label, UTF-8 content, and
guided annotations are not renamed or edited. The workbench regression covers
the clipped basename and the single marker in addition to normalized Persian,
non-BMP and multibyte suggestions.

### Reports and saved checkpoint source

The keyboard return rule also covers saving the read-only Assembly copy from a
saved Basic Computer checkpoint and the round-trip audit's Copy and Save actions.
It only returns focus to the same still-visible button when an asynchronous
operation displaced it; moving focus, closing or replacing the preview, or
invalidating the audit never redirects focus to an old action. The receiver
still gets the original source or report, with the same format, annotations,
and permission checks. The copy-denied manual report and browser checkpoint
download remain available.
