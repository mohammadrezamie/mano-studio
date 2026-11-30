"""Free Qt widget trees created by each test before another theme is applied."""
import sys

import pytest


def _top_level_widgets():
    # Pure domain tests can run without importing or installing Qt.
    widgets = sys.modules.get("PySide6.QtWidgets")
    if widgets is None:
        return []
    app = widgets.QApplication.instance()
    if not isinstance(app, widgets.QApplication):
        return []
    return app.topLevelWidgets()


@pytest.fixture(autouse=True)
def dispose_test_widget_trees():
    previous = set(_top_level_widgets())
    yield
    new_windows = [widget for widget in _top_level_widgets() if widget not in previous]
    if not new_windows:
        return
    from PySide6.QtCore import QCoreApplication, QEvent
    from shiboken6 import isValid

    for widget in new_windows:
        if isValid(widget):
            widget.deleteLater()
            QCoreApplication.sendPostedEvents(widget, QEvent.Type.DeferredDelete)
            assert not isValid(widget), "Test widget survived deferred deletion"
