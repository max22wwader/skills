# Aetherion-Soulknight.exe sozinho: abrir e jogar sem instalar, sem ferramentas e sem internet. Altera a maquina: so para CI.
$ErrorActionPreference = 'Stop'
. $PSScriptRoot\comum.ps1

$so = Get-CimInstance Win32_OperatingSystem; Write-Host "sistema: $($so.Caption) $($so.Version) $($so.OSArchitecture)"
$pasta = 'C:\Meus Jogos é'; $U = 'Aetherion-Soulknight'; $jogo = "$pasta\$U.exe"; $tmp = "$env:TEMP\Aetherion-Soulknight-Jogo"
New-Item -ItemType Directory $pasta | Out-Null; Copy-Item "C:\baixado\$U.exe" $pasta; Remove-Item C:\baixado -Recurse -Force
Ok (@(Get-ChildItem $pasta).Count -eq 1) 'um arquivo so, em pasta com espaco e acento'
Write-Host "arquivo: $((Get-Item $jogo).Length) bytes  sha256 $((Get-FileHash $jogo).Hash.ToLower())"; Write-Host "assinatura: $((Get-AuthenticodeSignature $jogo).Status)"
$v = (Get-Item $jogo).VersionInfo; Ok ($v.ProductName -eq $N -and [version]$v.FileVersion -gt [version]'1.1.2.0') "versao $($v.FileVersion)"
curl.exe -sfL -o C:\anterior.exe 'https://github.com/max22wwader/skills/releases/download/v1.1.2/Aetherion-Soulknight-Setup.exe'; Ok ($LASTEXITCODE -eq 0) 'versao 1.1.2 instalada baixada'
Defender $jogo
PrepararMaquina
$antesS = Sistema; $desk = [Environment]::GetFolderPath('Desktop')
$save = "$env:APPDATA\Aetherion\saves\save.json"
function Lancador { Get-Process $U -EA SilentlyContinue }
function Fechado { Ate 40 { -not (Get-Process $N -EA SilentlyContinue) -and -not (Lancador) } }
function Abrir { $t = Get-Date; Start-Process $jogo; $p = Ate 180 { Janela }; Ok $p "abre em $([int]((Get-Date) - $t).TotalSeconds) s"; Start-Sleep 10; $p.Refresh(); Ok ($p.MainWindowTitle -eq $N) 'titulo correto'; return $p }
function Frente($p) {
  $null = (New-Object -ComObject WScript.Shell).AppActivate($p.Id); Start-Sleep 1; $w = New-Object T+R; $null = [T]::GetWindowRect($p.MainWindowHandle, [ref]$w)
  if ([T]::GetForegroundWindow() -ne $p.MainWindowHandle) { Tecla 0x1B 0x01 80; Start-Sleep 1; $null = [T]::SetCursorPos($w.L + 300, $w.T + 14); [T]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 80; [T]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero); Start-Sleep 2 }
  return $w
}

# save com valor marcado: a 1.1.2, em perfil novo, le o arquivo e passa a guarda-lo no armazenamento interno, que e o que vale para o jogo
function Moedas { [int64]([regex]::Match([IO.File]::ReadAllText($save), '"coins":(\d+)').Groups[1].Value) }
Ok (-not (Test-Path "$env:APPDATA\Aetherion")) 'perfil novo'; $null = New-Item -ItemType Directory (Split-Path $save); [IO.File]::WriteAllText($save, '{"coins":7531,"weapons":{}}')
Start-Process C:\anterior.exe '/S /currentuser' -Wait; $exeV = (New-Object -ComObject WScript.Shell).CreateShortcut("$desk\$N.lnk").TargetPath
Start-Process $exeV; $p = Ate 90 { Janela }; Ok $p 'versao 1.1.2 abre'; Start-Sleep 10; $null = $p.CloseMainWindow(); Ok (Ate 20 { -not (Get-Process $N -EA SilentlyContinue) }) 'versao 1.1.2 fecha'
Start-Process (Join-Path (Split-Path $exeV) "Uninstall $N.exe") '/S' -Wait; Ok (Ate 60 { -not (Test-Path $exeV) }) 'versao 1.1.2 removida'
Ok ((Moedas) -eq 7531 -and (Get-Item $save).Length -gt 60) 'a 1.1.2 carregou e regravou o save'
[IO.File]::WriteAllText($save, '{"coins":1,"weapons":{}}') # a copia em arquivo muda; o jogo deve continuar com o save interno

