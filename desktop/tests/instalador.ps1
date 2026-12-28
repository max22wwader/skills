# Testa o instalador em Windows real: instalar, atalhos, icone, abrir pelo atalho, e2e, desinstalar, assistente grafico.
param([ValidateSet('app', 'assistente')][string]$Parte = 'app')
$ErrorActionPreference = 'Stop'
$raiz = Resolve-Path "$PSScriptRoot\.."; $fotos = "$raiz\release\fotos"; New-Item -ItemType Directory -Force $fotos | Out-Null
$setup = (Get-ChildItem "$raiz\release\Aetherion-Soulknight-Setup.exe" | Select-Object -First 1).FullName
$desk = [Environment]::GetFolderPath('Desktop') + '\Aetherion Soulknight.lnk'
$menu = [Environment]::GetFolderPath('Programs') + '\Aetherion Soulknight.lnk'
$dir = 'C:\Jogos Teste\Aetherion'; $exe = "$dir\Aetherion Soulknight.exe"
Add-Type -AssemblyName System.Drawing, System.Windows.Forms, UIAutomationClient, UIAutomationTypes
Add-Type @'
using System; using System.Runtime.InteropServices;
public class U {
  [DllImport("user32.dll")] public static extern IntPtr GetDlgItem(IntPtr h, int id);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
}
'@
function Ok($c, $n) { if (-not $c) { throw "FALHOU: $n" }; Write-Host "ok - $n" }
function Foto($n) { $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object Drawing.Bitmap $b.Width, $b.Height; $g = [Drawing.Graphics]::FromImage($i); try { $g.CopyFromScreen(0, 0, 0, 0, $i.Size); $i.Save("$fotos\$n.png") } catch { Write-Host "sem captura: $_" } }
function Ate($s, $f) { for ($i = 0; $i -lt $s * 4; $i++) { $r = & $f; if ($r) { return $r }; Start-Sleep -Milliseconds 250 }; return $null }
function Janela { Get-Process 'Aetherion Soulknight' -EA SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1 }
function Abrir($alvo, $foto) {
  Start-Process $alvo; $p = Ate 60 { Janela }; Ok $p "abre por $(Split-Path $alvo -Leaf)"; Start-Sleep 5; $p.Refresh()
  Ok ($p.MainWindowTitle -eq 'Aetherion Soulknight') "titulo da janela: $($p.MainWindowTitle)"
  $ids = (Get-Process 'Aetherion Soulknight').Id
  $term = Get-CimInstance Win32_Process | Where-Object { $ids -contains $_.ParentProcessId -and $_.Name -match 'cmd|conhost|powershell|node|msedge|chrome|firefox|iexplore' }
  Ok (-not $term) 'nenhum terminal nem navegador externo'; Foto $foto; return $p
}
function Fechar($p) { $null = $p.CloseMainWindow(); Ok (Ate 15 { -not (Get-Process 'Aetherion Soulknight' -EA SilentlyContinue) }) 'fecha por completo' }
function Desinstalar($d) {
  Start-Process "$d\Uninstall Aetherion Soulknight.exe" '/S' -Wait
  Ok (Ate 60 { -not (Test-Path "$d\Aetherion Soulknight.exe") }) 'desinstala os arquivos'
  Ok (Ate 10 { -not (Test-Path $desk) -and -not (Test-Path $menu) }) 'desinstala os atalhos'
}

