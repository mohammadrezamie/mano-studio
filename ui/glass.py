"""Paint a portable layered glass backdrop using Qt."""
from PySide6.QtCore import QVariantAnimation, QEasingCurve
from PySide6.QtGui import QColor, QPainter
from PySide6.QtWidgets import QWidget
from ui.theme import PALETTES
from ui.motion import motion_allowed

def paint_backdrop(painter, rect, theme, enabled=True, pulse=0.0):
    theme = theme if theme in PALETTES else "dark"
    bg, _, _, _, _, accent, border = PALETTES[theme]
    painter.fillRect(rect, QColor(bg))
    if not enabled:
        return
    dot = QColor(border)
    dot.setAlpha(90)
    painter.setPen(dot)
    for y in range(rect.top() + 12, rect.bottom(), 24):
        for x in range(rect.left() + 12, rect.right(), 24):
            painter.drawPoint(x, y)
    if pulse:
        line = QColor(accent)
        line.setAlpha(round(110 * pulse))
        painter.setPen(line)
        painter.drawLine(rect.topLeft(), rect.topRight())


class GlassRoot(QWidget):
    def __init__(self, theme, enabled=True):
        super().__init__()
        self.theme = theme
        self.enabled = enabled
        self.setObjectName("glassRoot")
        self.setProperty("manoMotionSurface", True)
        self.pulse = 0.0
        self.animation = QVariantAnimation(self)
        self.animation.setDuration(420)
        self.animation.setStartValue(0.0)
        self.animation.setKeyValueAt(0.35, 1.0)
        self.animation.setEndValue(0.0)
        self.animation.setEasingCurve(QEasingCurve.Type.InOutSine)
        self.animation.valueChanged.connect(self._frame)
        self.animation.finished.connect(self.snap)

    def _frame(self, value):
        self.pulse = float(value)
        self.update()

    def snap(self):
        self.animation.stop()
        self.pulse = 0.0
        self.update()

    def feedback(self):
        self.snap()
        if self.enabled and self.isVisible() and motion_allowed():
            self.animation.start()

    def hideEvent(self, event):
        self.snap()
        super().hideEvent(event)

    def paintEvent(self, event):
        painter = QPainter(self)
        paint_backdrop(painter, self.rect(), self.theme, self.enabled, self.pulse)
        painter.end()
