"""Repository organization and academic entry point contract."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def test_root_python_entrypoints_only():
    assert {p.name for p in ROOT.glob("*.py")} == {"main.py", "rtl_translator.py"}

def test_domain_packages_exist():
    for name in ("arithmetic", "architecture", "memory", "logic", "translation", "catalog", "services"):
        assert (ROOT / "mano" / name / "__init__.py").is_file()
