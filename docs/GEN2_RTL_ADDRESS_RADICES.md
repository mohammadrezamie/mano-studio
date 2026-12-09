# Gen 2 explicit RTL address radices

The Mano Basic Computer uses 12-bit word addresses (0 through 4095).
Existing bare operands remain hexadecimal, including 100, 0B10 and 0D10.
The historical 0x prefix is unchanged. Do not silently reinterpret these
tokens as decimal/binary: doing so would change existing programs.

New explicit address literals in instruction-level RTL:

| Input | Output |
| --- | --- |
| AC ← M[100] | LDA 100 |
| AC ← M[DEC(100)] | LDA 064 |
| AC ← M[BIN(1100100)] | LDA 064 |
| AC ← M[OCT(144)] | LDA 064 |
| AC ← M[HEX(64)] | LDA 064 |
| AC ← M[M[DEC(100)]] | LDA I 064 |
| M[DEC(100)] ← PC, PC ← HEX(64) + 1 | BSA 064 |

Wrappers are case-insensitive, accept surrounding whitespace and contain one
unsigned integer literal, not an arithmetic expression. They bypass explicit
symbol lookup and are checked against the same 12-bit bound. Repeated operands
must resolve to the same numerical address, regardless of notation. The
canonical assembly result remains three-digit uppercase hexadecimal.

The same address parser serves guided constant stores and explicitly reserved
scratch memory. Guided constant arithmetic retains its documented decimal
default and 0x/0b/0o prefixes, and guided sequences still report side effects.
No change to the meaning of timed register traces, assembly syntax or arbitrary
RTL expressions. No new dependency.

The new Rust test matrix enumerates 229,376 valid case instances (all 4096
addresses, four explicit radices and 14 direct/indirect memory forms) and
2,048 out-of-range case instances; both public shorthand and auto APIs are
checked independently. Additional legacy, symbol, mixed-radix and guided
regressions are included. Exact-head test execution is required before merge.

Bare instruction addresses still use ASCII digits. If Persian or Arabic-Indic
digits appear where strict RTL does not support them, the editor points to
the original digit and explains explicit radices such as `HEX(۱۰۰)`. This
diagnostic does not change which forms are accepted: explicit radix literals,
existing localized timing and supported bit-selector syntax, and guided
integer expressions keep their existing behavior.
