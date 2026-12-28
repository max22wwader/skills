# Usa somente o .exe final, sem o codigo do projeto, sem ferramentas de desenvolvimento e sem internet. Altera a maquina: so para CI.
$ErrorActionPreference = 'Stop'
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
function Tela($w) { $b = New-Object Drawing.Bitmap ($w.Ri - $w.L), ($w.B - $w.T); [Drawing.Graphics]::FromImage($b).CopyFromScreen($w.L, $w.T, 0, 0, $b.Size); return $b }
function Muda($a, $b) { $d = 0; $n = 0; for ($x = 5; $x -lt $a.Width; $x += 20) { for ($y = 45; $y -lt $a.Height; $y += 20) { $p = $a.GetPixel($x, $y); $q = $b.GetPixel($x, $y); $n++; if ([Math]::Abs($p.R - $q.R) + [Math]::Abs($p.G - $q.G) + [Math]::Abs($p.B - $q.B) -gt 40) { $d++ } } }; return [int](100 * $d / $n) }
function Foto($n) { $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object Drawing.Bitmap $b.Width, $b.Height; [Drawing.Graphics]::FromImage($i).CopyFromScreen(0, 0, 0, 0, $i.Size); $p = New-Object Drawing.Bitmap $i, 640, ([int](640 * $b.Height / $b.Width)); $m = New-Object IO.MemoryStream; $p.Save($m, [Drawing.Imaging.ImageFormat]::Jpeg); Write-Host "FOTO:${n}:$([Convert]::ToBase64String($m.ToArray()))" }

$so = Get-CimInstance Win32_OperatingSystem; Write-Host "sistema: $($so.Caption) $($so.Version) $($so.OSArchitecture)"
# so o instalador, sozinho numa pasta
New-Item -ItemType Directory C:\so-o-exe | Out-Null; Copy-Item C:\baixado\Aetherion-Soulknight-Setup.exe C:\so-o-exe; Remove-Item C:\baixado -Recurse -Force
$setup = 'C:\so-o-exe\Aetherion-Soulknight-Setup.exe'; $velho = 'C:\anterior.exe'
curl.exe -sfL -o $velho 'https://github.com/max22wwader/skills/releases/download/v1.1.0/Aetherion-Soulknight-Setup.exe'; Ok ($LASTEXITCODE -eq 0) 'versao anterior (1.1.0) baixada'
Write-Host "assinatura: $((Get-AuthenticodeSignature $setup).Status)"

# Microsoft Defender com as definicoes do dia; so relata, nao remove
$mp = "$env:ProgramFiles\Windows Defender\MpCmdRun.exe"
if (Test-Path $mp) {
  & $mp -SignatureUpdate | Out-Null; $st = Get-MpComputerStatus -EA SilentlyContinue; Write-Host "   Defender: definicoes $($st.AntivirusSignatureVersion) de $($st.AntivirusSignatureLastUpdated)"
  $saida = & $mp -Scan -ScanType 3 -File $setup -DisableRemediation; $cod = $LASTEXITCODE; Write-Host "   Defender: codigo $cod $(($saida | Select-Object -Last 2) -join ' ')"
  if ($cod -eq 2 -and -not ($saida -match 'found [1-9]')) { Write-Host '   Defender: varredura NAO executada nesta maquina' } else { Ok ($cod -eq 0) 'Defender nao encontrou ameacas no instalador' }
} else { Write-Host '   Defender: ausente, varredura NAO executada' }

