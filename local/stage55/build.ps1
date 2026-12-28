$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot/..").Path
New-Item -ItemType Directory -Force (Join-Path $root 'work/stage55') | Out-Null
$go=Join-Path $root 'work/go35/go/bin/go.exe'
if(!(Test-Path $go)){$go=(Get-Command go).Source}
$env:GOPATH=Join-Path $root 'work/go35/deps'
$env:GOCACHE=Join-Path $root 'work/go35/cache'
$env:CGO_ENABLED='0'
$env:GOENV='off'
Push-Location "$PSScriptRoot/fhe"
try {
  & $go test -mod=readonly -v .
  if($LASTEXITCODE){throw 'Threshold tests failed'}
  $env:GOOS='js'
  $env:GOARCH='wasm'
  & $go build -trimpath -buildvcs=false -mod=readonly -o "$root/work/stage55/threshold.wasm" .
  if($LASTEXITCODE){throw 'Worker build failed'}
  & $go build -trimpath -buildvcs=false -mod=readonly -o "$root/work/stage55/repeat.wasm" .
  if($LASTEXITCODE -or ((Get-FileHash "$root/work/stage55/threshold.wasm").Hash -ne (Get-FileHash "$root/work/stage55/repeat.wasm").Hash)){throw 'Non-reproducible threshold build'}
  Copy-Item "$(& $go env GOROOT)/lib/wasm/wasm_exec.js" "$root/work/stage55/wasm_exec.js"
} finally { Pop-Location }
