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

; Sempre so para o usuario atual: nunca pede administrador (exceto para atualizar uma instalacao antiga "todos os usuarios").
!macro customInstallMode
  ${If} $hasPerMachineInstallation != "1"
    StrCpy $isForceCurrentInstall "1"
  ${EndIf}
!macroend

; Substitui a verificacao padrao, que abria PowerShell e cmd escondidos e encerrava processos a forca.
; O Windows nao deixa abrir para escrita um exe em uso: basta tentar, e pedir ao jogador que feche o jogo.
!macro customCheckAppRunning
  ${If} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
    StrCpy $R1 0
    ${Do}
      ClearErrors
      FileOpen $R0 "$INSTDIR\${APP_EXECUTABLE_FILENAME}" a
      ${IfNot} ${Errors}
        FileClose $R0
        ${ExitDo}
      ${EndIf}
      IntOp $R1 $R1 + 1
      ${If} $R1 >= 10
        ${If} ${Cmd} `MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "O Aetherion Soulknight está aberto. Feche o jogo e clique em Repetir." /SD IDCANCEL IDCANCEL`
          SetErrorLevel 5
          Quit
        ${EndIf}
        StrCpy $R1 0
      ${EndIf}
      Sleep 500
    ${Loop}
  ${EndIf}
!macroend
