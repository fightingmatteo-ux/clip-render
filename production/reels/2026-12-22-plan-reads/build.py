"""Plan reads, step 2: write index.html (one HyperFrames composition) for one read and one variant.
His take fills the frame from the first frame to the last and is never moved: the 3D visuals, the written hook and
the notes screenshots float on top of it (no split screen: "overlay it on top with a transparent background").

    python -P build.py <read> <variant>        e.g. build.py power-a B

Reads reads.json, work/words_<read>.json (prep_aroll.py) and work/template.html. Everything is timed from the words
he said: the hook visual runs over the loop words and the hook line, the second graphic over the explanation line,
each day's notes screenshot cuts in on "one", "two", "three", and the captions are his words in the order he said them.
"""
import html, json, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SPEC = json.loads((HERE / "reads.json").read_text(encoding="utf-8"))
GL_H, CAP_Y = 960, 1392                # height of the transparent 3D layer (top of the frame); caption centre
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
# Where things sit over the footage. His hair starts at y 437 and his forehead at about 650, so the wall above him and
# the top of his hair are free; his face never is. A hook is the written line plus its visual, three layouts:
#   tl  text top left, visual top right      tr  text top right, visual top left      tc  text across the top, visual under it
# Each entry: [x, floor y, px per metre] for a standing figure / the bench / the bar, plus mirror and label side.
LAYOUT = {
    "tl": {"stand": [850, 598, 190], "bench": [828, 600, 232], "barbell": [850, 560, 205], "mirror": False, "side": "l", "stamp": "sl"},
    "tr": {"stand": [230, 598, 190], "bench": [262, 600, 232], "barbell": [230, 560, 205], "mirror": True, "side": "r", "stamp": "sr"},
    "tc": {"stand": [905, 905, 232], "bench": [540, 640, 236], "barbell": [540, 560, 196], "mirror": False, "side": "l", "stamp": None,
           "chain": [850, 640, 166]},
}
KIND = {"bench": "bench", "barbell": "barbell"}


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
            grp = sent[i:i + n]       # shown without the full stop or comma that ends it: subtitles, not a transcript
            out.append({"t0": grp[0]["start"], "text": " ".join(x["text"] for x in grp),
                        "words": [[x["text"].rstrip(".,") if x is grp[-1] else x["text"], x["start"]] for x in grp]})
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
    dur = words[-1]["end"]                    # the read, then the loop words (prep_aroll.py)
    line_t = lambda n: next((w["start"] for w in words if w["line"] >= n), dur)
    word_t = lambda n, word: next(w["start"] for w in words if w["line"] == n and norm(w["text"]) == norm(word))
    hook = v["hook"]
    lay = LAYOUT[hook["pos"]]
    windows = []
    for sc in v.get("scenes", []):
        t0 = 0 if sc.get("from_start") else line_t(sc["line"])
        t1 = round(line_t(sc["line"] + 1) + sc.get("hold", 0), 3)      # hold: let the visual finish after the line's last word
        opts = dict(sc["opts"])
        marks = {}
        if "mark" in opts:
            marks["a"] = round(word_t(sc["line"], opts.pop("mark")) - t0, 3)
        if "labels" in opts:
            marks["a"], marks["b"] = (round(word_t(sc["line"], l[1]) - t0, 3) for l in opts["labels"][:2])
        # the explanation visual carries labels beside its joints: in the "tc" layout it goes top right, clear of his face
        opts["at"] = (lay["chain"] if sc["line"] == 2 and "chain" in lay else None) or lay.get(sc["scene"]) or lay[KIND.get(sc["scene"], "stand")]
        opts["mirror"], opts["side"] = lay["mirror"], lay["side"]
        if lay["stamp"]:
            opts["stamp"] = lay["stamp"]
        else:
            opts.pop("label", None)
        windows.append({"type": "scene", "t0": t0, "t1": t1, "scene": sc["scene"], "opts": opts, "marks": marks})
    days = [w for w in words if norm(w["text"]) in ("one", "two", "three") and w["line"] == 4]
    assert len(days) == 3, f"{rid}: the days line needs one, two, three; got {[w['text'] for w in days]}"
    ask = line_t(5)
    for i, w in enumerate(days):
        t1 = days[i + 1]["start"] if i < 2 else round(min(w["start"] + 1.0, ask + 0.25), 3)
        windows.append({"type": "note", "t0": w["start"], "t1": t1, "day": i})
    parts = [hook["text"].replace("|", " ")] if hook["pos"] == "tc" else hook["text"].split("|")
    longest = max(len(p.replace("*", "")) for p in parts)
    size = round(min(80 if hook["pos"] == "tc" else 86, (1000 if hook["pos"] == "tc" else 610) / ((0.6 if longest <= 21 else 0.67) * longest)))
    hook_html = "".join("<span>" + re.sub(r"\*(.+?)\*", r"<em>\1</em>", html.escape(p)) + "</span>" for p in parts)
    stamp_y = round(258 + len(parts) * size * 1.02 + 18)
    data = {"read": rid, "variant": var, "dur": dur, "glH": GL_H, "stampY": stamp_y, "windows": windows, "caps": phrases(words, dur)}
    notes = "\n".join(f'  <div class="notewrap"><img class="note" src="assets/notes/notes-{read["plan"]}-day{d}.png" alt="" /></div>' for d in (1, 2, 3))
    page = (HERE / "work/template.html").read_text(encoding="utf-8")
    for k, val in {"__READ__": rid, "__VARIANT__": var, "__DUR__": f"{dur:.3f}", "__GLH__": str(GL_H), "__NOTES__": notes,
                   "__CAPTOP__": str(CAP_Y - 55), "__HOOKSIZE__": str(size), "__HOOKPOS__": hook["pos"], "__HOOKHTML__": hook_html,
                   "__DATA__": json.dumps(data)}.items():
        page = page.replace(k, val)
    (HERE / "index.html").write_text(page, encoding="utf-8")
    (HERE / "work" / f"data_{rid}_{var}.json").write_text(json.dumps(data, indent=1), encoding="utf-8")
    print(f"{rid} {var}: {dur:.2f}s, hook '{hook['text']}' ({hook['pos']}), "
          + ", ".join(f"{w.get('scene', 'day ' + str(w.get('day', 0) + 1))} {w['t0']:.2f}-{w['t1']:.2f}" for w in windows))
    print("   captions: " + " / ".join(c["text"] for c in data["caps"]))


if __name__ == "__main__":
    main()
