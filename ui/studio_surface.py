"""The workspace's live translation path and reusable stage treatment."""
from PySide6.QtCore import Qt
from PySide6.QtWidgets import QFrame, QHBoxLayout, QLabel, QVBoxLayout


class TranslationPath(QFrame):
    """Show which language enters the translator and where its output goes."""

    def __init__(self):
        super().__init__()
        self.setObjectName("translationPath")
        self.setLayoutDirection(Qt.LayoutDirection.LeftToRight)
        row = QHBoxLayout(self)
        row.setContentsMargins(12, 10, 12, 10)
        row.setSpacing(12)
        self.source = self.stage(row)
        arrow = QLabel("→")
        arrow.setObjectName("pathArrow")
        row.addWidget(arrow)
        self.target = self.stage(row)

    @staticmethod
    def stage(row):
        stage = QVBoxLayout()
        stage.setSpacing(1)
        name = QLabel()
        name.setObjectName("pathStage")
        state = QLabel()
        state.setObjectName("muted")
        for label in (name, state):
            label.setAlignment(Qt.AlignmentFlag.AlignCenter)
            stage.addWidget(label)
        row.addLayout(stage, 1)
        return name, state

    def set_direction(self, reverse, input_label, output_label):
        self.source[0].setText("ASM" if reverse else "RTL")
        self.target[0].setText("RTL" if reverse else "ASM")
        self.source[1].setText(input_label)
        self.target[1].setText(output_label)
        self.setAccessibleName(f"{input_label} → {output_label}")
