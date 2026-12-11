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
