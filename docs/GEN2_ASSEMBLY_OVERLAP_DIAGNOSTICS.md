# Gen 2 Assembly overlap diagnostics

The symbolic assembler rejects an instruction or data directive that would overwrite a previously allocated address. Select the opcode or directive on the rejected row, rather than its label or the original instruction at that address. This is diagnostic information only: no memory is allocated, no source is changed, and conversion or simulation still fails atomically.

The lower-level numeric listing encoder does not recognize labels. A malformed address containing a comma or colon is reported at its actual operand rather than being misinterpreted as a label when locating the error. The symbolic path still locates tokens after a validated label. Missing operands keep the existing row-only behavior.

Regression coverage checks both conversions plus the symbolic assembler, mixed source line endings, and both editors in English and Persian. Graphify's indexed main file dependency report identified the symbolic and reverse paths; the exact Beta source was then checked because it is newer than the graph.
