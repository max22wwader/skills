# Testa o instalador em Windows real: instalar, atalhos, icone, abrir pelo atalho, e2e, desinstalar, assistente grafico.
$ErrorActionPreference = 'Stop'
$raiz = Resolve-Path "$PSScriptRoot\.."; $fotos = "$raiz\release\fotos"; New-Item -ItemType Directory -Force $fotos | Out-Null
$setup = (Get-ChildItem "$raiz\release\Aetherion-Setup-*.exe" | Select-Object -First 1).FullName
$desk = [Environment]::GetFolderPath('Desktop') + '\Aetherion - As Cinzas da Trama.lnk'
$menu = [Environment]::GetFolderPath('Programs') + '\Aetherion - As Cinzas da Trama.lnk'
$dir = 'C:\Jogos Teste\Aetherion'; $exe = "$dir\Aetherion.exe"
Add-Type -AssemblyName System.Drawing, System.Windows.Forms, UIAutomationClient, UIAutomationTypes
Add-Type @'
using System; using System.Runtime.InteropServices;
public class U {
  [DllImport("user32.dll")] public static extern IntPtr GetDlgItem(IntPtr h, int id);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
}
'@
function Ok($c, $n) { if (-not $c) { throw "FALHOU: $n" }; Write-Host "ok - $n" }
function Foto($n) { $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object Drawing.Bitmap $b.Width, $b.Height; $g = [Drawing.Graphics]::FromImage($i); try { $g.CopyFromScreen(0, 0, 0, 0, $i.Size); $i.Save("$fotos\$n.png") } catch { Write-Host "sem captura: $_" } }
function Ate($s, $f) { for ($i = 0; $i -lt $s * 4; $i++) { $r = & $f; if ($r) { return $r }; Start-Sleep -Milliseconds 250 }; return $null }
function Janela { Get-Process Aetherion -EA SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1 }
function Abrir($alvo, $foto) {
  Start-Process $alvo; $p = Ate 60 { Janela }; Ok $p "abre por $(Split-Path $alvo -Leaf)"; Start-Sleep 5; $p.Refresh()
  Ok ($p.MainWindowTitle -eq 'Aetherion: As Cinzas da Trama') "titulo da janela: $($p.MainWindowTitle)"
  $ids = (Get-Process Aetherion).Id
  $term = Get-CimInstance Win32_Process | Where-Object { $ids -contains $_.ParentProcessId -and $_.Name -match 'cmd|conhost|powershell|node' }
  Ok (-not $term) 'nenhum terminal ou processo auxiliar visivel'; Foto $foto; return $p
}
function Fechar($p) { $null = $p.CloseMainWindow(); Ok (Ate 15 { -not (Get-Process Aetherion -EA SilentlyContinue) }) 'fecha por completo' }
function Desinstalar($d) {
  Start-Process "$d\Uninstall Aetherion.exe" '/S' -Wait
  Ok (Ate 60 { -not (Test-Path "$d\Aetherion.exe") }) 'desinstala os arquivos'
  Ok (Ate 10 { -not (Test-Path $desk) -and -not (Test-Path $menu) }) 'desinstala os atalhos'
}

