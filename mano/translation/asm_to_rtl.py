"""Optional canonical reverse translation; never part of academic RTL core.

A deliberately restricted import: named instructions with literal hexadecimal
addresses, no labels, data or origin directives. Reconstruction cannot preserve
original RTL formatting or arbitrary microoperation sequences.
"""
import re
from dataclasses import dataclass
from mano.translation.instruction_catalog import TEMPLATES,build_rtl
from rtl_translator import translate

@dataclass(frozen=True)
class ReverseError:
    line: int
    message: str
    column: int = 1
    code: str = "UNSUPPORTED_ASM"

@dataclass(frozen=True)
class ReverseResult:
    rtl: str
    errors: tuple
    source_lines: tuple = ()

    @property
    def diagnostics(self):
        return self.errors

    @property
    def ok(self):
        return not self.errors

def reverse_translate(text):
    lines=[]
    source_lines=[]
    errors=[]
    for n,raw in enumerate(text.removeprefix("\ufeff").splitlines(),1):
        statement=re.split(r"[;#/]",raw,maxsplit=1)[0].strip()
        if not statement:
            continue
        try:
            tokens = statement.split()
            if any(not token.isascii() for token in tokens):
                raise ValueError("Assembly mnemonics and operands must use ASCII characters.")
            mnemonic, *args = (token.upper() for token in tokens)
            if mnemonic not in TEMPLATES:
                raise ValueError("Only named instructions are supported; labels and directives cannot be reconstructed.")
            memory="{a}" in TEMPLATES[mnemonic]
            if memory:
                indirect = False
                if len(args) == 1:
                    address = args[0]
                elif len(args) == 2 and args[0] == "I":
                    indirect, address = True, args[1]
                elif len(args) == 2 and args[1] == "I":
                    # Accept older Mano Studio listings as input.
                    indirect, address = True, args[0]
                else:
                    raise ValueError("Expected a hexadecimal address, optionally written as I address.")
                rtl=build_rtl(mnemonic,address,indirect)
                expected=mnemonic+(" I " if indirect else " ")+address.zfill(3)
            else:
                if args:
                    raise ValueError("This instruction takes no operands.")
                rtl=build_rtl(mnemonic)
                expected=mnemonic
            result=translate(rtl)
            if not result.ok or result.assembly!=expected:
                raise ValueError("Canonical RTL failed forward verification.")
            lines.append(rtl)
            source_lines.append(n)
        except ValueError as exc:
            errors.append(ReverseError(n,str(exc)))
    if not lines and not errors:
        errors.append(ReverseError(1,"No named instructions to import."))
    return ReverseResult("\n".join(lines)+"\n" if not errors else "",tuple(errors),tuple(source_lines) if not errors else ())
