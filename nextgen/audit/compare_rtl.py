"""Independent golden cases and per-engine discrepancy evidence. Never uses one engine as the oracle."""
import argparse
from collections import Counter
import importlib.util
import json
from pathlib import Path
import re
import subprocess
import sys
import time

from rtl_source_anchors import SourceAnchorAudit

ROOT = Path(__file__).resolve().parents[2]

def corpus():
    source = (ROOT / "examples/textbook_decoder_qualified.rtl").read_text(encoding="utf-8")
    blocks = re.split(r"(?m)(?=^T0:)", source.strip())
    blocks = [b.strip() for b in blocks if b.strip()]
    answers = (ROOT / "examples/textbook_decoder_qualified.asm").read_text().splitlines()
    assert len(blocks) == len(answers) == 32
    # Expected forms are separately maintained textbook fixture outputs.
    for i, (src, answer) in enumerate(zip(blocks, answers)):
        for v, variant in enumerate([src, src.replace("←", "<-"), src.lower(), "\ufeff"+src.replace("\n", "\r\n"), src.replace("←", ":=").replace(" ", "\t")]):
            yield f"timed-{i}-{v}", "timed", variant, answer
        execution = "\n".join(l for l in src.splitlines() if l.strip() and not l.startswith(("T0:", "T1:", "T2:")))
        yield f"fragment-{i}", "timed_fragment", execution, answer
    yield "full-32", "program", "\n\n".join(blocks), "\n".join(answers)
    for address in range(4096):
        h = f"{address:03X}"
        for indirect in [False, True]:
            m = f"M[M[{h}]]" if indirect else f"M[{h}]"
            j = f"M[{h}]" if indirect else h
            for op, src in [
                ("AND", f"AC ← AC & {m}"), ("ADD", f"AC ← AC + {m}"),
                ("LDA", f"AC ← {m}"), ("STA", f"{m} ← AC"),
                ("BUN", f"PC ← {j}"), ("BSA", f"{m} ← PC, PC ← {j} + 1"),
                ("ISZ", f"{m} ← {m} + 1, IF {m} = 0 THEN PC ← PC + 1"),
            ]:
                yield f"addr-{h}-{int(indirect)}-{op}", "address", src, f"{op} {'I ' if indirect else ''}{h}"
    for address in range(4096):
        h=f"{address:03X}"
        for indirect in [False,True]:
            m=f"M[M[{h}]]" if indirect else f"M[{h}]"
            for op,operator in [("ADD","+"),("AND","∧")]:
                yield f"commuted-{h}-{int(indirect)}-{op}","commutative",f"AC ← {m} {operator} AC",f"{op} {'I ' if indirect else ''}{h}"
    for i,(src,expected) in enumerate([
        ("AC ← 0","CLA"),("E ← 0","CLE"),("AC ← AC′","CMA"),("E ← E′","CME"),
        ("AC ← AC + 1","INC"),("S ← 0","HLT"),
        ("DR ← M[AR]\nAC ← DR","LDA X"),
        ("AC ← M(100)","LDA 100"),("AC ← M[0xABC]","LDA ABC"),
        ("AC ← M[100] + AC","ADD 100"),("AC ← M[100] ∧ AC","AND 100"),
        ("AC ← M[100] # comment","LDA 100"),
        ("AC ← 0\nE ← 0\nS ← 0","CLA\nCLE\nHLT"),
        ("AC ← 0\n"*4096,"CLA\n"*4095+"CLA"),
        ("AC ← 0; E ← 0","CLA\nCLE"),
    ]):
        yield f"alias-{i}", "alias_program", src, expected
    for i,src in enumerate([
        "A C ← 0","AC ← M[1000]","AC ← M[AR]","AC ← 1 +",
        "AC ← M[100]\nDR ← 8","AC ← 0\nBAD ← 1",
        "D2T4: DR ← M[AR]\nD1T5: AC ← DR, SC ← 0",
        "T4: DR ← M[AR]\nT5: AC ← AC + DR, SC ← 0",
        "T3: AC ← 0, AC ← 1, SC ← 0",
        "M[123] ← PC, PC ← 124 + 1",
        "M[123] ← M[123] + 1, IF M[124] = 0 THEN PC ← PC + 1",
        "T16: AC ← 0, SC ← 0", "AC(16) ← 0",
        "AC ← 0;; E ← 0", "AC ← 0; DR ← 8", "AC ← M[100] - AC",
        "D1T4: DR ← M[AR]\nD1T5: AC ← DR + AC, SC ← 0",
    ]):
        yield f"invalid-{i}", "invalid", src, None

