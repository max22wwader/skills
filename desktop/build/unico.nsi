; Aetherion-Soulknight.exe: o jogo inteiro em um arquivo so. Nao instala nada: prepara os arquivos na pasta temporaria
; do usuario, abre o jogo e apaga tudo quando ele fecha. Saves e configuracoes ficam em %APPDATA%\Aetherion.
!include "LogicLib.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
!include "FileFunc.nsh"
!define APP_EXECUTABLE_FILENAME "${PRODUCT_FILENAME}.exe"

CRCCheck force ; download incompleto ou alterado nao abre
RequestExecutionLevel user
XPStyle on
Icon "${MUI_ICON}"
Name "${PRODUCT_NAME}"
Caption "${PRODUCT_NAME}"
SubCaption 3 " "
BrandingText " "
ShowInstDetails nevershow
AutoCloseWindow true
Page instfiles "" SemBotoes

Var trava
Var i

Function SemBotoes
  ${For} $0 1 3
    GetDlgItem $1 $HWNDPARENT $0
    ShowWindow $1 0
  ${Next}
FunctionEnd

Function .onInit
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_OK|MB_ICONEXCLAMATION "O Aetherion Soulknight precisa do Windows 10 ou 11 de 64 bits." /SD IDOK
    SetErrorLevel 3
    Quit
  ${EndIf}
  StrCpy $INSTDIR "$TEMP\Aetherion-Soulknight-Jogo"

  ; Outra copia aberta: se o jogo ja roda, mostra a janela dele; se esta fechando, espera a limpeza.
  StrCpy $i 0
  ${Do}
    System::Call 'kernel32::CreateMutex(p 0, i 0, t "AetherionSoulknightUnico") p .r0 ?e'
    Pop $1
    StrCpy $trava $0
    ${If} $1 <> 183
      ${ExitDo}
    ${EndIf}
    System::Call 'kernel32::CloseHandle(p $trava)'
    ${If} ${FileExists} "$INSTDIR\pronto"
      ExecWait '"$INSTDIR\${APP_EXECUTABLE_FILENAME}"'
      Quit
    ${EndIf}
    IntOp $i $i + 1
    ${If} $i > 40
      Quit
    ${EndIf}
    Sleep 250
  ${Loop}
FunctionEnd

Section
  SetDetailsPrint both
  DetailPrint "Abrindo o jogo..."
  SetDetailsPrint none
  RMDir /r "$INSTDIR" ; sobra de uma queda de energia

  ${GetRoot} "$TEMP" $0
  ${DriveSpace} "$0\" "/D=F /S=M" $1
  ${If} $1 < 900
    MessageBox MB_OK|MB_ICONEXCLAMATION "Não há espaço suficiente no disco $0 para abrir o jogo. Libere 1 GB e tente de novo." /SD IDOK
    SetErrorLevel 4
    Quit
  ${EndIf}

  InitPluginsDir
  SetCompress off
  File "/oname=$PLUGINSDIR\jogo.7z" "${APP_64}"
  SetCompress auto
  SetOutPath "$INSTDIR"
  ClearErrors
  Nsis7z::Extract "$PLUGINSDIR\jogo.7z"
  Delete "$PLUGINSDIR\jogo.7z"
  ${IfNot} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  ${OrIfNot} ${FileExists} "$INSTDIR\resources\app.asar"
    SetOutPath "$TEMP"
    RMDir /r "$INSTDIR"
    MessageBox MB_OK|MB_ICONEXCLAMATION "Não foi possível abrir o jogo. Baixe o arquivo de novo e tente outra vez." /SD IDOK
    SetErrorLevel 5
    Quit
  ${EndIf}
  FileOpen $0 "$INSTDIR\pronto" w
  FileClose $0

  HideWindow
  ExecWait '"$INSTDIR\${APP_EXECUTABLE_FILENAME}"' $1

  Delete "$INSTDIR\pronto"
  SetOutPath "$TEMP"
  ${For} $i 1 20
    RMDir /r "$INSTDIR"
    ${IfNot} ${FileExists} "$INSTDIR\*.*"
      ${ExitFor}
    ${EndIf}
    Sleep 300
  ${Next}
  System::Call 'kernel32::CloseHandle(p $trava)'
  SetErrorLevel $1
SectionEnd