Start-Process $setup "/S /currentuser /D=$dir" -Wait
Ok (Test-Path $exe) 'instala em pasta personalizada com espaco no nome'
$sh = New-Object -ComObject WScript.Shell
foreach ($l in $desk, $menu) { Ok (Test-Path $l) "atalho criado: $l"; $a = $sh.CreateShortcut($l); Ok ($a.TargetPath -eq $exe) 'atalho aponta direto para o exe'; Ok (-not $a.Arguments) 'atalho sem comandos'; Ok ($a.IconLocation -like "$exe*" -or $a.IconLocation -like ',*') "icone do atalho: $($a.IconLocation)" }
$v = (Get-Item $exe).VersionInfo; Ok ($v.ProductName -eq 'Aetherion' -and $v.FileVersion -like '1.*') "versao do exe: $($v.ProductName) $($v.FileVersion)"
function IconeIgual($arq, $nome) {
  $a = [Drawing.Icon]::ExtractAssociatedIcon($arq).ToBitmap(); $a.Save("$fotos\$nome.png"); $b = (New-Object Drawing.Icon "$raiz\build\icon.ico", 32, 32).ToBitmap(); $dif = 0
  for ($x = 0; $x -lt 32; $x++) { for ($y = 0; $y -lt 32; $y++) { $p = $a.GetPixel($x, $y); $q = $b.GetPixel($x, $y); if ([Math]::Abs($p.R - $q.R) + [Math]::Abs($p.G - $q.G) + [Math]::Abs($p.B - $q.B) -gt 24) { $dif++ } } }
  Ok ($dif -lt 20) "$nome usa o icone do jogo ($dif pixels diferentes)"
}
IconeIgual $exe 'icone-exe'; IconeIgual $setup 'icone-instalador'

$p = Abrir $desk 'win-atalho'
$null = [U]::ShowWindow($p.MainWindowHandle, 6); Start-Sleep 1; Ok ([U]::IsIconic($p.MainWindowHandle)) 'minimiza'
Start-Process $desk; Ok (Ate 15 { -not [U]::IsIconic($p.MainWindowHandle) }) 'abrir de novo restaura a mesma janela'
Fechar $p
$p = Abrir $menu 'win-menu'; Fechar $p
$dados = "$env:APPDATA\Aetherion"; Ok (Test-Path "$dados\config.json") 'dados em %APPDATA%\Aetherion'

node "$raiz\tests\e2e.js" $exe; Ok ($LASTEXITCODE -eq 0) 'e2e no exe instalado'
Desinstalar $dir; Ok (Test-Path $dados) 'desinstalar preserva os saves'

Expand-Archive (Get-ChildItem "$raiz\release\*Portatil.zip").FullName C:\portatil
$p = Abrir 'C:\portatil\Aetherion.exe' 'win-portatil'; Fechar $p

# Assistente grafico: avanca ate o fim e desmarca a caixa do atalho
$i = Start-Process $setup -PassThru; $cx = $null
$A = [Windows.Automation.AutomationElement]; $T = [Windows.Automation.TreeScope]
for ($n = 0; $n -lt 120 -and -not $cx; $n++) {
  Start-Sleep 1; $i.Refresh(); $h = $i.MainWindowHandle; if ($h -eq 0) { continue }
  $cond = New-Object Windows.Automation.PropertyCondition $A::ControlTypeProperty, ([Windows.Automation.ControlType]::CheckBox)
  $cx = $A::FromHandle($h).FindAll($T::Descendants, $cond) | Where-Object { $_.Current.Name -like '*atalho*' } | Select-Object -First 1
  if ($n -in 1, 4) { Foto "assistente-$n" }
  if (-not $cx) { $null = [U]::PostMessage($h, 0x111, [IntPtr]1, [U]::GetDlgItem($h, 1)) }
}
Ok $cx "assistente chega ao fim com a opcao: $($cx.Current.Name)"; Foto 'assistente-fim'
Ok (Test-Path $desk) 'atalho existe antes de desmarcar'
foreach ($c in $A::FromHandle($h).FindAll($T::Descendants, $cond)) { $c.GetCurrentPattern([Windows.Automation.TogglePattern]::Pattern).Toggle() }
$null = [U]::PostMessage($h, 0x111, [IntPtr]1, [U]::GetDlgItem($h, 1))
Ok (Ate 20 { $i.HasExited }) 'assistente conclui'; Ok (-not (Test-Path $desk)) 'desmarcar a opcao nao deixa atalho na area de trabalho'; Ok (Test-Path $menu) 'menu Iniciar mantido'
$d2 = Split-Path $sh.CreateShortcut($menu).TargetPath; Desinstalar $d2
Write-Host 'INSTALADOR APROVADO'
