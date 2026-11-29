"""Shared studio typography, surfaces and native Qt palette."""
PALETTES = {
    "dark": ("#141514", "#1d1f1c", "#2a2d27", "#f4f3e8", "#b8bbae", "#ffc477", "#41463e"),
    "light": ("#eae9e0", "#fbfaf3", "#e2e2d7", "#22271f", "#4e594e", "#874018", "#bcbfb0"),
    "night": ("#1d1714", "#27201b", "#362a23", "#f6e7d6", "#cbbaa8", "#f7b458", "#594338"),
}
SYNTAX = {
    "dark": ("#9ad8b9", "#ffc477", "#aeb3a7"),
    "light": ("#1b654b", "#874018", "#536252"),
    "night": ("#add4aa", "#f7b458", "#bdab98"),
}
SPACING = (4, 8, 12, 16, 24, 32)
RADIUS = {"small":3,"control":5,"panel":8,"shell":11}
TYPE = {"caption":12,"body":13,"section":15,"title":21,"hero":28}

STATUS = {
    "dark": ("#9ed9b8", "#ffb5ab"),
    "light": ("#176942", "#a62f36"),
    "night": ("#c3d5a0", "#ffb3a5"),
}


def apply_theme(app, theme, glass_enabled=True):
    from PySide6.QtGui import QColor, QPalette
    theme = theme if theme in PALETTES else "dark"
    bg,panel,raised,fg,muted,accent,border = PALETTES[theme]
    palette = QPalette()
    roles = QPalette.ColorRole
    for role, value in [(roles.Window,bg),(roles.WindowText,fg),(roles.Base,panel),
                        (roles.AlternateBase,raised),(roles.Text,fg),(roles.Button,raised),
                        (roles.ButtonText,fg),(roles.Highlight,accent),
                        (roles.HighlightedText,"#ffffff" if theme=="light" else bg),
                        (roles.PlaceholderText,muted),(roles.Mid,muted),
                        (roles.ToolTipBase,panel),(roles.ToolTipText,fg)]:
        palette.setColor(role,QColor(value))
    for role in (roles.Text,roles.WindowText,roles.ButtonText):
        palette.setColor(QPalette.ColorGroup.Disabled,role,QColor(muted))
    app.setPalette(palette)
    app.setStyleSheet(stylesheet(theme,glass_enabled))


