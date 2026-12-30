# Usa somente o .exe final, sem o codigo do projeto, sem ferramentas de desenvolvimento e sem internet. Altera a maquina: so para CI.
$ErrorActionPreference = 'Stop'
. $PSScriptRoot\comum.ps1

$so = Get-CimInstance Win32_OperatingSystem; Write-Host "sistema: $($so.Caption) $($so.Version) $($so.OSArchitecture)"
# so o instalador, sozinho numa pasta
New-Item -ItemType Directory C:\so-o-exe | Out-Null; Copy-Item C:\baixado\Aetherion-Soulknight-Setup.exe C:\so-o-exe; Remove-Item C:\baixado -Recurse -Force
$setup = 'C:\so-o-exe\Aetherion-Soulknight-Setup.exe'; $velho = 'C:\anterior.exe'
curl.exe -sfL -o $velho 'https://github.com/max22wwader/skills/releases/download/v1.1.0/Aetherion-Soulknight-Setup.exe'; Ok ($LASTEXITCODE -eq 0) 'versao anterior (1.1.0) baixada'
Write-Host "assinatura: $((Get-AuthenticodeSignature $setup).Status)"

Defender $setup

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
PrepararMaquina

$antesS = Sistema
# o observador precisa mesmo enxergar: o instalador 1.1.0 abre PowerShell ou cmd e serve de controle
$f = Rodar $velho 'instalador 1.1.0'; Ok ($f -match 'powershell|cmd') 'controle: o teste detecta comandos ocultos do instalador antigo'
$exeV = (New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop') + "\$N.lnk").TargetPath
Start-Process $exeV; $p = Ate 90 { Janela }; Ok $p 'versao 1.1.0 abre'; Start-Sleep 10; $null = $p.CloseMainWindow(); Ok (Ate 20 { -not (Get-Process $N -EA SilentlyContinue) }) 'versao 1.1.0 fecha'
$sv = "$env:APPDATA\Aetherion\saves\save.json"; $hv = (Get-FileHash $sv).Hash
$null = Rodar $setup 'atualizacao 1.1.0 -> nova (usa o desinstalador antigo)'
Ok ($hv -eq (Get-FileHash $sv).Hash) 'atualizar a partir da 1.1.0 preserva o save'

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
    # Menu Iniciar e terminais que o Windows da maquina de teste abre sozinho: fecha ou minimiza e clica na barra de titulo do jogo
    for ($v = 1; $v -le 5 -and [T]::GetForegroundWindow() -ne $p.MainWindowHandle; $v++) {
      $fg = [T]::GetForegroundWindow(); $dono = Get-Process | Where-Object { $_.MainWindowHandle -eq $fg } | Select-Object -First 1; Write-Host "   '$($dono.Name)' na frente; trazendo o jogo ($v)"
      Tecla 0x1B 0x01 80; Start-Sleep 1; $fg = [T]::GetForegroundWindow(); if ($fg -ne $p.MainWindowHandle -and $v -gt 1) { $null = [T]::ShowWindow($fg, 6); Start-Sleep 1; $null = $sh.AppActivate($p.Id) }
      $null = [T]::SetCursorPos($w.L + 300, $w.T + 14); [T]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 80; [T]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero); Start-Sleep 2
    }
    $t1 = Tela $w
    Ok ([T]::GetForegroundWindow() -eq $p.MainWindowHandle) 'janela em primeiro plano'
    if ($l -eq $desk) { $como = 'tecla Enter'; Tecla 0x0D 0x1C 80 }
    else { $como = 'clique em JOGAR'; $null = [T]::SetCursorPos([int]($w.L + ($w.Ri - $w.L) * .716), [int]($w.T + ($w.B - $w.T) * .888)); Start-Sleep -Milliseconds 300; [T]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 80; [T]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero) }
    Start-Sleep 5; $t2 = Tela $w; $m = Muda $t1 $t2; Write-Host "   $como mudou $m% da tela"
    PassarPrologo; $t2 = Tela $w; Tecla 0x44 0x20 1200; $m2 = Muda $t2 (Tela $w); Write-Host "   andar mudou $m2% da tela"; Foto $(if ($l -eq $desk) { 'jogo1' } else { 'jogo2' })
    $fg = [T]::GetForegroundWindow()
    if (($fg -ne $p.MainWindowHandle -or $m2 -le 10) -and $rep -lt 3) { # outra janela roubou o foco no meio da partida (e pode ja ter fechado, deixando o jogo em pausa): repete do zero
      $rep++; $dono = Get-Process | Where-Object { $_.MainWindowHandle -eq $fg } | Select-Object -First 1; Write-Host "   partida interrompida por '$($dono.Name)' ($($dono.MainWindowTitle)); repetindo"
      if ($fg -ne $p.MainWindowHandle) { $null = [T]::ShowWindow($fg, 6) }; $null = $p.CloseMainWindow(); Ok (Ate 20 { -not (Get-Process $N -EA SilentlyContinue) }) 'fecha por completo'; continue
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
