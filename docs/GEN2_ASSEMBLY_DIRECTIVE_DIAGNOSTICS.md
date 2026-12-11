# Gen 2 Assembly directive diagnostics

The symbolic assembler, Computer workspace, and both reverse conversion formats
use the same source locations for malformed directives. A missing required
value points to the directive; an extra value points to the first unexpected
token. Source after `END` points to the first non-whitespace token on that row,
including a label when present. Positions are one-based Unicode scalar columns
in the original row, with the same behavior for LF, CRLF and CR source files.

This changes the diagnostic location only. The accepted numeric and symbolic
assembly, directive execution semantics and current release downloads are
unchanged.