def stylesheet(theme, glass_enabled=True):
    theme = theme if theme in PALETTES else "dark"
    bg,panel,raised,fg,muted,accent,border = PALETTES[theme]
    good,bad = STATUS[theme]
    light = theme == "light"
    on_accent = "#ffffff" if light else bg
    glass = panel
    gradient = (
        f"qlineargradient(x1:0,y1:0,x2:1,y2:1,stop:0 {raised},stop:1 {panel})"
        if glass_enabled else panel
    )
    action = accent
    return f"""
    QWidget {{ color: {fg}; }}
    QMainWindow, QDialog, QMenu, QComboBox QAbstractItemView {{ background: {bg}; }}
    QWidget#glassRoot {{ background: transparent; }}
    QFrame#glassBar {{ background: {gradient}; border: 1px solid {border}; border-radius: {RADIUS["shell"]}px; }}
    QFrame#editorPanel {{ background: {panel}; border: 1px solid {border}; border-radius: {RADIUS["panel"]}px; }}
    QFrame#studioHeader {{ border-bottom: 1px solid {border}; }}
    QFrame#studioHero {{ background: {gradient}; border: 1px solid {border}; border-radius: 8px; }}
    QLabel#studioTitle {{ font-size: 35px; font-weight: 700; }}
    QLabel#studioContext {{ color: {accent}; font-size: 13px; font-weight: 600; }}
    QFrame#translationPath {{ background: {bg}; border: 1px solid {border}; border-radius: 6px; }}
    QLabel#pathStage {{ font-size: 21px; font-weight: 700; color: {accent}; }}
    QLabel#pathArrow {{ font-size: 24px; color: {muted}; }}
    QFrame#editorPanel[workspacePane="true"] {{ background: {panel}; }}
    QFrame#studioToolbar QPushButton[studioQuiet="true"] {{ background: transparent; border-color: transparent; }}
    QFrame#studioToolbar QPushButton[studioQuiet="true"]:hover,
    QFrame#studioToolbar QPushButton[studioQuiet="true"]:focus {{ background: {panel}; border-color: {accent}; }}
    QTabWidget#studioTools::pane {{ border: 0; background: transparent; }}
    QTabWidget#studioTools QTabBar::tab {{ margin-top: 0; padding: 5px 11px; }}
    QLabel {{ background: transparent; }}
    QLabel#workspaceHeading {{ font-size: {TYPE["section"]}px; font-weight: 600; color: {fg}; padding: 3px 2px; }}
    QLabel#versionChip {{ background: {raised}; color: {accent}; border: 1px solid {border}; border-radius: 7px; padding: 2px 7px; font-size: {TYPE["caption"]}px; font-weight: 600; }}
    QPushButton#academicAction {{ color: {accent}; border-color: {accent}; font-weight: 600; }}
    QPushButton#academicAction:hover {{ background: {raised}; border-color: {fg}; }}
    QLabel#brand {{ font-size: {TYPE["title"]}px; font-weight: 600; color: {fg}; }}
    QLabel#hero {{ font-size: {TYPE["hero"]}px; font-weight: 600; color: {fg}; }}
    QLabel#metric {{ font-size: 24px; font-weight: 600; color: {fg}; }}
    QLabel#eyebrow {{ font-size: {TYPE["caption"]}px; font-weight: 600; color: {muted}; }}
    QLabel#learningTask {{ font-size: {TYPE["section"]}px; color: {fg}; }}
    QLabel#subtitle, QLabel#muted {{ color: {muted}; }}
    QLabel#section {{ font-weight: bold; color: {fg}; padding: 3px 2px; }}
    QLabel#aboutSectionTitle {{ font-size: 16px; font-weight: 700; color: {fg}; padding: 3px 2px; }}
    QLabel#aboutBody {{ font-size: 15px; color: {fg}; padding: 2px 0; }}
    QLabel[state="success"] {{ color: {good}; }}
    QLabel[state="error"] {{ color: {bad}; }}
    QLabel[state="neutral"] {{ color: {muted}; }}
    QPlainTextEdit, QLineEdit, QTableWidget, QListWidget, QSpinBox {{
        background: {panel}; border: 1px solid {border}; border-radius: {RADIUS["control"]}px;
        selection-background-color: {accent}; selection-color: {on_accent}; padding: 5px;
    }}
    QPlainTextEdit#workspaceCode {{ background: {bg}; border: 1px solid {border}; border-radius: 5px; padding: 5px; }}
    QPlainTextEdit#workspaceCode:focus {{ border-color: {accent}; }}
    QComboBox, QPushButton {{
        background: {panel}; border: 1px solid {border};
        border-radius: 5px; padding: 6px 10px; min-height: 18px;
    }}
    QComboBox {{ padding-right: 18px; }}
    QPushButton:hover, QComboBox:hover {{ background: {raised}; border-color: {accent}; }}
    QPushButton:pressed, QPushButton:checked {{ background: {raised}; border-color: {accent}; }}
    QPushButton:focus, QComboBox:focus, QLineEdit:focus, QSpinBox:focus {{ border-color: {accent}; }}
    QPushButton:disabled {{ color: {muted}; background: {panel}; border-color: {border}; }}
    QPushButton#primary {{ background: {action}; color: {on_accent}; font-weight: bold; border: 1px solid {accent}; }}
    QPushButton#primary:hover {{ border-color: {fg}; }}
    QPushButton#primary:disabled {{ background: {raised}; color: {muted}; border-color: {border}; }}
    QPushButton#learnAction {{ color: {accent}; border-color: {accent}; font-weight: 600; }}
    QFrame#navigationRail {{ background: {gradient}; border: 1px solid {border}; border-radius: {RADIUS["shell"]}px; }}
    QListWidget#navigationList {{ background: transparent; border: 1px solid transparent; padding: 2px; outline: none; }}
    QListWidget#navigationList::item {{ padding: 10px 7px; border: 1px solid transparent; border-radius: {RADIUS["control"]}px; }}
    QListWidget#navigationList::item:hover {{ background: {raised}; }}
    QListWidget#navigationList::item:selected {{ background: {raised}; border-color: {accent}; color: {fg}; }}
    QListWidget#navigationList:focus {{ border-color: {accent}; }}
    QPushButton#railToggle {{ padding: 2px; background: transparent; }}
    QPushButton#railToggle:hover {{ background: {raised}; }}
    QListWidget#learningList {{ padding: 5px; outline: none; }}
    QListWidget#learningList::item {{ padding: 9px 10px; margin: 2px 1px; border-radius: {RADIUS["control"]}px; border: 1px solid transparent; }}
    QListWidget#learningList::item:hover {{ background: {raised}; }}
    QListWidget#learningList::item:selected {{ background: {raised}; border-color: {accent}; color: {fg}; }}
    QListWidget#learningList:focus {{ border-color: {accent}; }}
    QProgressBar {{ border: 0; background: {raised}; border-radius: 4px; min-height: 8px; max-height: 8px; }}
    QProgressBar::chunk {{ background: {action}; border-radius: 4px; }}
    QTabBar::tab {{ background: transparent; padding: 8px 13px; border: 1px solid transparent; border-radius: 8px; margin: 2px; }}
    QTabBar::tab:selected {{ background: {raised}; border-color: {border}; color: {accent}; }}
    QTabBar::tab:hover {{ background: {raised}; }}
    QTabBar::tab:focus {{ border-color: {accent}; }}
    QTabWidget::pane {{ background: {glass}; border: 1px solid {border}; border-radius: 12px; }}
    QHeaderView::section {{ background: {raised}; color: {fg}; padding: 6px; border: none; }}
    QTableWidget::item {{ padding: 3px; }}
    QTableWidget {{ gridline-color: {border}; alternate-background-color: {raised}; }}
    QMenu {{ border: 1px solid {border}; padding: 5px; }}
    QMenu::item {{ padding: 7px 18px; border-radius: 5px; }}
    QMenu::item:selected {{ background: {raised}; color: {fg}; }}
    QSplitter::handle {{ background: transparent; }}
    QSplitter::handle:hover {{ background: {border}; }}
    QToolTip {{ background: {panel}; color: {fg}; border: 1px solid {border}; }}
    QStatusBar {{ color: {muted}; background: transparent; }}
    """