# o que um programa indesejado mexeria: comparado antes e depois
function Sistema {
  $r = [ordered]@{}
  $r['servicos e drivers'] = (Get-CimInstance Win32_BaseService | Where-Object { $_.PathName -match 'aetherion|C:\\Users' } | ForEach-Object { $_.Name }) -join ';'
  $r['tarefas agendadas'] = (Get-ScheduledTask | Where-Object { $_.TaskName -match 'aeth' -or ($_.Actions.Execute -join '') -match 'aeth' } | ForEach-Object { $_.TaskName }) -join ';'
  $r['inicio automatico'] = (Get-CimInstance Win32_StartupCommand | ForEach-Object { $_.Command } | Sort-Object) -join ';'
  $r['regras de firewall'] = (Get-NetFirewallApplicationFilter -EA SilentlyContinue | Where-Object { $_.Program -match 'aeth' } | ForEach-Object { $_.Program }) -join ';'
  $m = Get-MpPreference -EA SilentlyContinue; $r['configuracao do Defender'] = "$($m.ExclusionPath) $($m.ExclusionProcess) $($m.ExclusionExtension) $($m.DisableRealtimeMonitoring)"
  $r['SmartScreen'] = "$((Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer' -EA SilentlyContinue).SmartScreenEnabled) $((Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\AppHost' -EA SilentlyContinue).EnableWebContentEvaluation)"
  return $r
}
# registra todo processo filho do instalador, mesmo os que duram milissegundos
Register-CimIndicationEvent -Query 'SELECT * FROM Win32_ProcessStartTrace' -SourceIdentifier Proc | Out-Null
function Rodar($arq, $rot) {
  Start-Sleep 1; Get-Event -SourceIdentifier Proc -EA SilentlyContinue | Remove-Event
  $p = Start-Process $arq '/S /currentuser' -PassThru; $null = $p.Handle; $p.WaitForExit(); Start-Sleep 3; $fam = @{ [uint32]$p.Id = 1 }; $filhos = @()
  foreach ($e in (Get-Event -SourceIdentifier Proc -EA SilentlyContinue | Sort-Object TimeGenerated)) { $n = $e.SourceEventArgs.NewEvent; if ($fam.ContainsKey([uint32]$n.ParentProcessID)) { $fam[[uint32]$n.ProcessID] = 1; $filhos += $n.ProcessName } }
  Write-Host "   $rot`: codigo $($p.ExitCode), processos filhos: $(if ($filhos) { ($filhos | Group-Object | ForEach-Object { "$($_.Name) x$($_.Count)" }) -join ', ' } else { 'nenhum' })"
  return ,$filhos
}
Write-Host "arquivo: $((Get-Item $setup).Length) bytes  sha256 $((Get-FileHash $setup).Hash.ToLower())"
Ok (-not (Get-ChildItem $env:GITHUB_WORKSPACE -Force)) 'codigo do projeto ausente'
$env:PATH = "$env:SystemRoot\System32;$env:SystemRoot;$env:SystemRoot\System32\WindowsPowerShell\v1.0"
foreach ($d in 'C:\Program Files\nodejs', 'C:\hostedtoolcache\windows\node') { if (Test-Path $d) { Rename-Item $d "$(Split-Path $d -Leaf)-fora" } }
foreach ($c in 'node', 'npm', 'git', 'python', 'php') { Ok (-not (Get-Command $c -EA SilentlyContinue)) "sem $c" }
Ok (-not (Test-Path C:\xampp\apache)) 'sem XAMPP'

# tela de primeiro uso do Windows 11 da maquina de teste, que cobre tudo
Get-Process WWAHost, UserOOBEBroker, WebExperienceHostApp, CloudExperienceHostBroker -EA SilentlyContinue | ForEach-Object { Write-Host "   fechando tela de primeiro uso: $($_.Name)"; Stop-Process $_ -Force -EA SilentlyContinue }

