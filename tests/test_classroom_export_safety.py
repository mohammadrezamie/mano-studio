"""Bilingual regression tests for non-destructive RTL-to-Assembly export."""
import os
from pathlib import Path

import pytest
from PySide6.QtCore import QCoreApplication, QEvent, QSettings
from PySide6.QtWidgets import QApplication, QFileDialog, QMessageBox
from ui.workspace import Workspace


@pytest.fixture
def app():
    instance = QApplication.instance() or QApplication([])
    yield instance


def _window(tmp_path, language):
    settings = QSettings(str(tmp_path / f"{language}.ini"), QSettings.Format.IniFormat)
    settings.setValue("language", language)
    return Workspace(settings)


@pytest.mark.parametrize("language", ["en", "fa"])
def test_export_preserves_input_and_rejects_empty_output(language, tmp_path, monkeypatch, app):
    window = _window(tmp_path, language)
    source = tmp_path / "program.rtl"
    source.write_text("AC ← 0\nS ← 0\n", encoding="utf-8")
    original = source.read_bytes()
    destination = tmp_path / "program.asm"
    selected = {"path": source}
    warnings = []
    monkeypatch.setattr(QFileDialog, "getSaveFileName",
                        lambda *args: (str(selected["path"]), ""))
    monkeypatch.setattr(QMessageBox, "warning",
                        lambda *args: warnings.append(args))
    try:
        window.replace_document(source.read_text(encoding="utf-8"), path=source)
        window.run_translation()
        assert window.output.toPlainText() == "CLA\nHLT"

        # The exact input path must never be accepted as the output target.
        window.export_file()
        assert source.read_bytes() == original

        # A different path is a valid export destination.
        selected["path"] = destination
        window.export_file()
        assert destination.read_text(encoding="utf-8") == "CLA\nHLT\n"

        # Replacing a valid document with an empty/comment-only document must
        # clear the old output and must not overwrite an existing export.
        previous_output = destination.read_bytes()
        window.replace_document("# comment only")
        window.run_translation()
        assert window.output.toPlainText() == ""
        selected["path"] = destination
        window.export_file()
        assert destination.read_bytes() == previous_output
        assert len(warnings) >= 2
    finally:
        window.editor.document().setModified(False)
        window.close()
        window.deleteLater()
        QCoreApplication.sendPostedEvents(window, QEvent.Type.DeferredDelete)
        app.processEvents()


@pytest.mark.parametrize("language", ["en", "fa"])
def test_export_rejects_hard_link_alias_of_input(language, tmp_path, monkeypatch, app):
    source = tmp_path / "program.rtl"
    source.write_text("AC ← 0\nS ← 0\n", encoding="utf-8")
    alias = tmp_path / "alias.rtl"
    try:
        os.link(source, alias)
    except (OSError, NotImplementedError):
        pytest.skip("Filesystem does not support hard links in this environment")
    original = source.read_bytes()
    window = _window(tmp_path, language)
    warnings = []
    monkeypatch.setattr(QFileDialog, "getSaveFileName",
                        lambda *args: (str(alias), ""))
    monkeypatch.setattr(QMessageBox, "warning",
                        lambda *args: warnings.append(args))
    try:
        window.replace_document(source.read_text(encoding="utf-8"), path=source)
        window.run_translation()
        window.export_file()
        assert source.read_bytes() == original
        assert alias.read_bytes() == original
        assert len(warnings) == 1
    finally:
        window.editor.document().setModified(False)
        window.close()
        window.deleteLater()
        QCoreApplication.sendPostedEvents(window, QEvent.Type.DeferredDelete)
        app.processEvents()
