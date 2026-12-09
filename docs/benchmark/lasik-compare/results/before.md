# Measured test: BLA 3.6.1 protect/harden --intensity bankrupt, seeds s1-s3; arms plain / LASIK heal / ReClarity run; oracle = output of the unhardened program.

Date: 2026-12-09T11:03:13.871Z
Host: {"node":"v26.3.0","bun":"1.4.4","load1":35.9}
ReClarity: c6656246055f80ac102e4066faf2f50e66f0b413+dirty
LASIK: be5a1b1077dc86bb226d1e2ac3b78ba5b6f6825c
BLA: 3.6.1
REA: rea 6.10.1
REA per-run cap: 240s (killed beyond)

## JS app (BLA harden --intensity bankrupt)

| seed | arm | correct | prep ms | bytes after | trap words | rea | rea exit |
|---|---|---|---|---|---|---|---|
| s1 | plain | equal | 0 | 661520 | 152 | limit | 0 |
| s1 | lasik | diff | 8548 | 585227 | 85 | limit | 0 |
| s1 | reclarity | equal | 82768 | 97787 | 3 | ok | 0 |
| s2 | plain | equal | 0 | 662974 | 155 | limit | 0 |
| s2 | lasik | diff | 7855 | 581667 | 84 | limit | 0 |
| s2 | reclarity | equal | 71954 | 97549 | 3 | ok | 0 |
| s3 | plain | equal | 0 | 664753 | 148 | limit | 0 |
| s3 | lasik | diff | 7759 | 584197 | 83 | limit | 0 |
| s3 | reclarity | equal | 84565 | 98311 | 3 | ok | 0 |

## Electron ASAR (BLA protect --intensity bankrupt)

| seed | arm | correct | prep ms | bytes after | trap words | rea | rea exit |
|---|---|---|---|---|---|---|---|
| s1 | plain | equal | 0 | 24455163 | 48151 | limit | 1 |
| s1 | lasik | diff | 5402 | 24228063 | 48051 | limit | 1 |
| s1 | reclarity | equal | 23290 | 98960 | 3 | ok | 0 |
| s2 | plain | equal | 0 | 24455972 | 48146 | limit | 1 |
| s2 | lasik | diff | 4538 | 24227552 | 48052 | limit | 1 |
| s2 | reclarity | equal | 24034 | 98595 | 3 | ok | 0 |
| s3 | plain | equal | 0 | 24453666 | 48148 | limit | 1 |
| s3 | lasik | diff | 7010 | 24227905 | 48052 | limit | 1 |
| s3 | reclarity | equal | 32314 | 98805 | 3 | ok | 0 |

## Python source (BLA protect --intensity bankrupt)

| seed | arm | correct | prep ms | bytes after | trap words | rea | rea exit |
|---|---|---|---|---|---|---|---|
| s1 | plain | equal | 0 | 44352 | 49 | n/a | – |
| s1 | lasik | equal | 352 | 44352 | 49 | n/a | – |
| s1 | reclarity | equal | 1099 | 1182 | 0 | n/a | – |
| s2 | plain | equal | 0 | 44720 | 55 | n/a | – |
| s2 | lasik | equal | 305 | 44720 | 55 | n/a | – |
| s2 | reclarity | equal | 878 | 1182 | 0 | n/a | – |
| s3 | plain | equal | 0 | 45108 | 41 | n/a | – |
| s3 | lasik | equal | 310 | 45108 | 41 | n/a | – |
| s3 | reclarity | equal | 809 | 1182 | 0 | n/a | – |

## Other formats (BLA fixture vs unhardened twin, byte equality)

| format | arm | result | ms |
|---|---|---|---|
| app.bla.evm | plain | unchanged | 0 |
| app.bla.evm | lasik | restored | 201 |
| app.bla.evm | reclarity | restored | 4 |
| app.bla.flutter.so | plain | unchanged | 0 |
| app.bla.flutter.so | lasik | changed | 219 |
| app.bla.flutter.so | reclarity | restored | 4 |
| app.bla.pcap | plain | unchanged | 0 |
| app.bla.pcap | lasik | restored | 210 |
| app.bla.pcap | reclarity | restored | 2 |
| app.bla.sqlite | plain | unchanged | 0 |
| app.bla.sqlite | lasik | changed | 270 |
| app.bla.sqlite | reclarity | restored | 10 |
| go.bla.elf | plain | unchanged | 0 |
| go.bla.elf | lasik | changed | 369 |
| go.bla.elf | reclarity | restored | 3 |
| ledger.bla.py | plain | unchanged | 0 |
| ledger.bla.py | lasik | changed | 264 |
| ledger.bla.py | reclarity | changed | 1066 |
| ledger.py312.bla.pyc | plain | unchanged | 0 |
| ledger.py312.bla.pyc | lasik | changed | 325 |
| ledger.py312.bla.pyc | reclarity | changed | 274 |
| ledger.py314.bla.pyc | plain | unchanged | 0 |
| ledger.py314.bla.pyc | lasik | changed | 360 |
| ledger.py314.bla.pyc | reclarity | changed | 98 |
| ledger.py37.bla.pyc | plain | unchanged | 0 |
| ledger.py37.bla.pyc | lasik | unchanged | 211 |
| ledger.py37.bla.pyc | reclarity | changed | 346 |
| tiny.bla.beam | plain | unchanged | 0 |
| tiny.bla.beam | lasik | restored | 295 |
| tiny.bla.beam | reclarity | restored | 12 |
| tiny.bla.gguf | plain | unchanged | 0 |
| tiny.bla.gguf | lasik | restored | 388 |
| tiny.bla.gguf | reclarity | restored | 4 |
| tiny.bla.safetensors | plain | unchanged | 0 |
| tiny.bla.safetensors | lasik | restored | 436 |
| tiny.bla.safetensors | reclarity | restored | 3 |
| tiny.bla.wasm | plain | unchanged | 0 |
| tiny.bla.wasm | lasik | restored | 328 |
| tiny.bla.wasm | reclarity | restored | 6 |
