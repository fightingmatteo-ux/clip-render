"""Plan reads, step 2: write index.html (one HyperFrames composition) for one read and one variant.

    python -P build.py <read> <variant>        e.g. build.py power-a B

Reads reads.json, work/words_<read>.json (prep_aroll.py) and work/template.html. Everything is timed from the words
he said: the hook graphic runs over the loop words and the hook line, the second graphic over the explanation line,
each day's notes screenshot cuts in on "one", "two", "three", and the captions are his words in the order he said them.
"""
import html, json, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SPEC = json.loads((HERE / "reads.json").read_text(encoding="utf-8"))
PANEL, SHIFT, CAP_Y = 830, 380, 1392          # graphics panel height; how far the take moves down under it; caption centre
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
SHIFT_X = {"panel-left": 250, "panel-right": -250}
STAMP = {"panel-left": "sl", "panel-right": "sr"}
HOOK_SHIFT = {"bench": lambda dx: [dx * 0.98, 95], "barbell": lambda dx: [dx * 0.75, 195]}


def phrases(words, dur):
    """Captions: his words in order, a sentence at a time, each sentence split into even groups of at most 3 words."""
    sents, cur = [], []
    for i, w in enumerate(words):
        cur.append(w)
        nxt = words[i + 1] if i + 1 < len(words) else None
        if nxt is None or w["text"][-1] in ".,?!" or nxt["line"] != w["line"]:
            sents.append(cur)
            cur = []
    out = []
    for sent in sents:
        k = -(-len(sent) // 3)
        size, extra, i = len(sent) // k, len(sent) % k, 0
        for j in range(k):
            n = size + (1 if j < extra else 0)
            out.append({"t0": sent[i]["start"], "text": " ".join(x["text"] for x in sent[i:i + n])})
            i += n
    for a, b in zip(out, out[1:]):
        a["t1"] = b["t0"]
    out[-1]["t1"] = dur
    out[0]["t0"] = 0
    return out


def main():
    rid, var = sys.argv[1], sys.argv[2]
    read = next(r for r in SPEC["reads"] if r["id"] == rid)
    v = read["variants"][var]
    words = json.loads((HERE / "work" / f"words_{rid}.json").read_text(encoding="utf-8"))
    dur = round(read["shot"][1] - read["shot"][0], 3)
    line_t = lambda n: next((w["start"] for w in words if w["line"] >= n), dur)
    word_t = lambda n, word: next(w["start"] for w in words if w["line"] == n and norm(w["text"]) == norm(word))
    hook = v["hook"]
    windows = []
    for sc in v.get("scenes", []):
        t0 = 0 if sc.get("from_start") else line_t(sc["line"])
        t1 = line_t(sc["line"] + 1)
        opts = dict(sc["opts"])
        marks = {}
        if "mark" in opts:
            marks["a"] = round(word_t(sc["line"], opts.pop("mark")) - t0, 3)
        if "labels" in opts:
            marks["a"], marks["b"] = (round(word_t(sc["line"], l[1]) - t0, 3) for l in opts["labels"][:2])
        if sc["line"] == 1 and hook["pos"] in SHIFT_X:      # the hook graphic shares the panel with the written hook
            dx = SHIFT_X[hook["pos"]]
            opts["shift"] = HOOK_SHIFT.get(sc["scene"], lambda dx: [dx * (1.3 if opts.get("bag") else 1), 110])(dx)
            opts["stamp"] = STAMP[hook["pos"]]
        else:
            opts["shift"] = [0, 110]
        windows.append({"type": "scene", "t0": t0, "t1": t1, "scene": sc["scene"], "opts": opts, "marks": marks})
    days = [w for w in words if norm(w["text"]) in ("one", "two", "three") and w["line"] == 4]
    assert len(days) == 3, f"{rid}: the days line needs one, two, three; got {[w['text'] for w in days]}"
    ask = line_t(5)
    for i, w in enumerate(days):
        t1 = days[i + 1]["start"] if i < 2 else round(min(w["start"] + 1.0, ask + 0.25), 3)
        windows.append({"type": "note", "t0": w["start"], "t1": t1, "day": i})
    hook_t1 = dur if hook["pos"] == "top" else line_t(2)
    hook_html = "".join("<span>" + re.sub(r"\*(.+?)\*", r"<em>\1</em>", html.escape(part)) + "</span>" for part in hook["text"].split("|"))
    data = {"read": rid, "variant": var, "dur": dur, "panel": PANEL, "shift": SHIFT, "capY": CAP_Y, "windows": windows,
            "hook": {"pos": hook["pos"], "t0": 0, "t1": hook_t1}, "caps": phrases(words, dur)}
    notes = "\n".join(f'    <img class="note" src="assets/notes/notes-{read["plan"]}-day{d}.png" alt="" />' for d in (1, 2, 3))
    page = (HERE / "work/template.html").read_text(encoding="utf-8")
    for k, val in {"__READ__": rid, "__VARIANT__": var, "__DUR__": f"{dur:.3f}", "__PANEL__": str(PANEL), "__NOTES__": notes,
                   "__HOOKPOS__": hook["pos"], "__HOOKHTML__": hook_html, "__DATA__": json.dumps(data)}.items():
        page = page.replace(k, val)
    (HERE / "index.html").write_text(page, encoding="utf-8")
    (HERE / "work" / f"data_{rid}_{var}.json").write_text(json.dumps(data, indent=1), encoding="utf-8")
    print(f"{rid} {var}: {dur:.2f}s, hook '{hook['text']}' ({hook['pos']}), "
          + ", ".join(f"{w.get('scene', 'day ' + str(w.get('day', 0) + 1))} {w['t0']:.2f}-{w['t1']:.2f}" for w in windows))
    print("   captions: " + " / ".join(c["text"] for c in data["caps"]))


if __name__ == "__main__":
    main()
