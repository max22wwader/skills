# Funcoes dos testes em maquina limpa (limpo.ps1 e unico.ps1).
function Ok($c, $n) { if (-not $c) { throw "FALHOU: $n" }; Write-Host "ok - $n" }
function Ate($s, $f) { for ($i = 0; $i -lt $s * 4; $i++) { $r = & $f; if ($r) { return $r }; Start-Sleep -Milliseconds 250 }; return $null }
$N = 'Aetherion Soulknight'
function Janela { Get-Process $N -EA SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1 }
$nav = 'msedge', 'chrome', 'firefox', 'iexplore'
function Navs { @(Get-CimInstance Win32_Process | Where-Object { $nav -contains ($_.Name -replace '\.exe$') }) }
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type 'using System; using System.Runtime.InteropServices; public class T { [DllImport("user32.dll")] public static extern void keybd_event(byte v, byte s, uint f, IntPtr e); [DllImport("user32.dll")] public static extern void mouse_event(uint f, int x, int y, uint d, IntPtr e); [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y); [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r); [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c); public struct R { public int L, T, Ri, B; } }'
# tecla com codigo fisico, como a de um teclado real
function Tecla($v, $c, $ms) { [T]::keybd_event($v, $c, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds $ms; [T]::keybd_event($v, $c, 2, [IntPtr]::Zero) }
# o prologo so abre na primeira partida (4 paginas, ate 2 toques cada); no ponto inicial da vila o Enter nao faz nada
function PassarPrologo { for ($i = 0; $i -lt 9; $i++) { Tecla 0x0D 0x1C 80; Start-Sleep -Milliseconds 250 }; Start-Sleep 1 }
function Tela($w) { $b = New-Object Drawing.Bitmap ($w.Ri - $w.L), ($w.B - $w.T); [Drawing.Graphics]::FromImage($b).CopyFromScreen($w.L, $w.T, 0, 0, $b.Size); return $b }
function Muda($a, $b) { $d = 0; $n = 0; for ($x = 5; $x -lt $a.Width; $x += 20) { for ($y = 45; $y -lt $a.Height; $y += 20) { $p = $a.GetPixel($x, $y); $q = $b.GetPixel($x, $y); $n++; if ([Math]::Abs($p.R - $q.R) + [Math]::Abs($p.G - $q.G) + [Math]::Abs($p.B - $q.B) -gt 40) { $d++ } } }; return [int](100 * $d / $n) }
function Foto($n) { $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object Drawing.Bitmap $b.Width, $b.Height; [Drawing.Graphics]::FromImage($i).CopyFromScreen(0, 0, 0, 0, $i.Size); $p = New-Object Drawing.Bitmap $i, 640, ([int](640 * $b.Height / $b.Width)); $m = New-Object IO.MemoryStream; $p.Save($m, [Drawing.Imaging.ImageFormat]::Jpeg); Write-Host "FOTO:${n}:$([Convert]::ToBase64String($m.ToArray()))" }

# Microsoft Defender com as definicoes do dia; so relata, nao remove
function Defender($setup) {
$mp = "$env:ProgramFiles\Windows Defender\MpCmdRun.exe"
if (Test-Path $mp) {
  & $mp -SignatureUpdate | Out-Null; $st = Get-MpComputerStatus -EA SilentlyContinue; Write-Host "   Defender: definicoes $($st.AntivirusSignatureVersion) de $($st.AntivirusSignatureLastUpdated)"
  $saida = & $mp -Scan -ScanType 3 -File $setup -DisableRemediation; $cod = $LASTEXITCODE; Write-Host "   Defender: codigo $cod $(($saida | Select-Object -Last 2) -join ' ')"
  if ($cod -eq 2 -and -not ($saida -match 'found [1-9]')) { Write-Host '   Defender: varredura NAO executada nesta maquina' } else { Ok ($cod -eq 0) 'Defender nao encontrou ameacas no instalador' }
} else { Write-Host '   Defender: ausente, varredura NAO executada' }
}

# a leitura pode falhar por instantes (suspeita: Defender se atualizando) e antes o erro era ignorado: repete por ate 1 minuto. Sem resposta, o texto do erro entra na comparacao e reprova
function LerDefender {
  $e = ''; for ($i = 0; $i -lt 20; $i++) {
    try { $m = Get-MpPreference -EA Stop; if ($m) { if ($i) { Write-Host "   Defender respondeu na tentativa $($i + 1): $e" }; return "pastas=[$($m.ExclusionPath -join ',')] processos=[$($m.ExclusionProcess -join ',')] extensoes=[$($m.ExclusionExtension -join ',')] tempo real desligado=$($m.DisableRealtimeMonitoring)" }; $e = 'resposta vazia' } catch { $e = "$_" }
    Start-Sleep 3
  }
  return "sem leitura em $(Get-Date -Format o): $e"
}
# compara e, se mudou, mostra os dois valores
function Igual($k, $a, $d) { if ($a -ne $d) { Write-Host "   antes:  $a"; Write-Host "   depois: $d" }; Ok ($a -eq $d) "sem alteracao em: $k" }
# o que um programa indesejado mexeria: comparado antes e depois
function Sistema {
  $r = [ordered]@{}
  $r['servicos e drivers'] = (Get-CimInstance Win32_BaseService | Where-Object { $_.PathName -match 'aetherion|C:\\Users' } | ForEach-Object { $_.Name }) -join ';'
  $r['tarefas agendadas'] = (Get-ScheduledTask | Where-Object { $_.TaskName -match 'aeth' -or ($_.Actions.Execute -join '') -match 'aeth' } | ForEach-Object { $_.TaskName }) -join ';'
  $r['inicio automatico'] = (Get-CimInstance Win32_StartupCommand | ForEach-Object { $_.Command } | Sort-Object) -join ';'
  $r['regras de firewall'] = (Get-NetFirewallApplicationFilter -EA SilentlyContinue | Where-Object { $_.Program -match 'aeth' } | ForEach-Object { $_.Program }) -join ';'
  $r['configuracao do Defender'] = LerDefender
  $r['SmartScreen'] = "$((Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer' -EA SilentlyContinue).SmartScreenEnabled) $((Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\AppHost' -EA SilentlyContinue).EnableWebContentEvaluation)"
  return $r
}
function PrepararMaquina {
$env:PATH = "$env:SystemRoot\System32;$env:SystemRoot;$env:SystemRoot\System32\WindowsPowerShell\v1.0"
foreach ($d in 'C:\Program Files\nodejs', 'C:\hostedtoolcache\windows\node') { if (Test-Path $d) { Rename-Item $d "$(Split-Path $d -Leaf)-fora" } }
foreach ($c in 'node', 'npm', 'git', 'python', 'php') { Ok (-not (Get-Command $c -EA SilentlyContinue)) "sem $c" }
Ok (-not (Test-Path C:\xampp\apache)) 'sem XAMPP'
# tela de primeiro uso do Windows 11 da maquina de teste, que cobre tudo
Get-Process WWAHost, UserOOBEBroker, WebExperienceHostApp, CloudExperienceHostBroker -EA SilentlyContinue | ForEach-Object { Write-Host "   fechando tela de primeiro uso: $($_.Name)"; Stop-Process $_ -Force -EA SilentlyContinue }
}
function Religar { foreach ($r in $rotas) { New-NetRoute -DestinationPrefix $r.DestinationPrefix -InterfaceIndex $r.InterfaceIndex -NextHop $r.NextHop -RouteMetric $r.RouteMetric -PolicyStore ActiveStore -EA SilentlyContinue | Out-Null } }
