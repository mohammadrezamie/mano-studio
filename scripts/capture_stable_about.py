"""Capture the real About/credits dialog in both locales from the exact app source."""
import hashlib
import html
import json
import os
from pathlib import Path
import subprocess
import sys

sys.path.insert(0, str(Path.cwd()))
os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

from PySide6.QtCore import QSettings
from PySide6.QtWidgets import QApplication
from ui.credits import ACADEMIC_ACKNOWLEDGMENT
from update_service import VERSION
from ui.workspace import Workspace


def main(output):
    output = Path(output)
    output.mkdir(parents=True, exist_ok=True)
    fa_credit = ACADEMIC_ACKNOWLEDGMENT[1]
    if "سیاوش اسحقی" not in fa_credit or "سیاوش اسحقیه" in fa_credit:
        raise ValueError("Persian instructor credit is not the owner-confirmed spelling")
    app = QApplication.instance() or QApplication([])
    app.setStyle("Fusion")
    records = []
    for language in ("en", "fa"):
        settings = QSettings(str(output / f"about-{language}.ini"), QSettings.Format.IniFormat)
        settings.setValue("language", language)
        settings.setValue("theme", "dark")
        settings.setValue("glass_enabled", True)
        settings.setValue("reduced_motion", True)
        window = Workspace(settings)
        dialog = None
        try:
            window.resize(1360, 900)
            window.show()
            app.processEvents()
            dialog = window.about_dialog()
            dialog.show()
            app.processEvents()
            pixmap = dialog.grab()
            if pixmap.isNull():
                raise RuntimeError("About dialog capture returned a null pixmap")
            name = f"{language}-about-credits.png"
            if not pixmap.save(str(output / name)):
                raise RuntimeError("Unable to save " + name)
            data = (output / name).read_bytes()
            records.append({
                "language": language,
                "image": name,
                "width": pixmap.width(),
                "height": pixmap.height(),
                "sha256": hashlib.sha256(data).hexdigest(),
                "persian_instructor_credit_verified": True,
            })
        finally:
            if dialog is not None:
                dialog.close()
                dialog.deleteLater()
            window.editor.document().setModified(False)
            window.close()
            window.deleteLater()
            app.processEvents()
    if {x["language"] for x in records} != {"en", "fa"}:
        raise ValueError("Both About locales are required")
    source = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    manifest = {
        "source_sha": source,
        "version": VERSION,
        "evidence": "actual Qt offscreen capture; native visual acceptance remains separate",
        "instructor_credit": "سیاوش اسحقی",
        "captures": records,
    }
    (output / "about-manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    page = [
        "<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><title>Mano Studio About review</title>",
        "<style>body{font:16px system-ui;background:#101722;color:#e7eff8;margin:24px}main{max-width:1200px;margin:auto}section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}img{width:100%;height:auto;border:1px solid #53617b;border-radius:8px}figure{margin:0}figcaption{padding:8px}</style><main>",
        "<h1>Actual About and credits captures</h1><p>Offscreen CI evidence only; not native Windows acceptance.</p><section>",
    ]
    for record in records:
        name = html.escape(record["image"], quote=True)
        page.append(f"<figure><a href=\"{name}\"><img src=\"{name}\" alt=\"{record['language']} About dialog\"></a><figcaption>{record['language']} · {record['width']} × {record['height']}</figcaption></figure>")
    page.append("</section></main></html>")
    (output / "about-gallery.html").write_text("\n".join(page), encoding="utf-8")
    print("Verified bilingual About/credits captures:", json.dumps(records), flush=True)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("usage: capture_stable_about.py OUTPUT_DIRECTORY")
    main(sys.argv[1])
