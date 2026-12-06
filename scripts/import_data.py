"""Normalize sg4e JSON and audit it against FM Castell Mods."""
import argparse
import collections
import html
import json
import re
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("upstream", type=Path)
parser.add_argument("castell_json", type=Path)
parser.add_argument("passwords_html", type=Path)
parser.add_argument("duelists_html", type=Path)
args = parser.parse_args()

def load(name):
    return json.loads((args.upstream / (name + ".json")).read_text())

def clean(value):
    return html.unescape(re.sub(r"<[^>]+>", "", value)).strip()

cards = [
    [c[k] for k in ("cardId", "cardName", "type", "attack", "defense",
                    "password", "starchipCost", "level")]
    for c in sorted(load("cardinfo"), key=lambda c: c["cardId"])
]
reference = json.loads(args.castell_json.read_text())
assert [c[0] for c in cards] == list(range(1, 723))
rows = re.findall(r"<tr>(.*?)</tr>", args.passwords_html.read_text(), re.S)
passwords = {}
for row in rows:
    cells = [clean(c) for c in re.findall(r"<td[^>]*>(.*?)</td>", row, re.S)]
    if len(cells) == 4 and cells[0].isdigit():
        passwords[int(cells[0])] = cells[2:]
assert len(passwords) == 722
for i, name, kind, atk, defense, code, cost, level in cards:
    assert (name, atk or 0, defense or 0) == tuple(reference[k][i-1] for k in "nad")
    raw_code, raw_cost = passwords[i]
    if code is None:
        assert not re.fullmatch(r"[0-9]{8}", raw_code), (i, raw_code)
    else:
        code = code.zfill(8)
        cards[i-1][5] = code
        assert re.fullmatch(r"[0-9]{8}", code) and code == raw_code, (i, code, raw_code)
        assert cost == int(raw_cost.replace(",", "")), (i, cost, raw_cost)

duelists = sorted([[d["duelistId"], d["duelist"]] for d in load("duelistinfo")])
assert len(duelists) == 39
ranks = {"SAPow": "S/A-POW", "BCD": "B/C/D", "SATec": "S/A-TEC"}
drops = sorted([
    [x["duelist"], list(ranks).index(x["poolType"]), x["cardId"], x["cardProbability"]]
    for x in load("droppool") if x["poolType"] in ranks
])
pool = collections.defaultdict(dict)
for duelist, rank, card, weight in drops:
    assert 1 <= card <= 722 and 0 < weight <= 2048
    assert card not in pool[duelist, rank]
    pool[duelist, rank][card] = weight
assert len(pool) == 117 and all(sum(weights.values()) == 2048 for weights in pool.values())
def slug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
names = {slug(name): ident for ident, name in duelists}
matched = set()
for p in sorted(args.duelists_html.glob("*.html")):
    key = p.stem
    if key.startswith("villager") and key[-1].isdigit() and key not in names:
        key = f"villager-{key[-1]}"
    ident = names[key]
    for heading, body in re.findall(r"<h[23][^>]*>(.*?)</h[23]>\s*.*?<table[^>]*>(.*?)</table>", p.read_text(), re.S):
        for rank, label in enumerate(ranks.values()):
            if label not in heading:
                continue
            weights = {}
            for row in re.findall(r"<tr>(.*?)</tr>", body, re.S):
                card = re.search(r"/guide/cards/(\d{3})-", row)
                weight = re.search(r"(\d+)/2048", row)
                if card and weight:
                    weights[int(card[1])] = int(weight[1])
            assert weights == pool[ident, rank], (p, label, len(weights))
            matched.add((ident, rank))

def triple(a, b, result):
    return (min(a, b), max(a, b), result)

upstream_fusions = {
    triple(x["material1"], x["material2"], x["result"]) for x in load("fusions")
}
fusions = {triple(*x) for x in reference["f"]}
assert len(fusions) == 25131 and fusions < upstream_fusions
assert len(upstream_fusions - fusions) == 15
assert len({(a, b) for a, b, _ in fusions}) == len(fusions)
assert all(1 <= card <= 722 for pair in fusions for card in pair)

data = dict(cards=cards, duelists=duelists, drops=drops, fusions=sorted(fusions), glitches=sorted(upstream_fusions - fusions),
            audit=dict(matchedDropPools=len(matched), excludedFusions=15))
target = Path(__file__).resolve().parents[1] / "public" / "data.json"
target.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")
print(f"722 cartas · {len(drops)} drops · {len(matched)}/117 tablas contrastadas · {len(fusions)} fusiones")
