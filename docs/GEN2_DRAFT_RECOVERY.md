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
