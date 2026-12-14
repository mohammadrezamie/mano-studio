# Reveal selections in long translation listings

The instruction-origin explorer and diagnostic buttons select exact source/output spans. A native textarea may keep its previous internal scroll position even though the displayed selection and keyboard focus changed. This makes an off-screen diagnosis or instruction look like a no-op, particularly in the plain editor and read-only outputs.

The workbench now measures the start of the selected span in a temporary, hidden layout mirror only for explicit jumps in scrollable textareas. It uses the actual content width, font, tabs, wrapping and padding, reveals the start of long selections, and leaves already visible selections at their existing scroll position. The original source, output, clipboard, and engine offsets remain unchanged. The mirror is bounded to one MiB of UTF-16 code units and removed immediately. Monaco already reveals its own ranges and is unchanged.

Browser regression covers forward and reverse origins, unresolved operands and late diagnostics in both interface languages. It exercises a narrow viewport and a very long wrapped line, and checks selection bytes and the editor's scroll rather than only testing focus. This does not claim installed Windows or offline release acceptance.
