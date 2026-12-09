# Measured test: BLA 3.6.1 protect/harden --intensity bankrupt, seeds s1-s3; arms plain / LASIK heal / ReClarity run; oracle = output of the unhardened program.

Date: 2026-12-09T11:41:28.442Z
Host: {"node":"v26.3.0","bun":"1.4.4","load1":65.7}
ReClarity: 5de0a4a45c6eb785414fae5a6d3775ff30eb33c6+dirty
LASIK: be5a1b1077dc86bb226d1e2ac3b78ba5b6f6825c
BLA: 3.6.1
REA: rea 6.10.1
REA per-run cap: 240s (killed beyond)

## JS app (BLA harden --intensity bankrupt)

| seed | arm | correct | prep ms | clean ms | rea ms | e2e ms | bytes after | trap words | rea | rea exit |
|---|---|---|---|---|---|---|---|---|---|---|
| s1 | plain | equal | 0 | – | 172652 | 172652 | 661520 | 152 | limit | 0 |
| s1 | lasik | diff | 10226 | – | 65450 | 75676 | 585227 | 85 | limit | 0 |
| s1 | reclarity | equal | 82010 | 1710 | – | 82010 | 97787 | 3 | ok | 0 |
| s2 | plain | equal | 0 | – | 54057 | 54057 | 662974 | 155 | limit | 0 |
| s2 | lasik | diff | 7894 | – | 54803 | 62697 | 581667 | 84 | limit | 0 |
| s2 | reclarity | equal | 105466 | 1677 | – | 105466 | 97549 | 3 | ok | 0 |
| s3 | plain | equal | 0 | – | 90424 | 90424 | 664753 | 148 | limit | 0 |
| s3 | lasik | diff | 9307 | – | 53754 | 63061 | 584197 | 83 | limit | 0 |
| s3 | reclarity | equal | 75787 | 1433 | – | 75787 | 98311 | 3 | ok | 0 |

## Electron ASAR (BLA protect --intensity bankrupt)

| seed | arm | correct | prep ms | clean ms | rea ms | e2e ms | bytes after | trap words | rea | rea exit |
|---|---|---|---|---|---|---|---|---|---|---|
| s1 | plain | equal | 0 | – | 1510 | 1510 | 24455163 | 48151 | limit | 1 |
| s1 | lasik | diff | 4521 | – | 1614 | 6135 | 24228063 | 48051 | limit | 1 |
| s1 | reclarity | equal | 58617 | 2209 | – | 58617 | 98960 | 3 | ok | 0 |
| s2 | plain | equal | 0 | – | 1511 | 1511 | 24455972 | 48146 | limit | 1 |
| s2 | lasik | diff | 4508 | – | 1509 | 6017 | 24227552 | 48052 | limit | 1 |
| s2 | reclarity | equal | 21561 | 1948 | – | 21561 | 98595 | 3 | ok | 0 |
| s3 | plain | equal | 0 | – | 1511 | 1511 | 24453666 | 48148 | limit | 1 |
| s3 | lasik | diff | 4606 | – | 1509 | 6115 | 24227905 | 48052 | limit | 1 |
| s3 | reclarity | equal | 26055 | 3082 | – | 26055 | 98805 | 3 | ok | 0 |

## Python source (BLA protect --intensity bankrupt)

| seed | arm | correct | prep ms | clean ms | rea ms | e2e ms | bytes after | trap words | rea | rea exit |
|---|---|---|---|---|---|---|---|---|---|---|
| s1 | plain | equal | 0 | – | – | 0 | 44352 | 49 | n/a | – |
| s1 | lasik | equal | 213 | – | – | 213 | 44352 | 49 | n/a | – |
| s1 | reclarity | equal | 875 | 875 | – | 875 | 1182 | 0 | n/a | – |
| s2 | plain | equal | 0 | – | – | 0 | 44720 | 55 | n/a | – |
| s2 | lasik | equal | 206 | – | – | 206 | 44720 | 55 | n/a | – |
| s2 | reclarity | equal | 751 | 751 | – | 751 | 1182 | 0 | n/a | – |
| s3 | plain | equal | 0 | – | – | 0 | 45108 | 41 | n/a | – |
| s3 | lasik | equal | 271 | – | – | 271 | 45108 | 41 | n/a | – |
| s3 | reclarity | equal | 734 | 734 | – | 734 | 1182 | 0 | n/a | – |

## Other formats (BLA fixture vs unhardened twin, byte equality)

| format | arm | result | ms |
|---|---|---|---|
| app.bla.evm | plain | unchanged | 0 |
| app.bla.evm | lasik | restored | 388 |
| app.bla.evm | reclarity | restored | 11 |
| app.bla.flutter.so | plain | unchanged | 0 |
| app.bla.flutter.so | lasik | changed | 492 |
| app.bla.flutter.so | reclarity | restored | 9 |
| app.bla.pcap | plain | unchanged | 0 |
| app.bla.pcap | lasik | restored | 420 |
| app.bla.pcap | reclarity | restored | 4 |
| app.bla.sqlite | plain | unchanged | 0 |
| app.bla.sqlite | lasik | changed | 384 |
| app.bla.sqlite | reclarity | restored | 14 |
| go.bla.elf | plain | unchanged | 0 |
| go.bla.elf | lasik | changed | 513 |
| go.bla.elf | reclarity | restored | 4 |
| ledger.bla.py | plain | unchanged | 0 |
| ledger.bla.py | lasik | changed | 440 |
| ledger.bla.py | reclarity | changed | 2303 |
| ledger.py312.bla.pyc | plain | unchanged | 0 |
| ledger.py312.bla.pyc | lasik | changed | 418 |
| ledger.py312.bla.pyc | reclarity | changed | 490 |
| ledger.py314.bla.pyc | plain | unchanged | 0 |
| ledger.py314.bla.pyc | lasik | changed | 577 |
| ledger.py314.bla.pyc | reclarity | changed | 180 |
| ledger.py37.bla.pyc | plain | unchanged | 0 |
| ledger.py37.bla.pyc | lasik | unchanged | 387 |
| ledger.py37.bla.pyc | reclarity | changed | 547 |
| tiny.bla.beam | plain | unchanged | 0 |
| tiny.bla.beam | lasik | restored | 386 |
| tiny.bla.beam | reclarity | restored | 4 |
| tiny.bla.gguf | plain | unchanged | 0 |
| tiny.bla.gguf | lasik | restored | 523 |
| tiny.bla.gguf | reclarity | restored | 9 |
| tiny.bla.safetensors | plain | unchanged | 0 |
| tiny.bla.safetensors | lasik | restored | 497 |
| tiny.bla.safetensors | reclarity | restored | 5 |
| tiny.bla.wasm | plain | unchanged | 0 |
| tiny.bla.wasm | lasik | restored | 520 |
| tiny.bla.wasm | reclarity | restored | 13 |
