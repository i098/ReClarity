# Measured test: BLA 3.6.1 protect/harden --intensity bankrupt, seeds s1-s3; arms plain / LASIK heal / ReClarity run; oracle = output of the unhardened program.

Date: 2026-12-09T17:40:59.815Z
Host: {"node":"v26.3.0","bun":"1.4.4","load1":33.15}
ReClarity: eae305e
LASIK: be5a1b1077dc86bb226d1e2ac3b78ba5b6f6825c
BLA: 3.6.1
REA: rea 6.10.1
REA per-run cap: 240s (killed beyond)

## JS app (BLA harden --intensity bankrupt)

| seed | arm | correct | prep ms | clean ms | rea ms | e2e ms | bytes after | trap words | rea | rea exit |
|---|---|---|---|---|---|---|---|---|---|---|
| s1 | plain | equal | 0 | – | 58759 | 58759 | 661520 | 152 | limit | 0 |
| s1 | lasik | diff | 8128 | – | 52260 | 60388 | 585227 | 85 | limit | 0 |
| s1 | reclarity | equal | 12985 | 1479 | – | 12985 | 97787 | 3 | ok | 0 |
| s2 | plain | equal | 0 | – | 57357 | 57357 | 662974 | 155 | limit | 0 |
| s2 | lasik | diff | 15240 | – | 54356 | 69596 | 581667 | 84 | limit | 0 |
| s2 | reclarity | equal | 13536 | 1467 | – | 13536 | 97549 | 3 | ok | 0 |
| s3 | plain | equal | 0 | – | 52954 | 52954 | 664753 | 148 | limit | 0 |
| s3 | lasik | diff | 7529 | – | 48851 | 56380 | 584197 | 83 | limit | 0 |
| s3 | reclarity | equal | 12365 | 1472 | – | 12365 | 98311 | 3 | ok | 0 |

## Electron ASAR (BLA protect --intensity bankrupt)

| seed | arm | correct | prep ms | clean ms | rea ms | e2e ms | bytes after | trap words | rea | rea exit |
|---|---|---|---|---|---|---|---|---|---|---|
| s1 | plain | equal | 0 | – | 1510 | 1510 | 24455163 | 48151 | limit | 1 |
| s1 | lasik | diff | 4515 | – | 1509 | 6024 | 24228063 | 48051 | limit | 1 |
| s1 | reclarity | equal | 17276 | 2053 | – | 17276 | 98960 | 3 | ok | 0 |
| s2 | plain | equal | 0 | – | 1510 | 1510 | 24455972 | 48146 | limit | 1 |
| s2 | lasik | diff | 4675 | – | 1509 | 6184 | 24227552 | 48052 | limit | 1 |
| s2 | reclarity | equal | 17141 | 2229 | – | 17141 | 98595 | 3 | ok | 0 |
| s3 | plain | equal | 0 | – | 1509 | 1509 | 24453666 | 48148 | limit | 1 |
| s3 | lasik | diff | 4723 | – | 1510 | 6233 | 24227905 | 48052 | limit | 1 |
| s3 | reclarity | equal | 17070 | 2233 | – | 17070 | 98805 | 3 | ok | 0 |

## Python source (BLA protect --intensity bankrupt)

| seed | arm | correct | prep ms | clean ms | rea ms | e2e ms | bytes after | trap words | rea | rea exit |
|---|---|---|---|---|---|---|---|---|---|---|
| s1 | plain | equal | 0 | – | – | 0 | 44352 | 49 | n/a | – |
| s1 | lasik | equal | 207 | – | – | 207 | 44352 | 49 | n/a | – |
| s1 | reclarity | equal | 613 | 613 | – | 613 | 1182 | 0 | n/a | – |
| s2 | plain | equal | 0 | – | – | 0 | 44720 | 55 | n/a | – |
| s2 | lasik | equal | 202 | – | – | 202 | 44720 | 55 | n/a | – |
| s2 | reclarity | equal | 650 | 650 | – | 650 | 1182 | 0 | n/a | – |
| s3 | plain | equal | 0 | – | – | 0 | 45108 | 41 | n/a | – |
| s3 | lasik | equal | 202 | – | – | 202 | 45108 | 41 | n/a | – |
| s3 | reclarity | equal | 641 | 641 | – | 641 | 1182 | 0 | n/a | – |

## Other formats (BLA fixture vs unhardened twin, byte equality)

| format | arm | result | ms |
|---|---|---|---|
| app.bla.evm | plain | unchanged | 0 |
| app.bla.evm | lasik | restored | 234 |
| app.bla.evm | reclarity | restored | 4 |
| app.bla.flutter.so | plain | unchanged | 0 |
| app.bla.flutter.so | lasik | changed | 207 |
| app.bla.flutter.so | reclarity | restored | 4 |
| app.bla.pcap | plain | unchanged | 0 |
| app.bla.pcap | lasik | restored | 204 |
| app.bla.pcap | reclarity | restored | 2 |
| app.bla.sqlite | plain | unchanged | 0 |
| app.bla.sqlite | lasik | changed | 204 |
| app.bla.sqlite | reclarity | restored | 5 |
| go.bla.elf | plain | unchanged | 0 |
| go.bla.elf | lasik | changed | 210 |
| go.bla.elf | reclarity | restored | 2 |
| ledger.bla.py | plain | unchanged | 0 |
| ledger.bla.py | lasik | changed | 245 |
| ledger.bla.py | reclarity | changed | 812 |
| ledger.py312.bla.pyc | plain | unchanged | 0 |
| ledger.py312.bla.pyc | lasik | changed | 205 |
| ledger.py312.bla.pyc | reclarity | changed | 245 |
| ledger.py314.bla.pyc | plain | unchanged | 0 |
| ledger.py314.bla.pyc | lasik | changed | 216 |
| ledger.py314.bla.pyc | reclarity | changed | 90 |
| ledger.py37.bla.pyc | plain | unchanged | 0 |
| ledger.py37.bla.pyc | lasik | unchanged | 203 |
| ledger.py37.bla.pyc | reclarity | changed | 271 |
| tiny.bla.beam | plain | unchanged | 0 |
| tiny.bla.beam | lasik | restored | 206 |
| tiny.bla.beam | reclarity | restored | 2 |
| tiny.bla.gguf | plain | unchanged | 0 |
| tiny.bla.gguf | lasik | restored | 257 |
| tiny.bla.gguf | reclarity | restored | 3 |
| tiny.bla.safetensors | plain | unchanged | 0 |
| tiny.bla.safetensors | lasik | restored | 376 |
| tiny.bla.safetensors | reclarity | restored | 4 |
| tiny.bla.wasm | plain | unchanged | 0 |
| tiny.bla.wasm | lasik | restored | 237 |
| tiny.bla.wasm | reclarity | restored | 9 |

## Matched re-run (same host, same day)

Old code: ASAR ReClarity e2e 19312 / 18767 / 19328 ms (load1 26). New code: 17276 / 17141 / 17070 ms (load1 33). Clean copies are byte-identical per seed (s1 98960 B, sha256 5ee9263566f3a33d98abba8992796eddc63165b5bc3b20731fe432a98ed91166).
