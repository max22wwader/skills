; Tela final: "Executar" e "Criar atalho na area de trabalho" (marcado por padrao; desmarcar remove o atalho).
!macro customFinishPage
  Function StartApp
    ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" ""
  FunctionEnd
  Function AtalhoMarcado
  FunctionEnd
  !define MUI_FINISHPAGE_RUN
  !define MUI_FINISHPAGE_RUN_FUNCTION "StartApp"
  !define MUI_FINISHPAGE_SHOWREADME
  !define MUI_FINISHPAGE_SHOWREADME_TEXT "Criar atalho na área de trabalho"
  !define MUI_FINISHPAGE_SHOWREADME_FUNCTION "AtalhoMarcado"
  !define MUI_PAGE_CUSTOMFUNCTION_LEAVE AtalhoAplicar
  !insertmacro MUI_PAGE_FINISH
  Function AtalhoAplicar
    ${NSD_GetState} $mui.FinishPage.ShowReadme $0
    ${If} $0 <> ${BST_CHECKED}
      Delete "$newDesktopLink"
      System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
    ${EndIf}
  FunctionEnd
!macroend
