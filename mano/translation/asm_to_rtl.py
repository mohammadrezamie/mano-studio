"""Optional canonical reverse translation; never part of academic RTL core.

A deliberately restricted import: named instructions with hexadecimal or
symbolic operands, no label definitions, data or origin directives. Reconstruction
cannot preserve original RTL formatting or arbitrary microoperation sequences.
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
    for n,raw in enumerate(text.splitlines(),1):
        statement=re.split(r"[;#/]",raw,maxsplit=1)[0].strip()
        if not statement:
            continue
        tokens=statement.upper().split()
        mnemonic,args=tokens[0],tokens[1:]
        try:
            if mnemonic not in TEMPLATES:
                raise ValueError("Only named instructions are supported; labels and directives cannot be reconstructed.")
            memory="{a}" in TEMPLATES[mnemonic]
            if memory:
                if len(args) not in (1,2) or (len(args)==2 and args[1]!="I"):
                    raise ValueError("Expected a hexadecimal address or symbolic label and optional I.")
                rtl=build_rtl(mnemonic,args[0],len(args)==2,allow_symbolic=True)
                expected=mnemonic+" "+(args[0].zfill(3) if re.fullmatch(r"[0-9A-F]{1,3}",args[0]) else args[0])+(" I" if len(args)==2 else "")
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


def main() -> int:
    """Command line: python -m mano.translation.asm_to_rtl input.asm -o output.rtl."""
    import argparse
    import sys
    from pathlib import Path

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("-o", "--output", type=Path, required=True)
    args = parser.parse_args()
    try:
        if args.input.resolve() == args.output.resolve():
            raise ValueError("Input and output must be different files")
        result = reverse_translate(args.input.read_text(encoding="utf-8-sig"))
        if not result.ok:
            for error in result.errors:
                print(f"{error.line}:{error.column}: {error.code}: {error.message}", file=sys.stderr)
            return 1
        args.output.write_text(result.rtl, encoding="utf-8")
    except (OSError, ValueError) as error:
        print(error, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
