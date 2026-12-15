# Gen 2 classroom draft recovery

The RTL, Assembly and Computer editors and the circuit, flip-flop and register
labs keep a best-effort recovery checkpoint in the current window or tab.
It is not a permanent file save, a cross-device copy or a restoration of
calculated output, CPU traces or undo history. Use the normal Save As actions
for files that must survive a closed window or cleared browser storage.

For the three source editors, a recovered named draft also keeps the accepted
file name as a label and the next export suggestion. No source path, file
handle or write permission is stored. Older checkpoints without a name still
recover normally, and an invalid stored name does not discard the source.

Visible edits are debounced to avoid writes on every keypress. A transition to
the hidden document state checkpoints pending changes immediately, before some
browsers and WebViews throttle or suspend their normal timers. Page exit still
has its original final checkpoint. A visibility event does not rewrite a clean
draft, and a visible event does not force any write.

Existing validation and limits remain. A failed write does not clear the live
draft; the app invalidates the older checkpoint when storage allows it, warns
on a hidden-state write failure and may retry while the current draft remains
live. No recovery is promised after a crash or when storage itself is blocked.

The browser regression holds the normal debounce and sends synthetic lifecycle
events to the real English and Persian Workbench. It tests all six draft
categories, repeated events, quota failures, exit fallback and reload.

When a pasted draft exceeds 1 MiB in UTF-8, the desktop workbench explains
the limit before sending the source to the translator or CPU. Toolbar actions
and keyboard conversion shortcuts use the same guard. Exactly 1 MiB remains
eligible; native validation remains authoritative. The editor keeps the
entire draft available to copy, and a browser-only backup can still download
the complete text. Reducing the input below or to the limit restores the
desktop actions without reopening the document.

## Unreadable tab checkpoints

The RTL, Assembly and Computer editors distinguish an absent checkpoint from
one they cannot read (invalid JSON, unsupported version/mode, or an oversized
record). A labelled example remains usable instead of being mistaken for a
recovered draft. Editing it, hiding the page, or leaving the page cannot
replace that old checkpoint automatically. Save Source and deliberate
persistent recovery copies remain separate alternatives.

The user can review and explicitly replace the old tab checkpoint with the
current text, mode and filename. Cancel, a storage failure, a newer checkpoint
or a changed draft during confirmation leave the previous stored bytes and
the live editor unchanged. After a successful replacement, normal tab recovery
resumes. This is not a permanent file save or an attempt to decode unsupported
stored data.

Circuit, flip-flop and register checkpoints also distinguish missing storage
from malformed or unsupported records. They disclose when current inputs are
not being checkpointed. Automatic saves, visibility changes and page exit keep
an unreadable record intact. If storage was initially inaccessible, pending
writes first inspect it and protect any existing record.

A deliberate replacement reviews the current lab inputs and the exact stored
state. If either changes before confirmation, the app requires a fresh review;
a failed replacement keeps both versions. Circuit files and calculated outputs
are not changed by this action. Existing supported tab records keep their
format, and successful replacement restores ordinary automatic checkpointing.

The Academy microprogram and CPU/DMA labs protect unreadable tab checkpoints
under the same rule. Opening the Academy alone or importing a project into a
live editor is not consent to overwrite an unreadable copy. Edits to readable
drafts are still checkpointed immediately because these labs unmount when
navigating elsewhere. An ordinary microprogram reset still discards its
verified editable checkpoint; it cannot erase an unreadable record. Neither
lab recreates computed traces from tab storage.

Architecture follows the same protection on ordinary entry and in-lab file
open. Home still checks the exact earlier checkpoint before replacing a
verified Architecture draft and refuses an unreadable one. In the lab an
unreadable record stays intact while the live circuit changes, and replacing
it requires a valid edge count and separate confirmation. File saves,
workspace history and calculated traces remain separate from tab recovery.

The Module Designer protects its separate authoring checkpoint on Academy
entry, edits and draft-file imports. A verified draft file may replace the
live authoring inputs without replacing the protected checkpoint or the
active circuit. Closing the designer cancels an outstanding recovery prompt.
A deliberate checkpoint replacement does not apply the draft to the circuit
or change any saved files.

The Microprogram and CPU/DMA file pickers distinguish a pending read from
native saves and simulation runs. Cancel or Escape releases the editor
without changing either live inputs or the recovery copy. A cancelled OS
read may still finish, but its result or error cannot replace a newer
request, enable its controls early, or change keyboard focus.

Read-only Home previews take keyboard focus when the file-open action still
owns it. If someone moved to a different control while the file was reading,
the preview still opens but does not interrupt that control or its input.
Closing the preview by keyboard returns focus to Open saved project.

Retrying a translation of the same draft and mode keeps its last successful
listing visible while the local engine responds. If the invocation is
interrupted, the editor labels that earlier listing and lets the user make
an explicit copy or save; transferring it to another workspace stays
disabled until a successful retry. A malformed native reply or a source
diagnostic still fails closed, and editing source or format clears the
earlier output. A late reply cannot revive output from a superseded draft.
