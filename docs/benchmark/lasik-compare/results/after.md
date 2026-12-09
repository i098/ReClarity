# Measured test: BLA 3.6.1 protect/harden --intensity bankrupt, seeds s1-s3; arms plain / LASIK heal / ReClarity run; oracle = output of the unhardened program.

Date: 2026-12-09T12:21:06.916Z
Host: {"node":"v26.3.0","bun":"1.4.4","load1":45.87}
ReClarity: ab42889797294374e957764f7831d3bd8efe7bed
LASIK: be5a1b1077dc86bb226d1e2ac3b78ba5b6f6825c
BLA: 3.6.1
REA: rea 6.10.1
REA per-run cap: 240s (killed beyond)

## JS app (BLA harden --intensity bankrupt)

| seed | arm | correct | prep ms | clean ms | rea ms | e2e ms | bytes after | trap words | rea | rea exit |
|---|---|---|---|---|---|---|---|---|---|---|
| s1 | plain | equal | 0 | – | 77979 | 77979 | 661520 | 152 | limit | 0 |
| s1 | lasik | diff | 8824 | – | 95310 | 104134 | 585227 | 85 | limit | 0 |
| s1 | reclarity | equal | 19766 | 2588 | – | 19766 | 97787 | 3 | ok | 0 |
| s2 | plain | equal | 0 | – | 93382 | 93382 | 662974 | 155 | limit | 0 |
| s2 | lasik | diff | 12576 | – | 76211 | 88787 | 581667 | 84 | limit | 0 |
| s2 | reclarity | equal | 17694 | 2141 | – | 17694 | 97549 | 3 | ok | 0 |
| s3 | plain | equal | 0 | – | 89833 | 89833 | 664753 | 148 | limit | 0 |
| s3 | lasik | diff | 11645 | – | 86401 | 98046 | 584197 | 83 | limit | 0 |
| s3 | reclarity | equal | 18849 | 2310 | – | 18849 | 98311 | 3 | ok | 0 |

## Electron ASAR (BLA protect --intensity bankrupt)

| seed | arm | correct | prep ms | clean ms | rea ms | e2e ms | bytes after | trap words | rea | rea exit |
|---|---|---|---|---|---|---|---|---|---|---|
| s1 | plain | equal | 0 | – | 1927 | 1927 | 24455163 | 48151 | limit | 1 |
| s1 | lasik | diff | 6948 | – | 2213 | 9161 | 24228063 | 48051 | limit | 1 |
| s1 | reclarity | equal | 29467 | 3467 | – | 29467 | 98960 | 3 | ok | 0 |
| s2 | plain | equal | 0 | – | 1917 | 1917 | 24455972 | 48146 | limit | 1 |
| s2 | lasik | diff | 7284 | – | 2118 | 9402 | 24227552 | 48052 | limit | 1 |
| s2 | reclarity | equal | 28573 | 3289 | – | 28573 | 98595 | 3 | ok | 0 |
| s3 | plain | equal | 0 | – | 2113 | 2113 | 24453666 | 48148 | limit | 1 |
| s3 | lasik | diff | 7325 | – | 2114 | 9439 | 24227905 | 48052 | limit | 1 |
| s3 | reclarity | equal | 32706 | 3050 | – | 32706 | 98805 | 3 | ok | 0 |

## Python source (BLA protect --intensity bankrupt)

| seed | arm | correct | prep ms | clean ms | rea ms | e2e ms | bytes after | trap words | rea | rea exit |
|---|---|---|---|---|---|---|---|---|---|---|
| s1 | plain | equal | 0 | – | – | 0 | 44352 | 49 | n/a | – |
| s1 | lasik | equal | 279 | – | – | 279 | 44352 | 49 | n/a | – |
| s1 | reclarity | equal | 833 | 833 | – | 833 | 1182 | 0 | n/a | – |
| s2 | plain | equal | 0 | – | – | 0 | 44720 | 55 | n/a | – |
| s2 | lasik | equal | 253 | – | – | 253 | 44720 | 55 | n/a | – |
| s2 | reclarity | equal | 917 | 917 | – | 917 | 1182 | 0 | n/a | – |
| s3 | plain | equal | 0 | – | – | 0 | 45108 | 41 | n/a | – |
| s3 | lasik | equal | 270 | – | – | 270 | 45108 | 41 | n/a | – |
| s3 | reclarity | equal | 789 | 789 | – | 789 | 1182 | 0 | n/a | – |

## Other formats (BLA fixture vs unhardened twin, byte equality)

| format | arm | result | ms |
|---|---|---|---|
| app.bla.evm | plain | unchanged | 0 |
| app.bla.evm | lasik | restored | 227 |
| app.bla.evm | reclarity | restored | 5 |
| app.bla.flutter.so | plain | unchanged | 0 |
| app.bla.flutter.so | lasik | changed | 310 |
| app.bla.flutter.so | reclarity | restored | 5 |
| app.bla.pcap | plain | unchanged | 0 |
| app.bla.pcap | lasik | restored | 318 |
| app.bla.pcap | reclarity | restored | 2 |
| app.bla.sqlite | plain | unchanged | 0 |
| app.bla.sqlite | lasik | changed | 293 |
| app.bla.sqlite | reclarity | restored | 9 |
| go.bla.elf | plain | unchanged | 0 |
| go.bla.elf | lasik | changed | 254 |
| go.bla.elf | reclarity | restored | 3 |
| ledger.bla.py | plain | unchanged | 0 |
| ledger.bla.py | lasik | changed | 291 |
| ledger.bla.py | reclarity | changed | 1047 |
| ledger.py312.bla.pyc | plain | unchanged | 0 |
| ledger.py312.bla.pyc | lasik | changed | 274 |
| ledger.py312.bla.pyc | reclarity | changed | 294 |
| ledger.py314.bla.pyc | plain | unchanged | 0 |
| ledger.py314.bla.pyc | lasik | changed | 263 |
| ledger.py314.bla.pyc | reclarity | changed | 101 |
| ledger.py37.bla.pyc | plain | unchanged | 0 |
| ledger.py37.bla.pyc | lasik | unchanged | 279 |
| ledger.py37.bla.pyc | reclarity | changed | 284 |
| tiny.bla.beam | plain | unchanged | 0 |
| tiny.bla.beam | lasik | restored | 284 |
| tiny.bla.beam | reclarity | restored | 3 |
| tiny.bla.gguf | plain | unchanged | 0 |
| tiny.bla.gguf | lasik | restored | 272 |
| tiny.bla.gguf | reclarity | restored | 4 |
| tiny.bla.safetensors | plain | unchanged | 0 |
| tiny.bla.safetensors | lasik | restored | 302 |
| tiny.bla.safetensors | reclarity | restored | 3 |
| tiny.bla.wasm | plain | unchanged | 0 |
| tiny.bla.wasm | lasik | restored | 273 |
| tiny.bla.wasm | reclarity | restored | 5 |