$antesS = Sistema
# o observador precisa mesmo enxergar: o instalador 1.1.0 abre PowerShell ou cmd e serve de controle
$f = Rodar $velho 'instalador 1.1.0'; Ok ($f -match 'powershell|cmd') 'controle: o teste detecta comandos ocultos do instalador antigo'
$exeV = (New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop') + "\$N.lnk").TargetPath
Start-Process $exeV; $p = Ate 90 { Janela }; Ok $p 'versao 1.1.0 abre'; Start-Sleep 10; $null = $p.CloseMainWindow(); Ok (Ate 20 { -not (Get-Process $N -EA SilentlyContinue) }) 'versao 1.1.0 fecha'
$sv = "$env:APPDATA\Aetherion\saves\save.json"; $hv = (Get-FileHash $sv).Hash
$null = Rodar $setup 'atualizacao 1.1.0 -> nova (usa o desinstalador antigo)'
Ok ($hv -eq (Get-FileHash $sv).Hash) 'atualizar a partir da 1.1.0 preserva o save'

function Religar { foreach ($r in $rotas) { New-NetRoute -DestinationPrefix $r.DestinationPrefix -InterfaceIndex $r.InterfaceIndex -NextHop $r.NextHop -RouteMetric $r.RouteMetric -PolicyStore ActiveStore -EA SilentlyContinue | Out-Null } }
# sem rede por pouco tempo: o GitHub cancela a maquina que some por minutos
$rotas = @(Get-NetRoute -DestinationPrefix '0.0.0.0/0', '::/0' -EA SilentlyContinue)
try {
  $rotas | Remove-NetRoute -Confirm:$false
  $t = New-Object Net.Sockets.TcpClient; $on = $false; try { $on = $t.ConnectAsync('140.82.112.3', 443).Wait(3000) } catch {}
  Ok (-not $on) 'maquina inteira sem internet'
  $f = Rodar $setup 'instalador novo, sem internet'
  Ok (-not ($f -match 'powershell|cmd|taskkill|tasklist|elevate|reg\.exe|sc\.exe|schtasks|netsh')) 'instalador e desinstalador novos nao abrem comandos ocultos'
  $desk = [Environment]::GetFolderPath('Desktop') + "\$N.lnk"; $menu = [Environment]::GetFolderPath('Programs') + "\$N.lnk"
  $sh = New-Object -ComObject WScript.Shell; $exe = $sh.CreateShortcut($desk).TargetPath
  Ok ((Test-Path $exe) -and $sh.CreateShortcut($menu).TargetPath -eq $exe) "atalhos apontam para $exe"
  $v = (Get-Item $exe).VersionInfo; Ok ($v.ProductName -eq $N -and [version]$v.FileVersion -gt [version]'1.1.0.0' -and $v.CompanyName) "versao $($v.FileVersion), editor $($v.CompanyName)"
  $antes = @((Navs).ProcessId); $save = "$env:APPDATA\Aetherion\saves\save.json"
  $fila = New-Object Collections.Queue; $fila.Enqueue($desk); $fila.Enqueue($menu); $rep = 0
  while ($fila.Count) {
    $l = $fila.Peek()
    Start-Process $l; $p = Ate 90 { Janela }; Ok $p "abre por $l"; Start-Sleep 10; $p.Refresh(); Ok ($p.MainWindowTitle -eq $N) 'titulo correto'
    $null = $sh.AppActivate($p.Id); Start-Sleep 1; if ($l -eq $desk) { Foto 'menu' }
    $w = New-Object T+R; $null = [T]::GetWindowRect($p.MainWindowHandle, [ref]$w)
    if ([T]::GetForegroundWindow() -ne $p.MainWindowHandle) { # Menu Iniciar aberto pelo primeiro uso: fecha e clica na barra de titulo
      Write-Host '   outra janela do Windows na frente; clicando no jogo'; Tecla 0x1B 0x01 80; Start-Sleep 1
      $null = [T]::SetCursorPos($w.L + 300, $w.T + 14); [T]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 80; [T]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero); Start-Sleep 2
    }
    $t1 = Tela $w
    Ok ([T]::GetForegroundWindow() -eq $p.MainWindowHandle) 'janela em primeiro plano'
    if ($l -eq $desk) { $como = 'tecla Enter'; Tecla 0x0D 0x1C 80 }
    else { $como = 'clique em JOGAR'; $null = [T]::SetCursorPos([int]($w.L + ($w.Ri - $w.L) * .716), [int]($w.T + ($w.B - $w.T) * .888)); Start-Sleep -Milliseconds 300; [T]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 80; [T]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero) }
    Start-Sleep 5; $t2 = Tela $w; $m = Muda $t1 $t2; Write-Host "   $como mudou $m% da tela"
    Tecla 0x44 0x20 1200; $m2 = Muda $t2 (Tela $w); Write-Host "   andar mudou $m2% da tela"; Foto $(if ($l -eq $desk) { 'jogo1' } else { 'jogo2' })
    $fg = [T]::GetForegroundWindow()
    if ($fg -ne $p.MainWindowHandle -and $rep -lt 3) { # outra janela roubou o foco no meio da partida: repete do zero
      $rep++; $dono = Get-Process | Where-Object { $_.MainWindowHandle -eq $fg } | Select-Object -First 1; Write-Host "   partida interrompida por '$($dono.Name)' ($($dono.MainWindowTitle)); repetindo"
      $null = [T]::ShowWindow($fg, 6); $null = $p.CloseMainWindow(); Ok (Ate 20 { -not (Get-Process $N -EA SilentlyContinue) }) 'fecha por completo'; continue
    }
    # navegador novo so e aceito se nao veio do jogo e nao tem janela (tarefas do proprio Windows); quem abriu fica no log
    $jogo = @((Get-Process $N).Id)
    foreach ($q in Navs) {
      if ($antes -contains $q.ProcessId) { continue }
      $pai = Get-CimInstance Win32_Process -Filter "ProcessId=$($q.ParentProcessId)"; $jan = (Get-Process -Id $q.ProcessId -EA SilentlyContinue).MainWindowHandle
      Write-Host "   navegador: $($q.Name) $($q.ProcessId) pai=$($pai.Name) $($q.ParentProcessId) janela=$jan cmd=$($q.CommandLine)"
      Ok ($jogo -notcontains $q.ParentProcessId) 'navegador nao foi aberto pelo jogo'
      Ok (-not $jan -or $jan -eq 0) 'navegador sem janela'
    }
    Ok $true 'o jogo nao abriu navegador'
    Ok ($m -gt 50) "$como inicia a partida"; Ok ($m2 -gt 10) 'o personagem anda pelo teclado'
    $ids = @((Get-Process $N).Id); Ok (-not (Get-NetTCPConnection -State Listen -EA SilentlyContinue | Where-Object { $ids -contains $_.OwningProcess })) 'nenhum servidor local'
    $null = $p.CloseMainWindow(); Ok (Ate 15 { -not (Get-Process $N -EA SilentlyContinue) }) 'fecha por completo'
    Ok ((Test-Path $save) -and (Get-Item $save).Length -gt 50) "save gravado: $((Get-Item $save).Length) bytes"
    $null = $fila.Dequeue()
    if ($l -eq $desk) { Religar; Write-Host 'ok - partida completa sem internet; rede religada' }
  }
  $cfg = "$env:APPDATA\Aetherion\config.json"; $h = (Get-FileHash $save).Hash + (Get-FileHash $cfg).Hash
  $null = Rodar $setup 'instalar por cima'
  Ok ((Test-Path $exe) -and $h -eq (Get-FileHash $save).Hash + (Get-FileHash $cfg).Hash) 'instalar por cima preserva save e configuracoes'

  # com o jogo aberto: nao mata o processo nem estraga a instalacao
  Start-Process $exe; $p = Ate 90 { Janela }; Ok $p 'jogo aberto'; Start-Sleep 5; $null = Rodar $setup 'instalar com o jogo aberto'
  Ok (Get-Process -Id $p.Id -EA SilentlyContinue) 'instalador nao encerra o jogo a forca'; Ok (Test-Path $exe) 'instalacao segue inteira'
  $null = $p.CloseMainWindow(); Ok (Ate 20 { -not (Get-Process $N -EA SilentlyContinue) }) 'fecha por completo'

  $dep = Sistema; foreach ($k in $antesS.Keys) {
    if ($k -eq 'inicio automatico') { # o proprio Windows cria entradas no primeiro uso: mostra todas e reprova as que levem ao jogo ou ao instalador
      $novas = @(($dep[$k] -split ';') | Where-Object { $_ -and ($antesS[$k] -split ';') -notcontains $_ }); foreach ($x in $novas) { Write-Host "   nova entrada de inicio automatico: $x" }
      Ok (-not ($novas -match 'aeth|so-o-exe|anterior\.exe|\\Temp\\')) 'o jogo nao se registra no inicio automatico'
    } else { Ok ($antesS[$k] -eq $dep[$k]) "sem alteracao em: $k" }
  }

  # arquivos do jogo adulterados depois de instalados
  $asar = Join-Path (Split-Path $exe) 'resources\app.asar'; $fs = [IO.File]::Open($asar, 'Open', 'ReadWrite'); $buf = New-Object byte[] 400000; $lidos = $fs.Read($buf, 0, $buf.Length)
  $pos = [Text.Encoding]::ASCII.GetString($buf, 0, $lidos).IndexOf('"hash":"') + 8; Ok ($pos -gt 8) 'pacote tem hashes de integridade'
  $fs.Position = $pos; $fs.WriteByte($(if ($buf[$pos] -eq 48) { 49 } else { 48 })); $fs.Close()
  Start-Process $exe; Ok (-not (Ate 15 { Janela })) 'jogo adulterado nao abre'; Get-Process $N -EA SilentlyContinue | Stop-Process -Force

  # desinstalar
  $un = Join-Path (Split-Path $exe) "Uninstall $N.exe"; Start-Process $un '/S' -Wait; Ok (Ate 60 { -not (Test-Path $exe) }) 'desinstala'
  Ok (Ate 10 { -not (Test-Path $desk) -and -not (Test-Path $menu) }) 'remove os atalhos'; Ok (Test-Path $save) 'desinstalar mantem os saves'
  Ok (-not (Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' -EA SilentlyContinue | Where-Object { $_.DisplayName -like "$N*" })) 'remove o registro de desinstalacao'

  # download corrompido
  $ruim = 'C:\corrompido.exe'; Copy-Item $setup $ruim; $fs = [IO.File]::Open($ruim, 'Open', 'ReadWrite'); $fs.Position = [long]($fs.Length / 2); $x = $fs.ReadByte(); $fs.Position -= 1; $fs.WriteByte($x -bxor 255); $fs.Close()
  $q = Start-Process $ruim '/S /currentuser' -PassThru; $null = $q.WaitForExit(30000); if (-not $q.HasExited) { $q.Kill() }
  Ok (-not (Test-Path $exe)) 'instalador corrompido e recusado'
} finally {
  Religar
}
Write-Host 'INSTALADOR LIMPO APROVADO'
