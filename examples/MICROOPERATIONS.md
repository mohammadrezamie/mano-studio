# Microoperation examples

- `add_store_timed.rtl` and `add_store_untimed.rtl` both translate to `add_store.asm`.
- `non_equivalent_microoperations.rtl` is syntactically valid. The translator reports that its internal DR transfer and E-from-AC-sign operation have no standalone Basic Computer instruction; it does not invent an assembly output.

A symbolic `X` is used when the effective address is not present in the input. Replace it with a concrete hexadecimal address or define the symbol in the consuming assembly program.

A microprogram block represents one fetched Mano instruction. The ADD and STA examples therefore repeat the fetch/decode sequence and end the first block with `SC ← 0`; combining both execution patterns under one fetch cycle is ambiguous and is rejected.
