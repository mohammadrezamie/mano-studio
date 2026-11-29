"""Offline startup card drawn with the desktop application's visual system."""
from PySide6.QtCore import QRect, Qt
from PySide6.QtGui import QColor, QFont, QPainter, QPixmap

from ui.brand import render_mark
from ui.credits import COPYRIGHT, THANKS
from ui.glass import paint_backdrop
from ui.theme import PALETTES


def splash_pixmap(theme, glass, version, fa=False):
    bg, panel, _, fg, muted, accent, border = PALETTES[theme]
    pixmap = QPixmap(680, 360)
    pixmap.fill(QColor(bg))
    painter = QPainter(pixmap)
    try:
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        paint_backdrop(painter, pixmap.rect(), theme, glass)
        painter.setPen(QColor(border))
        painter.setBrush(QColor(panel))
        painter.drawRoundedRect(QRect(20, 20, 640, 299), 12, 12)
        render_mark(painter, QRect(538, 47, 85, 85), theme, glass)

        painter.setPen(QColor(accent))
        painter.setFont(QFont("Segoe UI", 11, QFont.Weight.DemiBold))
        painter.drawText(48, 67, "RTL  →  ASM     /     v" + version)
        painter.setPen(QColor(fg))
        painter.setFont(QFont("Segoe UI", 36, QFont.Weight.Bold))
        painter.drawText(44, 128, "Mano Studio")
        painter.setPen(QColor(border))
        painter.drawLine(48, 154, 628, 154)

        direction = Qt.AlignmentFlag.AlignRight if fa else Qt.AlignmentFlag.AlignLeft
        align = int(direction | Qt.AlignmentFlag.AlignVCenter)
        painter.setPen(QColor(fg))
        painter.setFont(QFont("Segoe UI", 14, QFont.Weight.DemiBold))
        painter.drawText(QRect(48, 174, 580, 32), align,
                         "کامپیوتر پایهٔ موریس مانو" if fa else "Morris Mano Basic Computer")
        painter.setPen(QColor(muted))
        painter.setFont(QFont("Segoe UI", 11))
        painter.drawText(QRect(48, 212, 580, 52),
                         align | int(Qt.TextFlag.TextWordWrap), THANKS[fa])
        painter.setFont(QFont("Segoe UI", 9))
        painter.drawText(48, 292, COPYRIGHT)
    finally:
        painter.end()
    return pixmap