if ($Parte -eq 'app') {
Start-Process $setup "/S /currentuser /D=$dir" -Wait
Ok (Test-Path $exe) 'instala em pasta personalizada com espaco no nome'
$sh = New-Object -ComObject WScript.Shell
foreach ($l in $desk, $menu) { Ok (Test-Path $l) "atalho criado: $l"; $a = $sh.CreateShortcut($l); Ok ($a.TargetPath -eq $exe) 'atalho aponta direto para o exe'; Ok (-not $a.Arguments) 'atalho sem comandos'; Ok ($a.IconLocation -like "$exe*" -or $a.IconLocation -like ',*') "icone do atalho: $($a.IconLocation)"
  $id = (New-Object -ComObject Shell.Application).NameSpace((Split-Path $l)).ParseName((Split-Path $l -Leaf)).ExtendedProperty('System.AppUserModel.ID'); Ok ($id -eq 'com.aetherion.jogo') "identidade do atalho igual a do app, pode ser fixado na barra: $id" }
$v = (Get-Item $exe).VersionInfo; Ok ($v.ProductName -eq 'Aetherion Soulknight' -and $v.FileVersion -like '1.*') "versao do exe: $($v.ProductName) $($v.FileVersion)"
function IconeIgual($arq, $nome) {
  $a = [Drawing.Icon]::ExtractAssociatedIcon($arq).ToBitmap(); $a.Save("$fotos\$nome.png"); $b = (New-Object Drawing.Icon "$raiz\build\icon.ico", 32, 32).ToBitmap(); $dif = 0
  for ($x = 0; $x -lt 32; $x++) { for ($y = 0; $y -lt 32; $y++) { $p = $a.GetPixel($x, $y); $q = $b.GetPixel($x, $y); if ([Math]::Abs($p.R - $q.R) + [Math]::Abs($p.G - $q.G) + [Math]::Abs($p.B - $q.B) -gt 24) { $dif++ } } }
  Ok ($dif -lt 20) "$nome usa o icone do jogo ($dif pixels diferentes)"
}
IconeIgual $exe 'icone-exe'; IconeIgual $setup 'icone-instalador'

$p = Abrir $desk 'win-atalho'
# icone que a janela entrega a barra de tarefas (WM_GETICON grande)
$hi = [U]::SendMessage($p.MainWindowHandle, 0x7F, [IntPtr]1, [IntPtr]::Zero); Ok ($hi -ne [IntPtr]::Zero) 'a janela define icone proprio'
$bj = [Drawing.Icon]::FromHandle($hi).ToBitmap(); $br = (New-Object Drawing.Icon "$raiz\build\icon.ico", $bj.Width, $bj.Height).ToBitmap(); $dif = 0
for ($x = 0; $x -lt $bj.Width; $x++) { for ($y = 0; $y -lt $bj.Height; $y++) { $q = $bj.GetPixel($x, $y); $w = $br.GetPixel($x, $y); if ([Math]::Abs($q.R - $w.R) + [Math]::Abs($q.G - $w.G) + [Math]::Abs($q.B - $w.B) -gt 24) { $dif++ } } }
Ok ($dif -lt $bj.Width * $bj.Height * .05) "icone da janela na barra de tarefas e o do jogo ($dif pixels diferentes de $($bj.Width * $bj.Height))"
$tb = [Windows.Forms.Screen]::PrimaryScreen; $alt = $tb.Bounds.Height - $tb.WorkingArea.Height
if ($alt -gt 0) { $im = New-Object Drawing.Bitmap $tb.Bounds.Width, $alt; [Drawing.Graphics]::FromImage($im).CopyFromScreen(0, $tb.WorkingArea.Height, 0, 0, $im.Size); $ms = New-Object IO.MemoryStream; $im.Save($ms, [Drawing.Imaging.ImageFormat]::Png); Write-Host "BARRA:$([Convert]::ToBase64String($ms.ToArray()))" }
$null = [U]::ShowWindow($p.MainWindowHandle, 6); Start-Sleep 1; Ok ([U]::IsIconic($p.MainWindowHandle)) 'minimiza'
Start-Process $desk; Ok (Ate 15 { -not [U]::IsIconic($p.MainWindowHandle) }) 'abrir de novo restaura a mesma janela'
Fechar $p
$p = Abrir $menu 'win-menu'; Fechar $p
$dados = "$env:APPDATA\Aetherion"; Ok (Test-Path "$dados\config.json") 'dados em %APPDATA%\Aetherion'

New-NetFirewallRule -DisplayName AethOffline -Direction Outbound -Program $exe -Action Block | Out-Null; Ok (Get-NetFirewallRule -DisplayName AethOffline) 'internet bloqueada para o jogo'
node "$raiz\tests\e2e.js" $exe; Ok ($LASTEXITCODE -eq 0) 'e2e no exe instalado, sem internet'; Remove-NetFirewallRule -DisplayName AethOffline
Desinstalar $dir; Ok (Test-Path $dados) 'desinstalar preserva os saves'

Expand-Archive (Get-ChildItem "$raiz\release\*Portable.zip").FullName C:\portatil
$p = Abrir 'C:\portatil\Aetherion Soulknight.exe' 'win-portatil'; Fechar $p

Write-Host 'INSTALADOR APROVADO'; exit 0
}

