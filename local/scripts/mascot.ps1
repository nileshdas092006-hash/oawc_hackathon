$ErrorActionPreference='Stop'
$cli=Join-Path $env:ProgramFiles 'Docker\Docker\resources\bin\docker.exe'
if(!(Test-Path $cli)){$cli=(Get-Command docker.exe).Source}
$os=& $cli info --format '{{.OSType}}'
if($LASTEXITCODE -or $os -ne 'linux'){throw 'Start the Docker Linux engine first. If Windows requested a restart, restart before testing.'}
& $cli build --tag desk-mascot:0.4.4 "$PSScriptRoot\..\benchmarks\mascot"
if($LASTEXITCODE){throw 'MASCOT image build failed'}
& $cli run --rm --network none --cap-drop ALL --security-opt no-new-privileges desk-mascot:0.4.4
if($LASTEXITCODE){throw 'MASCOT tests failed'}