def canonical(asm):
    rows = []
    for line in asm.splitlines():
        p = line.upper().split()
        if len(p) in (2,3) and p[0] in {"AND","ADD","LDA","STA","BUN","BSA","ISZ"}:
            indirect = len(p) == 3 and p.count("I") == 1
            if len(p) == 3 and not indirect:
                return None
            arg = next((v for v in p[1:] if v != "I"), "")
            if arg != "X":
                if not re.fullmatch(r"(?:0X)?[0-9A-F]{1,3}",arg):
                    return None
                arg = f"{int(arg,16):03X}"
            rows.append(p[0]+" "+("I " if indirect else "")+arg)
        else:
            rows.append(" ".join(p))
    return "\n".join(rows)

def load(path,name):
    spec=importlib.util.spec_from_file_location(name,path)
    module=importlib.util.module_from_spec(spec)
    sys.modules[name]=module
    spec.loader.exec_module(module)
    return module

def python_result(module,source):
    start=time.perf_counter_ns()
    result=module.translate(source)
    elapsed=time.perf_counter_ns()-start
    return ({"ok":True,"asm":result.assembly,"lines":[i.line for i in result.instructions]}
            if result.ok else {"ok":False,"diagnostics":[{"code":d.code,"line":d.line,"column":d.column} for d in result.diagnostics]}),elapsed

def rust_result(proc,source):
    start=time.perf_counter_ns()
    proc.stdin.write(source.encode().hex()+"\n");proc.stdin.flush()
    raw=proc.stdout.readline().rstrip("\r\n").split("\t")
    elapsed=time.perf_counter_ns()-start
    if raw[0]=="OK" and len(raw)==3:
        return {"ok":True,"asm":bytes.fromhex(raw[1]).decode(),"lines":[int(i) for i in raw[2].split(",") if i]},elapsed
    if raw[0]=="ERR" and len(raw)==4:
        return {"ok":False,"diagnostics":[{"code":raw[1],"line":int(raw[2]),"column":int(raw[3])}]},elapsed
    raise RuntimeError(f"Invalid Rust audit response: {raw!r}")

def classification(result,expected):
    if expected is None:
        return "false_accept" if result["ok"] else "correct"
    if not result["ok"]:
        return "false_reject"
    return "correct" if canonical(result["asm"])==expected else "wrong_output"

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--stable",type=Path,required=True)
    parser.add_argument("--beta",type=Path,required=True)
    parser.add_argument("--rust",type=Path,required=True)
    parser.add_argument("--output",type=Path,required=True)
    args=parser.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    stable=load(args.stable,"stable_baseline");beta=load(args.beta,"beta_baseline")
    counts={n:{} for n in ("stable","beta","rust")}
    anchors=SourceAnchorAudit()
    timing=Counter();regressions=0;gains=0;unsafe=0;total=0;gaps=[]
    with subprocess.Popen([str(args.rust.resolve())],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,encoding="utf-8") as proc:
        with (args.output/"cases.jsonl").open("w",encoding="utf-8") as out:
            for case,category,source,expected in corpus():
                total+=1
                results={};states={}
                for name,(result,elapsed) in [("stable",python_result(stable,source)),("beta",python_result(beta,source)),("rust",rust_result(proc,source))]:
                    state=classification(result,expected)
                    counts[name].setdefault(category,Counter())[state]+=1
                    timing[name]+=elapsed;results[name]=result;states[name]=state
                anchors.add(case, category, source, results["rust"])
                baseline_ok=states["stable"]=="correct" or states["beta"]=="correct"
                regressions+=int(baseline_ok and states["rust"]!="correct")
                gains+=int(not baseline_ok and states["rust"]=="correct")
                unsafe+=int(states["rust"] in {"false_accept","wrong_output"})
                if states["rust"]!="correct" and len(gaps)<40:
                    gaps.append({"id":case,"category":category,"expected":expected,"classification":states,"rust":results["rust"]})
                out.write(json.dumps({"id":case,"category":category,"source":source,"expected":expected,"classification":states,"results":results},ensure_ascii=False)+"\n")
        proc.stdin.close()
        if proc.wait()!=0:
            raise RuntimeError("Rust audit subprocess failed")
    source_anchors=anchors.summary()
    summary={"cases":total,"source_anchors":source_anchors,"counts":counts,"regressions":regressions,"gains":gains,"unsafe":unsafe,
             "elapsed_ns_including_rust_IPC":dict(timing),"rust_gap_examples":gaps,
             "gate_pass":source_anchors["passed"] and regressions==0 and unsafe==0 and all(c.get("false_reject",0)==0 for c in counts["rust"].values())}
    (args.output/"summary.json").write_text(json.dumps(summary,indent=2),encoding="utf-8")
    print(json.dumps(summary,indent=2))
    # Report even on failed parity, but never silently green-light migration.
    return 0 if summary["gate_pass"] else 1

if __name__=="__main__":
    raise SystemExit(main())
