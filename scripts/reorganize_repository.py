"""One-time domain package migration; run at repository root."""
import ast
import re
import subprocess
from pathlib import Path

GROUPS = {
    "arithmetic": "arithmetic_algorithms data_codes decimal_arithmetic floating_arithmetic word_arithmetic",
    "architecture": "assembler bus_model control_trace cpu_organization dma_model execution_history expression_machine floating_pipeline io_organization mano_isa microassembler microprogram microprogram_history multiprocessor pipeline serial_io simulator synchronization vector_pipeline",
    "memory": "associative_memory cache_model memory_interleaving memory_model memory_organization virtual_memory",
    "logic": "boolean_minimizer boolean_synthesis circuit_document logic_engine logic_exercise schematic_routing sequential_logic state_analysis state_encoding state_reduction state_synthesis waveform_analysis wire_notation",
    "translation": "asm_to_rtl instruction_catalog",
    "catalog": "example_catalog learning_catalog",
    "services": "update_service",
}
TOOLS = "capture_workspace capture_karnaugh render_preflight visual_review".split()
MODULES = {n: f"mano.{g}.{n}" for g, names in GROUPS.items() for n in names.split()}
MODULES.update({n: f"scripts.{n}" for n in TOOLS})
ROOT = Path.cwd()
PATTERN = "|".join(sorted(MODULES, key=len, reverse=True))

def read(path):
    return path.read_text(encoding="utf-8")

def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(value, encoding="utf-8", newline="\n")

def rewrite_python(source, path):
    raw = source.encode("utf-8")
    starts = [0]
    for line in raw.splitlines(keepends=True):
        starts.append(starts[-1] + len(line))
    edits = []
    for node in ast.walk(ast.parse(source, filename=str(path))):
        if not isinstance(node, (ast.Import, ast.ImportFrom)):
            continue
        start = starts[node.lineno - 1] + node.col_offset
        end = starts[node.end_lineno - 1] + node.end_col_offset
        if isinstance(node, ast.ImportFrom) and node.level == 0 and node.module in MODULES:
            old = raw[start:end].decode("utf-8")
            new = re.sub(r"^from\s+" + re.escape(node.module) + r"\b", "from " + MODULES[node.module], old, count=1)
            edits.append((start, end, new.encode("utf-8")))
        elif isinstance(node, ast.Import) and any(a.name in MODULES for a in node.names):
            parts = []
            for alias in node.names:
                suffix = f" as {alias.asname}" if alias.asname else ""
                if alias.name in MODULES:
                    package = MODULES[alias.name].rsplit(".", 1)[0]
                    parts.append(f"from {package} import {alias.name}{suffix}")
                else:
                    parts.append(f"import {alias.name}{suffix}")
            edits.append((start, end, "; ".join(parts).encode("utf-8")))
    for start, end, new in sorted(edits, reverse=True):
        raw = raw[:start] + new + raw[end:]
    result = raw.decode("utf-8")
    result = re.sub(r"(['\"])(" + PATTERN + r")\.(?!py\b)(?=[A-Za-z_])", lambda m: m[1] + MODULES[m[2]] + ".", result)
    result = re.sub(r"((?:import_module|__import__)\(\s*['\"])(" + PATTERN + r")(?=['\"])", lambda m: m[1] + MODULES[m[2]], result)
    result = re.sub(r"\bfrom (" + PATTERN + r") import\b", lambda m: "from " + MODULES[m[1]] + " import", result)
    if path.parts[0] == "tests":
        result = re.sub(r"(?<![\w./-])(" + PATTERN + r")\.py\b", lambda m: MODULES[m[1]].replace(".", "/") + ".py", result)
    ast.parse(result, filename=str(path))
    return result

