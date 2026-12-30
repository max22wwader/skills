# Pacote da Microsoft Store: registra sem assinatura (modo de desenvolvedor), joga e confere os saves. Altera a maquina: so para CI.
$ErrorActionPreference = 'Stop'
. $PSScriptRoot\comum.ps1
$so = Get-CimInstance Win32_OperatingSystem; Write-Host "sistema: $($so.Caption) $($so.Version) $($so.OSArchitecture)"
$kit = Get-ChildItem 'C:\Program Files (x86)\Windows Kits\10\bin\10.*\x64\makeappx.exe' | Sort-Object FullName | Select-Object -Last 1
$pk = 'C:\pacote'; & $kit.FullName unpack /p C:\baixado\Aetherion-Loja.appx /d $pk /o | Out-Null; Ok ($LASTEXITCODE -eq 0) 'pacote valido'
[xml]$m = Get-Content "$pk\AppxManifest.xml"; $id = $m.Package.Identity; Write-Host "pacote: $($id.Name) $($id.Version) $($id.ProcessorArchitecture)"
Ok ($id.Version -match '^\d+\.\d+\.\d+\.0$') 'versao termina em 0, como a Loja exige'
Ok ($m.Package.Properties.DisplayName -eq 'Aetherion: As Cinzas da Trama') 'nome na Loja'; Ok ($m.OuterXml -notmatch 'Soulknight(?!\.exe)') 'nome antigo fora do manifesto'
$cap = @($m.Package.Capabilities.ChildNodes | ForEach-Object { $_.Name }); Ok (($cap -join ',') -eq 'runFullTrust') "permissoes pedidas: $($cap -join ', ')"
$k = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\AppModelUnlock'; $null = New-Item $k -Force; Set-ItemProperty $k AllowDevelopmentWithoutDevLicense 1 -Type DWord
Get-Process WWAHost, UserOOBEBroker, WebExperienceHostApp, CloudExperienceHostBroker -EA SilentlyContinue | Stop-Process -Force -EA SilentlyContinue

# quem ja joga a versao comum: o save dela deve ser aproveitado, sem ser alterado
$comum = "$env:APPDATA\Aetherion\saves\save.json"; $null = New-Item -ItemType Directory (Split-Path $comum) -Force; [IO.File]::WriteAllText($comum, '{"coins":7531,"weapons":{},"_t":1000}'); $hc = (Get-FileHash $comum).Hash
$copia = [Environment]::GetFolderPath('MyDocuments') + '\Aetherion As Cinzas da Trama\save.json'
function Moedas($f) { [int64]([regex]::Match([IO.File]::ReadAllText($f), '"coins":(\d+)').Groups[1].Value) }
function Instalar { Add-AppxPackage -Register "$pk\AppxManifest.xml"; $a = Get-AppxPackage $id.Name; Ok $a "instalado: $($a.PackageFullName)"; return $a }
function Abrir($a) { Start-Process "shell:AppsFolder\$($a.PackageFamilyName)!Aetherion"; $p = Ate 90 { Janela }; Ok $p 'abre pelo Menu Iniciar'; Start-Sleep 10; $p.Refresh(); Ok ($p.MainWindowTitle -eq 'Aetherion: As Cinzas da Trama') 'titulo correto'; return $p }
function Fechar($p) { $null = $p.CloseMainWindow(); Ok (Ate 20 { -not (Get-Process $N -EA SilentlyContinue) }) 'fecha por completo' }
$a = Instalar; $antes = @((Navs).ProcessId)
for ($rep = 0; ; $rep++) {
  $p = Abrir $a; $null = (New-Object -ComObject WScript.Shell).AppActivate($p.Id); Start-Sleep 1; $w = New-Object T+R; $null = [T]::GetWindowRect($p.MainWindowHandle, [ref]$w)
  if ([T]::GetForegroundWindow() -ne $p.MainWindowHandle) { Tecla 0x1B 0x01 80; Start-Sleep 1; $null = [T]::SetCursorPos($w.L + 300, $w.T + 14); [T]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 80; [T]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero); Start-Sleep 2 }
  $t1 = Tela $w; Tecla 0x0D 0x1C 80; Start-Sleep 5; $t2 = Tela $w; $m1 = Muda $t1 $t2; PassarPrologo; $t2 = Tela $w; Tecla 0x44 0x20 1200; $m2 = Muda $t2 (Tela $w); Foto 'loja'
  if (([T]::GetForegroundWindow() -eq $p.MainWindowHandle -and $m2 -gt 10) -or $rep -ge 3) { break } # sem andar: o foco pode ter sido roubado e devolvido, com o jogo em pausa
  Write-Host '   outra janela do Windows roubou o foco; repetindo'; if ([T]::GetForegroundWindow() -ne $p.MainWindowHandle) { $null = [T]::ShowWindow([T]::GetForegroundWindow(), 6) }; Fechar $p
}
Write-Host "   Enter mudou $m1%, andar mudou $m2% da tela"; Ok ($m1 -gt 50) 'Enter inicia a partida'; Ok ($m2 -gt 10) 'o personagem anda pelo teclado'
$ids = @((Get-Process $N).Id); Ok (-not (Navs | Where-Object { $antes -notcontains $_.ProcessId -and $ids -contains $_.ParentProcessId })) 'nao abre navegador'
Fechar $p
Ok ((Test-Path $copia) -and (Moedas $copia) -ge 7531) 'aproveita o save da versao comum e grava copia em Documentos'
Ok ($hc -eq (Get-FileHash $comum).Hash) 'nao altera o save da versao comum'; Ok (-not (Test-Path "$env:APPDATA\Aetherion Loja")) 'dados do app ficam na area isolada do Windows'
Remove-Item "$env:APPDATA\Aetherion" -Recurse -Force
Remove-AppxPackage $a.PackageFullName; Ok (-not (Get-AppxPackage $id.Name)) 'desinstala'; Ok (Test-Path $copia) 'a copia do save fica'
Ok (-not (Test-Path "$env:LOCALAPPDATA\Packages\$($a.PackageFamilyName)")) 'o Windows apagou os dados internos'
$h = Moedas $copia; $a = Instalar; $p = Abrir $a; Fechar $p; Ok ((Moedas $copia) -eq $h) "reinstalar recupera o save (moedas $h)"

# verificador oficial da Microsoft (o mesmo da certificacao); o resultado vai inteiro para o log
$wack = 'C:\Program Files (x86)\Windows Kits\10\App Certification Kit\appcert.exe'
if (Test-Path $wack) {
  & $wack reset | Out-Null; & $wack test -packagefullname $a.PackageFullName -reportoutputpath C:\wack.xml | Select-Object -Last 3
  if (Test-Path C:\wack.xml) { [xml]$r = Get-Content C:\wack.xml; Write-Host "WACK: resultado geral $($r.REPORT.OVERALL_RESULT)"
    foreach ($t in $r.SelectNodes('//TEST')) { $res = $t.RESULT.InnerText.Trim(); Write-Host "WACK: $res$(if ($t.OPTIONAL -eq 'TRUE') { ' (opcional)' }) - $($t.NAME)"; if ($res -ne 'PASS') { $t.SelectNodes('.//MESSAGE') | Select-Object -First 5 | ForEach-Object { Write-Host "WACK:    $($_.TEXT)" } } }
  } else { Write-Host 'WACK: NAO gerou relatorio nesta maquina' }
} else { Write-Host 'WACK: ausente, NAO executado' }
Write-Host 'PACOTE DA LOJA APROVADO NOS TESTES DO JOGO'
