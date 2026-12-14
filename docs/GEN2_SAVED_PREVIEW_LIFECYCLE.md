# Gen 2 saved-project preview lifecycle

Home keeps the currently verified read-only preview while reading another saved
file. A malformed, oversized or unsupported replacement is reported without
removing that preview or resetting its selection. Editable RTL, Assembly,
Computer and circuit work remains outside this preview operation.

After verification succeeds, a new preview starts with its own initial view,
even if the file has the same basename as the one it replaces. Explicitly
closing a preview or leaving Home invalidates a file read that is still in
progress; a late completion cannot reopen it or pull focus back. Native
minimization or checkpoint replays belong to the specific loaded project.
This is not a change to supported formats, native disk saving or release policy.

Opening an architecture project from Home asks before replacing a different,
valid architecture draft recoverable in the same tab. Keeping the draft or
pressing Escape leaves it untouched. Selecting another file or leaving Home
dismisses the old request. When no different recoverable draft exists, the
project opens directly. This prompt does not save either project to disk.

## Keep the right architecture draft

Home's replacement prompt covers the exact recoverable session snapshot it
showed against the selected file. If that snapshot changes or cannot be read
again before confirmation, the old confirmation no longer opens the file.
The current recoverable bytes are left alone and keyboard focus returns to
the opener so the user can choose the file again. If recovery is already
unreadable at selection, Home does not replace or remove it. The comparison
is a same-session safety check, not a transaction or an assurance of
persistence across profiles or application upgrades.

In the architecture designer, a pending file read now has **Cancel file read**
and Escape on that action. Cancelling leaves the graph, history, and recovery
data intact and returns focus to Open project. Another file can be selected
immediately. A late success or failure cannot release a newer operation's
lock, open a replacement prompt or move focus. A current invalid completion
returns focus only if the disappearing Cancel action owned it; a verified
current file retains the normal Keep/Replace prompt and explicit edit path.
This cancels application handling, not the underlying operating system read.
File format, storage scope, trace semantics and native Save As are unchanged.

Bilingual browser regression covers actual session bytes, stale confirmation,
unreadable recovery, delayed file completion, focus and explicit new-file
replacement at desktop and narrow widths. Graphify's indexed main
`a2b6e4f58107cd175c4b54f9346552b5a7a6fc69` could not resolve the forward
architecture and Home replacement symbols; the exact workbench, decoder,
draft lifecycle and original browser tests were inspected directly. Native
Windows release and offline installer gates remain separate.

## Cancel a module authoring draft read

The module editor offers Cancel while reading a local authoring draft. Cancel
returns focus to its picker and leaves both the authoring draft and active
architecture circuit intact. The cancelled operating-system read may still
settle; it cannot clear a newer read, show an old error, replace either editor
or move focus. A new successful read still requires explicit confirmation
before replacing the authoring draft. It never applies an active circuit. An
invalid current read returns the user to the picker for retry unless they have
moved focus elsewhere while it was pending.