# Assistente grafico: avanca como um usuario (so clica em botao habilitado) e desmarca a caixa do atalho na tela final
$A = [Windows.Automation.AutomationElement]; $T = [Windows.Automation.TreeScope]
$todos = [Windows.Automation.Condition]::TrueCondition
function Caixa($el, $nome) { $el.FindAll($T::Descendants, $todos) | Where-Object { $_.Current.Name -like $nome -and $_.Current.NativeWindowHandle } | ForEach-Object { [IntPtr]$_.Current.NativeWindowHandle } | Select-Object -First 1 }
function Marcada($c) { [U]::SendMessage($c, 0xF0, [IntPtr]::Zero, [IntPtr]::Zero) -eq [IntPtr]1 }
function Clicar($h) { $b = [U]::GetDlgItem($h, 1); if ($b -ne [IntPtr]::Zero -and [U]::IsWindowEnabled($b)) { $null = [U]::PostMessage($b, 0xF5, [IntPtr]::Zero, [IntPtr]::Zero) } }
$inst = Start-Process $setup -PassThru; $cx = $null; $tela = ''; $k = 0
for ($n = 0; $n -lt 90 -and -not $cx -and -not $inst.HasExited; $n++) {
  Start-Sleep 1; $inst.Refresh(); $h = $inst.MainWindowHandle; if ($h -eq [IntPtr]::Zero) { continue }
  $el = $A::FromHandle($h); $txt = ($el.FindAll($T::Descendants, $todos) | ForEach-Object { $_.Current.Name } | Where-Object { $_ }) -join ' | '
  if ($txt -ne $tela) { $tela = $txt; $k++; $linha = $txt -replace '\s+', ' '; Write-Host "   tela: $($linha.Substring(0, [Math]::Min(300, $linha.Length)))"; if ($k -le 8) { Foto "assistente-$k" } }
  $cx = Caixa $el '*Criar atalho*'
  if (-not $cx) { Clicar $h }
}
Ok $cx "assistente chega ao fim com a opcao de atalho (encerrou antes: $($inst.HasExited))"; Foto 'assistente-fim'
Ok (Test-Path $desk) 'atalho existe antes de desmarcar'
$run = Caixa $el 'Run Aetherion Soulknight'
Ok ((Marcada $cx) -and (Marcada $run)) 'executar e criar atalho vem marcados'
foreach ($c in $cx, $run) { $null = [U]::SendMessage($c, 0xF5, [IntPtr]::Zero, [IntPtr]::Zero) }
Ok (-not (Marcada $cx) -and -not (Marcada $run)) 'as duas opcoes podem ser desmarcadas'
Clicar $h
Ok (Ate 20 { $inst.HasExited }) 'assistente conclui'; Ok (-not (Test-Path $desk)) 'desmarcar a opcao nao deixa atalho na area de trabalho'; Ok (Test-Path $menu) 'menu Iniciar mantido'
$sh = New-Object -ComObject WScript.Shell; Desinstalar (Split-Path $sh.CreateShortcut($menu).TargetPath)
Write-Host 'ASSISTENTE APROVADO'