def main():
    tracked = subprocess.check_output(["git", "ls-files", "-z"]).decode().split("\0")
    root_modules = {Path(p).stem for p in tracked if p.endswith(".py") and "/" not in p}
    expected = set(MODULES) | {"main", "rtl_translator"}
    if root_modules != expected:
        raise ValueError(f"Unexpected baseline root modules: {root_modules ^ expected}")
    changed = 0
    for name in tracked:
        if not name or not name.endswith(".py") or name.startswith(("dev-resources/", ".agents/")):
            continue
        path = Path(name)
        if path in (Path("scripts/reorganize_repository.py"), Path("rtl_translator.py")):
            continue
        original = read(path)
        target = path
        if len(path.parts) == 1 and path.stem in MODULES:
            target = Path(MODULES[path.stem].replace(".", "/") + ".py")
            if target.exists():
                raise ValueError(f"Destination already exists: {target}")
            if "__file__" in original:
                raise ValueError(f"Review location-sensitive module: {path}")
        new = rewrite_python(original, path)
        if target != path:
            write(target, new)
            path.unlink()
            changed += 1
        elif new != original:
            write(path, new)
            changed += 1

    for g in ["", *GROUPS]:
        write(Path("mano") / g / "__init__.py", f'"""Mano Studio {g or "runtime"} package."""\n')
    if not Path("scripts/__init__.py").exists():
        write(Path("scripts/__init__.py"), '"""Developer and release tooling."""\n')
    active = [Path(".github/workflows/tests.yml"), Path(".github/workflows/windows-installer.yml"),
              Path("installer/build.ps1"), Path("README.md"), Path("docs/PROJECT.md")]
    for path in active:
        if not path.exists():
            continue
        data = read(path)
        data = re.sub(r"\bfrom (" + PATTERN + r") import\b", lambda m: "from " + MODULES[m[1]] + " import", data)
        data = re.sub(r"\bpython(?:3)? (?:-m )?(" + "|".join(TOOLS) + r")(?:\.py)?(?=\s|$|['\"])", lambda m: "python -m scripts." + m[1], data)
        if path.suffix == ".md":
            data = re.sub(r"(?<![\w./-])(" + PATTERN + r")\.py\b", lambda m: MODULES[m[1]].replace(".", "/") + ".py", data)
        write(path, data)

    write(Path("docs/REPOSITORY_LAYOUT.md"), """# Repository layout

The root keeps only the desktop entry point and the instructor's standalone
standard-library RTL converter, plus project metadata and configuration.

| Path | Responsibility |
|---|---|
| mano/arithmetic/ | Numerical codes and arithmetic algorithms |
| mano/architecture/ | CPU, assembler, microprogramming, pipelines and I/O |
| mano/memory/ | Cache and memory organization |
| mano/logic/ | Boolean and sequential logic, circuits and state synthesis |
| mano/translation/ | Reverse conversion and instruction catalog |
| mano/catalog/ | Examples and learning routes |
| mano/services/ | Update service |
| ui/ | Qt presentation, views and workspaces |
| scripts/ | Developer tooling, visual capture and release automation |
| installer/ | Windows packaging |
| tests/ | Automated regression |
| docs/ | Documentation, screenshots and guides |
| examples/ | Classroom input examples |
| dev-resources/ | Development references; not runtime |
| .github/ | CI and release workflows |

From the root, run python main.py, python -m pytest -q,
python -m scripts.render_preflight, and python -m scripts.capture_workspace.
The instructor file rtl_translator.py stays byte-identical, standalone and at
the root. Keep model packages independent of Qt UI. Do not add loose root
modules. Existing frozen candidate revisions and release assets are unchanged;
this migration applies to ongoing development, not a new release build.
""")
    readme = Path("README.md")
    write(readme, read(readme) + "\n\n## Repository layout\n\nSee the [repository layout guide](docs/REPOSITORY_LAYOUT.md). Application engines are under mano/, presentation under ui/, and developer tools under scripts/. The [standalone academic converter](rtl_translator.py) remains at the root.\n")
    agents = Path("AGENTS.md")
    write(agents, "## Current repository organization\n\nRead [docs/REPOSITORY_LAYOUT.md](docs/REPOSITORY_LAYOUT.md). New runtime modules belong in the relevant mano/ package, development tools in scripts/; preserve main.py and the standalone rtl_translator.py at the root. Keep CI and imports aligned with the layout. Do not alter frozen release candidate branches for a layout-only change.\n\n" + read(agents))
    write(Path("tests/test_repository_layout.py"), '''"""Repository organization and academic entry point contract."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def test_root_python_entrypoints_only():
    assert {p.name for p in ROOT.glob("*.py")} == {"main.py", "rtl_translator.py"}

def test_domain_packages_exist():
    for name in ("arithmetic", "architecture", "memory", "logic", "translation", "catalog", "services"):
        assert (ROOT / "mano" / name / "__init__.py").is_file()
''')
    assert {p.stem for p in ROOT.glob("*.py")} == {"main", "rtl_translator"}
    print(f"Moved {len(MODULES)} modules and updated {changed} Python files.")

if __name__ == "__main__":
    main()
