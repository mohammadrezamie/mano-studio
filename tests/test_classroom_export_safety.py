"""Classroom export guard regressions against the real workspace."""
import os

import pytest

from PySide6.QtCore import QCoreApplication, QEvent, QSettings
from PySide6.QtWidgets import QApplication, QMessageBox
from ui.workspace import Workspace


@pytest.mark.parametrize("language", ["en", "fa"])
def test_classroom_export_preserves_input_and_rejects_empty_output(language, tmp_path, monkeypatch):
    app = QApplication.instance() or QApplication([])
    settings = QSettings(str(tmp_path / "settings.ini"), QSettings.Format.IniFormat)
    settings.setValue("language", language)
    window = Workspace(settings)
    warnings = []
    monkeypatch.setattr(QMessageBox, "warning", lambda *args: warnings.append(args))
    source = tmp_path / "source.rtl"
    source.write_text("AC ← 0\nS ← 0\n", encoding="utf-8")
    original = source.read_bytes()
    output = tmp_path / "result.asm"
    alias = tmp_path / "alias.asm"
    try:
        window.replace_document(source.read_text(encoding="utf-8"), path=source)
        window.run_translation()
        assert window.output.toPlainText() == "CLA\nHLT"
        assert not window.export_file(source)
        assert source.read_bytes() == original
        try:
            os.link(source, alias)
        except OSError:
            # The ordinary same-path guard is still checked on unsupported filesystems.
            pass
        else:
            assert not window.export_file(alias)
            assert source.read_bytes() == original
        assert window.export_file(output)
        assert output.read_text(encoding="utf-8") == "CLA\nHLT\n"
        window.replace_document("# comment only")
        window.run_translation()
        assert not window.export_button.isEnabled()
        assert not window.export_file(output)
        assert output.read_text(encoding="utf-8") == "CLA\nHLT\n"
        assert len(warnings) >= 2
    finally:
        window.editor.document().setModified(False)
        window.close()
        window.deleteLater()
        QCoreApplication.sendPostedEvents(window, QEvent.Type.DeferredDelete)
        app.processEvents()
