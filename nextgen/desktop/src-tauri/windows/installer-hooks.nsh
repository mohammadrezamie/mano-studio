!macro NSIS_HOOK_PREFINISHPAGE
  !ifdef MUI_FINISHPAGE_TITLE
    !undef MUI_FINISHPAGE_TITLE
  !endif
  !define MUI_FINISHPAGE_TITLE "Mano Studio is ready"
  !ifdef MUI_FINISHPAGE_TEXT
    !undef MUI_FINISHPAGE_TEXT
  !endif
  !define MUI_FINISHPAGE_TEXT "Your computer architecture lab is installed.$\r$\n$\r$\nExplore logic circuits, RTL, Assembly and the Mano Basic Computer. Choose your language when Mano Studio starts."
  !ifdef MUI_FINISHPAGE_RUN_TEXT
    !undef MUI_FINISHPAGE_RUN_TEXT
  !endif
  !define MUI_FINISHPAGE_RUN_TEXT "Launch Mano Studio"
  !ifdef MUI_FINISHPAGE_SHOWREADME_TEXT
    !undef MUI_FINISHPAGE_SHOWREADME_TEXT
  !endif
  !define MUI_FINISHPAGE_SHOWREADME_TEXT "Create a desktop shortcut"
!macroend
