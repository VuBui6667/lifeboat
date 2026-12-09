"""Write test fixtures from real Bitcoin testnet4 data.

Usage: python3 scripts/gen_fixtures.py <headers.json>

Takes heights 161280..164289 from the given file ({"headers": [{"height", "header"}, ...]}, raw hex),
fetches 164290..164420 from mempool.space, and adds one real payment: testnet4 transaction
4f72bf…c65c (3,001 sats, block 164394) with its Merkle proof. Every header is re-hashed here, and
every link to its parent is checked, before it is written.
Standard library only.
"""
import hashlib, json, sys, urllib.request

API = "https://mempool.space/testnet4/api"
UA = {"User-Agent": "lifeboat-fixtures/0.1"}
LAST = 164420
PAY_TX = "4f72bfaa8ea249518a951c280cbc22dd06dfb04592cb5107c9bd81c90eeac65c"


def get(path):
    return urllib.request.urlopen(urllib.request.Request(API + path, headers=UA), timeout=30).read().decode()


def dsha(b):
    return hashlib.sha256(hashlib.sha256(b).digest()).digest()


headers = {h["height"]: h["header"] for h in json.load(open(sys.argv[1]))["headers"]}
saved = max(headers)
for h in range(saved + 1, LAST + 1):
    headers[h] = get(f"/block/{get(f'/block-height/{h}')}/header")
# The saved file may end on a branch testnet4 later reorganized away: replace its tail from the
# API until it links to the current chain.
h = saved
while bytes.fromhex(headers[h + 1])[4:36] != dsha(bytes.fromhex(headers[h])):
    headers[h] = get(f"/block/{get(f'/block-height/{h}')}/header")
    h -= 1

first = min(headers)
for h in range(first + 1, LAST + 1):
    assert bytes.fromhex(headers[h])[4:36] == dsha(bytes.fromhex(headers[h - 1])), f"broken link at {h}"

status = json.loads(get(f"/tx/{PAY_TX}/status"))
proof = json.loads(get(f"/tx/{PAY_TX}/merkle-proof"))
raw = get(f"/tx/{PAY_TX}/hex")
assert status["block_height"] == proof["block_height"] <= LAST

out = {
    "first": first,
    "headers": "0x" + "".join(headers[h] for h in range(first, LAST + 1)),
    "payment": {
        "txid": PAY_TX,
        "raw": "0x" + raw,
        "height": proof["block_height"],
        "index": proof["pos"],
        # Merkle siblings in internal byte order (mempool.space shows display order).
        "siblings": ["0x" + bytes.fromhex(s)[::-1].hex() for s in proof["merkle"]],
    },
}
path = "contracts/test/fixtures/testnet4.json"
json.dump(out, open(path, "w"), indent=1)
print(f"wrote {path}: heights {first}..{LAST}, payment at {proof['block_height']}")
