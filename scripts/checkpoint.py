"""Pick a BtcRelay checkpoint from the live Bitcoin testnet4 chain.

Usage: python3 scripts/checkpoint.py [depth]

Takes the newest block at least `depth` (default 6) below the tip that carries the period's real
difficulty (not a min-difficulty block, which testnet4 reorganizes cheaply), and writes
contracts/deploy/checkpoint-testnet4.json with everything the BtcRelay constructor needs: the
header, its difficulty period's first timestamp and bits, and the 10 timestamps before it.
Every header is re-hashed and linked to its parent here. Standard library only.
"""
import hashlib, json, os, sys, urllib.request

API = "https://mempool.space/testnet4/api"
UA = {"User-Agent": "lifeboat-checkpoint/0.1"}
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "contracts", "deploy", "checkpoint-testnet4.json")


def get(path):
    return urllib.request.urlopen(urllib.request.Request(API + path, headers=UA), timeout=30).read().decode()


def header(h):
    return bytes.fromhex(get(f"/block/{get(f'/block-height/{h}')}/header"))


def dsha(b):
    return hashlib.sha256(hashlib.sha256(b).digest()).digest()


def le32(b, o):
    return int.from_bytes(b[o:o + 4], "little")


depth = int(sys.argv[1]) if len(sys.argv) > 1 else 6
tip = int(get("/blocks/tip/height"))
h = tip - depth
period_first = h - h % 2016
first = header(period_first)
period_bits = le32(first, 72)
while True:
    raw = header(h)
    if le32(raw, 72) == period_bits:
        break
    h -= 1
assert h > period_first, "no real-difficulty block in this period yet; try a smaller depth later"

prev = [header(x) for x in range(h - 10, h)]
for a, b in zip(prev + [raw], prev[1:] + [raw]):
    if a is not b:
        assert b[4:36] == dsha(a), "headers do not link"

os.makedirs(os.path.dirname(OUT), exist_ok=True)
cp = {
    "network": "testnet4",
    "height": h,
    "hash": dsha(raw)[::-1].hex(),
    "header": "0x" + raw.hex(),
    "periodStart": le32(first, 68),
    "periodBits": period_bits,
    "prevTimes": [le32(p, 68) for p in prev],
}
json.dump(cp, open(OUT, "w"), indent=1)
print(f"checkpoint {h} ({cp['hash']}), tip {tip}, period from {period_first}")
