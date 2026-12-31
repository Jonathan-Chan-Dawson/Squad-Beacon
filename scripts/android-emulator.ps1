# Windows QA only. Keep the release test device separate from personal AVDs.
param(
    [string]$DeviceHome = "$env:LOCALAPPDATA\SquadBeacon\TestDevices",
    [ValidateRange(5554, 5584)][int]$Port = 5574
)
$ErrorActionPreference = 'Stop'
if ($Port % 2) { throw 'Choose an even emulator port.' }
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA\Android\Sdk" }
$emulator = Join-Path $sdk 'emulator\emulator.exe'
$adb = Join-Path $sdk 'platform-tools\adb.exe'
$image = 'system-images\android-35\google_apis_playstore\x86_64'
if (!(Test-Path -LiteralPath "$sdk\$image\system.img")) {
    throw 'Install the API 35 Google Play x86_64 image in Android Studio.'
}
$serial = "emulator-$Port"
if ((& $adb devices) -match "^$serial\s") { throw "$serial is already running." }
$homePath = [IO.Path]::GetFullPath($DeviceHome)
$device = Join-Path $homePath 'SquadQA.avd'
$ini = Join-Path $homePath 'SquadQA.ini'
if (!(Test-Path -LiteralPath $ini)) {
    New-Item -ItemType Directory -Path $device | Out-Null
    @(
        'AvdId=SquadQA', 'avd.ini.displayname=SquadQA', 'abi.type=x86_64',
        'hw.cpu.arch=x86_64', 'hw.keyboard=yes', 'hw.gpu.enabled=yes',
        'hw.lcd.width=720', 'hw.lcd.height=1560', 'hw.lcd.density=300',
        'skin.name=720x1560', 'skin.path=_no_skin', 'disk.dataPartition.size=6G',
        'PlayStore.enabled=true', 'tag.id=google_apis_playstore', "image.sysdir.1=$image\"
    ) | Set-Content -LiteralPath "$device\config.ini" -Encoding ASCII
    $utf8 = [Text.UTF8Encoding]::new($false)
    [IO.File]::WriteAllLines($ini, [string[]]@('avd.ini.encoding=UTF-8', "path=$device", 'target=android-35'), $utf8)
}
if (!(Get-Content -LiteralPath $ini | Where-Object { $_ -eq "path=$device" })) {
    throw 'SquadQA points outside the selected test device folder.'
}
$previous = $env:ANDROID_AVD_HOME
try {
    $env:ANDROID_AVD_HOME = $homePath
    $process = Start-Process -FilePath $emulator -ArgumentList @(
        '-avd','SquadQA','-port',"$Port",'-no-window','-no-snapshot','-no-boot-anim',
        '-no-audio','-gpu','host','-cores','2','-memory','2560','-camera-back','none','-camera-front','none'
    ) -PassThru -WindowStyle Hidden -RedirectStandardOutput "$homePath\launch.log" -RedirectStandardError "$homePath\launch-err.log"
} finally {
    $env:ANDROID_AVD_HOME = $previous
}
# ADB can connect before Package Manager and System UI finish starting.
$deadline = [DateTime]::UtcNow.AddMinutes(6)
do {
    Start-Sleep -Seconds 4
    if ($process.HasExited) { throw "Emulator exited. Check $homePath\launch-err.log" }
    if (!((& $adb devices) -match "^$serial\s+device$")) { continue }
    if ((& $adb -s $serial shell getprop sys.boot_completed) -ne '1') { continue }
    $ready = @(& $adb -s $serial shell 'pidof com.android.systemui; pm path android')
    if ($ready.Count -ge 2 -and $ready[0] -match '^\d+$' -and $ready[1] -like 'package:*') {
        & $adb -s $serial shell svc power stayon true
        & $adb -s $serial shell wm dismiss-keyguard
        # sys.boot_completed can be set while Android is still stuck on FallbackHome.
        $focus = & $adb -s $serial shell 'dumpsys window | grep mCurrentFocus'
        if (!$focus -or $focus -match 'FallbackHome|Application Not Responding|mCurrentFocus=null') { continue }
        & $adb -s $serial shell uptime
        Write-Output "$serial booted. Stop it with adb -s $serial emu kill"
        return
    }
} while ([DateTime]::UtcNow -lt $deadline)
throw "Boot timed out. Check $homePath\launch.log and adb -s $serial logcat -b events -d -s am_anr"
