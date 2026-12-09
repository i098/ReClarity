# Measured test: BLA 3.6.1 protect/harden --intensity bankrupt, seeds s1-s3; arms plain / LASIK heal / ReClarity run; oracle = output of the unhardened program.

Date: 2026-12-09T11:16:30.642Z
Host: {"node":"v26.3.0","bun":"1.4.4","load1":34.19}
ReClarity: 9df0f228efed223eafb84e9f7a080b705c094e90
LASIK: be5a1b1077dc86bb226d1e2ac3b78ba5b6f6825c
BLA: 3.6.1
REA: rea 6.10.1
REA per-run cap: 240s (killed beyond)

## JS app (BLA harden --intensity bankrupt)

| seed | arm | correct | prep ms | bytes after | trap words | rea | rea exit |
|---|---|---|---|---|---|---|---|
| s1 | plain | equal | 0 | 661520 | 152 | limit | 0 |
| s1 | lasik | diff | 12425 | 585227 | 85 | limit | 0 |
| s1 | reclarity | equal | 156742 | 97787 | 3 | ok | 0 |
| s2 | plain | equal | 0 | 662974 | 155 | limit | 0 |
| s2 | lasik | diff | 14840 | 581667 | 84 | limit | 0 |
| s2 | reclarity | equal | 161142 | 97549 | 3 | ok | 0 |
| s3 | plain | equal | 0 | 664753 | 148 | limit | 0 |
| s3 | lasik | diff | 7942 | 584197 | 83 | limit | 0 |
| s3 | reclarity | equal | 75385 | 98311 | 3 | ok | 0 |

## Electron ASAR (BLA protect --intensity bankrupt)

| seed | arm | correct | prep ms | bytes after | trap words | rea | rea exit |
|---|---|---|---|---|---|---|---|
| s1 | plain | equal | 0 | 24455163 | 48151 | limit | 1 |
| s1 | lasik | diff | 4925 | 24228063 | 48051 | limit | 1 |
| s1 | reclarity | equal | 24274 | 98960 | 3 | ok | 0 |
| s2 | plain | equal | 0 | 24455972 | 48146 | limit | 1 |
| s2 | lasik | diff | 5032 | 24227552 | 48052 | limit | 1 |
| s2 | reclarity | equal | 22829 | 98595 | 3 | ok | 0 |
| s3 | plain | equal | 0 | 24453666 | 48148 | limit | 1 |
| s3 | lasik | diff | 4931 | 24227905 | 48052 | limit | 1 |
| s3 | reclarity | equal | 23111 | 98805 | 3 | ok | 0 |

## Python source (BLA protect --intensity bankrupt)

| seed | arm | correct | prep ms | bytes after | trap words | rea | rea exit |
|---|---|---|---|---|---|---|---|
| s1 | plain | equal | 0 | 44352 | 49 | n/a | – |
| s1 | lasik | equal | 286 | 44352 | 49 | n/a | – |
| s1 | reclarity | equal | 744 | 1182 | 0 | n/a | – |
| s2 | plain | equal | 0 | 44720 | 55 | n/a | – |
| s2 | lasik | equal | 216 | 44720 | 55 | n/a | – |
| s2 | reclarity | equal | 762 | 1182 | 0 | n/a | – |
| s3 | plain | equal | 0 | 45108 | 41 | n/a | – |
| s3 | lasik | equal | 259 | 45108 | 41 | n/a | – |
| s3 | reclarity | equal | 717 | 1182 | 0 | n/a | – |

## Other formats (BLA fixture vs unhardened twin, byte equality)

| format | arm | result | ms |
|---|---|---|---|
| app.bla.evm | plain | unchanged | 0 |
| app.bla.evm | lasik | restored | 211 |
| app.bla.evm | reclarity | restored | 4 |
| app.bla.flutter.so | plain | unchanged | 0 |
| app.bla.flutter.so | lasik | changed | 259 |
| app.bla.flutter.so | reclarity | restored | 5 |
| app.bla.pcap | plain | unchanged | 0 |
| app.bla.pcap | lasik | restored | 241 |
| app.bla.pcap | reclarity | restored | 1 |
| app.bla.sqlite | plain | unchanged | 0 |
| app.bla.sqlite | lasik | changed | 247 |
| app.bla.sqlite | reclarity | restored | 12 |
| go.bla.elf | plain | unchanged | 0 |
| go.bla.elf | lasik | changed | 230 |
| go.bla.elf | reclarity | restored | 2 |
| ledger.bla.py | plain | unchanged | 0 |
| ledger.bla.py | lasik | changed | 288 |
| ledger.bla.py | reclarity | changed | 1011 |
| ledger.py312.bla.pyc | plain | unchanged | 0 |
| ledger.py312.bla.pyc | lasik | changed | 269 |
| ledger.py312.bla.pyc | reclarity | changed | 252 |
| ledger.py314.bla.pyc | plain | unchanged | 0 |
| ledger.py314.bla.pyc | lasik | changed | 231 |
| ledger.py314.bla.pyc | reclarity | changed | 95 |
| ledger.py37.bla.pyc | plain | unchanged | 0 |
| ledger.py37.bla.pyc | lasik | unchanged | 253 |
| ledger.py37.bla.pyc | reclarity | changed | 268 |
| tiny.bla.beam | plain | unchanged | 0 |
| tiny.bla.beam | lasik | restored | 230 |
| tiny.bla.beam | reclarity | restored | 3 |
| tiny.bla.gguf | plain | unchanged | 0 |
| tiny.bla.gguf | lasik | restored | 280 |
| tiny.bla.gguf | reclarity | restored | 5 |
| tiny.bla.safetensors | plain | unchanged | 0 |
| tiny.bla.safetensors | lasik | restored | 264 |
| tiny.bla.safetensors | reclarity | restored | 2 |
| tiny.bla.wasm | plain | unchanged | 0 |
| tiny.bla.wasm | lasik | restored | 249 |
| tiny.bla.wasm | reclarity | restored | 5 |
