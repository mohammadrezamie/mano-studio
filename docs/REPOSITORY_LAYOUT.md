# Repository layout

The future shell and route ownership migration are specified in [FOUNDATION_RESET.md](FOUNDATION_RESET.md); the layout below describes existing source, not a completed migration.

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
