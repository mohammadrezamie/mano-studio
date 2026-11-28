"""Release disposable Qt capture windows without opening save dialogs."""
from PySide6.QtCore import QCoreApplication, QEvent
from shiboken6 import isValid


def dispose_capture_widget(widget):
    if isValid(widget):
        widget.hide()
        widget.deleteLater()
        QCoreApplication.sendPostedEvents(widget, QEvent.Type.DeferredDelete)
    if isValid(widget):
        raise RuntimeError("Capture widget survived deferred deletion")