$rotas = @(Get-NetRoute -DestinationPrefix '0.0.0.0/0', '::/0' -EA SilentlyContinue)
Register-CimIndicationEvent -Query 'SELECT * FROM Win32_ProcessStartTrace' -SourceIdentifier Proc | Out-Null
try {
  $rotas | Remove-NetRoute -Confirm:$false
  $t = New-Object Net.Sockets.TcpClient; $on = $false; try { $on = $t.ConnectAsync('140.82.112.3', 443).Wait(3000) } catch {}
  Ok (-not $on) 'maquina inteira sem internet'
  for ($rep = 0; ; $rep++) {
    $p = Abrir; if (-not $rep) { Foto 'menu' }
    $w = Frente $p; $t1 = Tela $w; Tecla 0x0D 0x1C 80; Start-Sleep 5; $t2 = Tela $w; $m = Muda $t1 $t2; PassarPrologo; $t2 = Tela $w; Tecla 0x44 0x20 1200; $m2 = Muda $t2 (Tela $w); Foto 'jogo'
    if (([T]::GetForegroundWindow() -eq $p.MainWindowHandle -and $m2 -gt 10) -or $rep -ge 3) { break } # sem andar: o foco pode ter sido roubado e devolvido, com o jogo em pausa
    Write-Host '   outra janela do Windows roubou o foco; repetindo'; if ([T]::GetForegroundWindow() -ne $p.MainWindowHandle) { $null = [T]::ShowWindow([T]::GetForegroundWindow(), 6) }; $null = $p.CloseMainWindow(); Ok (Fechado) 'fecha por completo'
  }
  Write-Host "   Enter mudou $m%, andar mudou $m2% da tela"; Ok ($m -gt 50) 'Enter inicia a partida'; Ok ($m2 -gt 10) 'o personagem anda pelo teclado'
  Religar; Write-Host 'ok - partida sem internet; rede religada'

  $ids = @((Get-Process $N).Id); Ok (-not (Get-NetTCPConnection -State Listen -EA SilentlyContinue | Where-Object { $ids -contains $_.OwningProcess })) 'nenhum servidor local'
  $l = @(Lancador)[0].Id; $fam = @{ [uint32]$l = 1 }; $filhos = @()
  foreach ($e in (Get-Event -SourceIdentifier Proc -EA SilentlyContinue | Sort-Object TimeGenerated)) { $x = $e.SourceEventArgs.NewEvent; if ($fam.ContainsKey([uint32]$x.ParentProcessID)) { $fam[[uint32]$x.ProcessID] = 1; $filhos += $x.ProcessName } }
  Write-Host "   processos abertos: $(($filhos | Group-Object | ForEach-Object { "$($_.Name) x$($_.Count)" }) -join ', ')"
  Ok ($filhos.Count -and -not ($filhos | Where-Object { $_ -ne "$N.exe" })) 'so abre o proprio jogo: nenhum terminal, navegador ou ferramenta'

  # segundo clique com o jogo aberto
  $null = [T]::ShowWindow($p.MainWindowHandle, 6); Start-Sleep 1; Start-Process $jogo
  Ok (Ate 20 { @(Lancador).Count -eq 1 -and $p.Refresh() -eq $null -and @(Get-Process $N | Where-Object { $_.MainWindowHandle -ne 0 }).Count -eq 1 }) 'abrir de novo nao cria outro jogo'
  Start-Sleep 3; Ok (@(Get-Process $N | Where-Object { $_.MainWindowHandle -ne 0 })[0].Id -eq $p.Id) 'o jogo aberto continua o mesmo'

  $null = $p.CloseMainWindow(); Ok (Fechado) 'fecha por completo'; Ok (-not (Test-Path $tmp)) 'apaga os arquivos temporarios'
  $g = Moedas; Ok ($g -ge 7531) "save da 1.1.2 continua valendo (moedas $g)"

  # queda no meio: sobra de arquivos nao impede a proxima vez
  $h = (Get-FileHash $jogo).Hash; $p = Abrir; Lancador | Stop-Process -Force; Get-Process $N -EA SilentlyContinue | Stop-Process -Force; Start-Sleep 2; Ok (Test-Path $tmp) 'queda simulada deixou sobras'
  $p = Abrir; $null = $p.CloseMainWindow(); Ok (Fechado) 'reabre depois da queda e fecha'; Ok (-not (Test-Path $tmp)) 'sobras apagadas'
  $g2 = Moedas; Ok ($g2 -ge 7531) 'save intacto depois da queda'
  Ok ($h -eq (Get-FileHash $jogo).Hash) 'o arquivo do jogo nao se altera'

  $dep = Sistema; foreach ($k in $antesS.Keys) {
    if ($k -eq 'inicio automatico') { Ok (-not (($dep[$k] -split ';') -match 'aeth')) 'nao se registra no inicio automatico' } else { Ok ($antesS[$k] -eq $dep[$k]) "sem alteracao em: $k" }
  }
  Ok (-not (Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' -EA SilentlyContinue | Where-Object { $_.DisplayName -like "$N*" })) 'nao instala nada'

  # download corrompido
  $ruim = 'C:\corrompido.exe'; Copy-Item $jogo $ruim; $fs = [IO.File]::Open($ruim, 'Open', 'ReadWrite'); $fs.Position = [long]($fs.Length / 2); $x = $fs.ReadByte(); $fs.Position -= 1; $fs.WriteByte($x -bxor 255); $fs.Close()
  $q = Start-Process $ruim '/S' -PassThru; $null = $q.WaitForExit(20000); $abriu = Janela; if (-not $q.HasExited) { $q.Kill() }; Ok (-not $abriu -and -not (Test-Path $tmp)) 'arquivo corrompido nao abre'
} finally { Religar }
Write-Host 'EXECUTAVEL UNICO APROVADO'
