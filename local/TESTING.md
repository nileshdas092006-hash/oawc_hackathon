# Local testing and public release

The parent directory is the Render release. Only web/ and assets/ are published by the five static sites. The coordinator Docker build excludes local/. The browser demo uses EMP and threshold BFV. MASCOT runs locally on one trusted host. Never use real incident data.

From local/ on Windows x64 with Node 24, Python, Chrome, Git for Windows and Docker Desktop running Linux containers, prepare the pinned dependencies.

```powershell
npm.cmd ci --ignore-scripts
python -m pip install --no-deps --target work/anon-py anoncreds==0.2.3
node restore.mjs
node stage55/integrity.mjs
node --test stage55/protocol.test.js stage55/mascot/client.test.mjs
node stage55/test.cjs staleReview config conflict disconnect freeze
```

The local Docker path requires the reviewed image ID in private/live-image.json. Build inputs are in benchmarks/mascot, benchmarks/openfhe and private/mascot. Run scripts/mascot.ps1 then node scripts/build-live.cjs to build locally. The latter writes the resulting image ID. A different image fails the original digest check. Review the build provenance and dependencies before approving any changed image pin. Never disable validation.

```powershell
node stage55/test.cjs --mascot 3 4 5
npm.cmd run demo:stage55:mascot
```

To rebuild the public worker use node build-browser.mjs from local/. Review any differences against the parent pins.json before deploying. The remaining browser UI and coordinator files live directly in the parent release. Run node check.mjs from the parent to check the release.

The following optional test connects to the live public deployment and publishes fictional test advisories. It uses separate Chrome processes on one computer, direct encrypted channels, and a hash-checked asset cache. Run only with publication authorization.

```powershell
node tests/checkpoint.cjs 3 4 5
```
