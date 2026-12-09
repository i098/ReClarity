# Measured test: BLA 3.6.1 protect/harden --intensity bankrupt, seeds s1-s3; arms plain / LASIK heal / ReClarity run; oracle = output of the unhardened program.

Date: 2026-12-09T11:58:02.019Z
Host: {"node":"v26.3.0","bun":"1.4.4","load1":52.27}
ReClarity: 5de0a4a45c6eb785414fae5a6d3775ff30eb33c6+dirty
LASIK: be5a1b1077dc86bb226d1e2ac3b78ba5b6f6825c
BLA: 3.6.1
REA: rea 6.10.1
REA per-run cap: 240s (killed beyond)

## JS app (BLA harden --intensity bankrupt)

| seed | arm | correct | prep ms | clean ms | rea ms | e2e ms | bytes after | trap words | rea | rea exit |
|---|---|---|---|---|---|---|---|---|---|---|
| s1 | plain | equal | 0 | – | 52353 | 52353 | 661520 | 152 | limit | 0 |
| s1 | lasik | diff | 7760 | – | 56954 | 64714 | 585227 | 85 | limit | 0 |
| s1 | reclarity | equal | 93469 | 1566 | – | 93469 | 97787 | 3 | ok | 0 |
| s2 | plain | equal | 0 | – | 52654 | 52654 | 662974 | 155 | limit | 0 |
| s2 | lasik | diff | 7736 | – | 58155 | 65891 | 581667 | 84 | limit | 0 |
| s2 | reclarity | equal | 107456 | 1462 | – | 107456 | 97549 | 3 | ok | 0 |
| s3 | plain | equal | 0 | – | 56159 | 56159 | 664753 | 148 | limit | 0 |
| s3 | lasik | diff | 8067 | – | 52550 | 60617 | 584197 | 83 | limit | 0 |
| s3 | reclarity | equal | 74714 | 1489 | – | 74714 | 98311 | 3 | ok | 0 |

## Electron ASAR (BLA protect --intensity bankrupt)

| seed | arm | correct | prep ms | clean ms | rea ms | e2e ms | bytes after | trap words | rea | rea exit |
|---|---|---|---|---|---|---|---|---|---|---|
| s1 | plain | equal | 0 | – | 1509 | 1509 | 24455163 | 48151 | limit | 1 |
| s1 | lasik | diff | 4765 | – | 1811 | 6576 | 24228063 | 48051 | limit | 1 |
| s1 | reclarity | equal | 24880 | 2399 | – | 24880 | 98960 | 3 | ok | 0 |
| s2 | plain | equal | 0 | – | 1508 | 1508 | 24455972 | 48146 | limit | 1 |
| s2 | lasik | diff | 4748 | – | 1710 | 6458 | 24227552 | 48052 | limit | 1 |
| s2 | reclarity | equal | 22593 | 2445 | – | 22593 | 98595 | 3 | ok | 0 |
| s3 | plain | equal | 0 | – | 1611 | 1611 | 24453666 | 48148 | limit | 1 |
| s3 | lasik | diff | 4951 | – | 1810 | 6761 | 24227905 | 48052 | limit | 1 |
| s3 | reclarity | equal | 29645 | 2433 | – | 29645 | 98805 | 3 | ok | 0 |

## Python source (BLA protect --intensity bankrupt)

| seed | arm | correct | prep ms | clean ms | rea ms | e2e ms | bytes after | trap words | rea | rea exit |
|---|---|---|---|---|---|---|---|---|---|---|
| s1 | plain | equal | 0 | – | – | 0 | 44352 | 49 | n/a | – |
| s1 | lasik | equal | 225 | – | – | 225 | 44352 | 49 | n/a | – |
| s1 | reclarity | equal | 677 | 677 | – | 677 | 1182 | 0 | n/a | – |
| s2 | plain | equal | 0 | – | – | 0 | 44720 | 55 | n/a | – |
| s2 | lasik | equal | 245 | – | – | 245 | 44720 | 55 | n/a | – |
| s2 | reclarity | equal | 676 | 676 | – | 676 | 1182 | 0 | n/a | – |
| s3 | plain | equal | 0 | – | – | 0 | 45108 | 41 | n/a | – |
| s3 | lasik | equal | 260 | – | – | 260 | 45108 | 41 | n/a | – |
| s3 | reclarity | equal | 697 | 697 | – | 697 | 1182 | 0 | n/a | – |

## Other formats (BLA fixture vs unhardened twin, byte equality)

| format | arm | result | ms |
|---|---|---|---|
| app.bla.evm | plain | unchanged | 0 |
| app.bla.evm | lasik | restored | 188 |
| app.bla.evm | reclarity | restored | 3 |
| app.bla.flutter.so | plain | unchanged | 0 |
| app.bla.flutter.so | lasik | changed | 218 |
| app.bla.flutter.so | reclarity | restored | 5 |
| app.bla.pcap | plain | unchanged | 0 |
| app.bla.pcap | lasik | restored | 182 |
| app.bla.pcap | reclarity | restored | 2 |
| app.bla.sqlite | plain | unchanged | 0 |
| app.bla.sqlite | lasik | changed | 190 |
| app.bla.sqlite | reclarity | restored | 6 |
| go.bla.elf | plain | unchanged | 0 |
| go.bla.elf | lasik | changed | 185 |
| go.bla.elf | reclarity | restored | 2 |
| ledger.bla.py | plain | unchanged | 0 |
| ledger.bla.py | lasik | changed | 205 |
| ledger.bla.py | reclarity | changed | 835 |
| ledger.py312.bla.pyc | plain | unchanged | 0 |
| ledger.py312.bla.pyc | lasik | changed | 192 |
| ledger.py312.bla.pyc | reclarity | changed | 220 |
| ledger.py314.bla.pyc | plain | unchanged | 0 |
| ledger.py314.bla.pyc | lasik | changed | 203 |
| ledger.py314.bla.pyc | reclarity | changed | 73 |
| ledger.py37.bla.pyc | plain | unchanged | 0 |
| ledger.py37.bla.pyc | lasik | unchanged | 194 |
| ledger.py37.bla.pyc | reclarity | changed | 298 |
| tiny.bla.beam | plain | unchanged | 0 |
| tiny.bla.beam | lasik | restored | 226 |
| tiny.bla.beam | reclarity | restored | 2 |
| tiny.bla.gguf | plain | unchanged | 0 |
| tiny.bla.gguf | lasik | restored | 178 |
| tiny.bla.gguf | reclarity | restored | 3 |
| tiny.bla.safetensors | plain | unchanged | 0 |
| tiny.bla.safetensors | lasik | restored | 190 |
| tiny.bla.safetensors | reclarity | restored | 2 |
| tiny.bla.wasm | plain | unchanged | 0 |
| tiny.bla.wasm | lasik | restored | 178 |
| tiny.bla.wasm | reclarity | restored | 3 |
