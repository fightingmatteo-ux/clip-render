"""Editorial talking-head reel built from picked takes: python -P build.py A

tools/editor/apply_edit.py copies this to <reel>/build.py and writes work/reel.json next to work/edl_<V>.json (assemble.py).
reel.json:  key_at   [[take, TOKEN, k-th time in that take]]  keywords exactly where they were picked
            show     {TOKEN: displayed text}                  (captions are the transcription: leave empty)
            variants.<V>.hook  {lead:[..], word, on:[TOKEN,k], until:[TOKEN,k]}   on-screen hook; word flies forward on `on`
            variants.<V>.card  {word, from:[TOKEN,k]}                              white card on the CTA
            open.<V>   how the reel opens, so the variants look different in frame 0 (STATUS 13):
                         {"type":"zoom"}                          pull-back from a tight punch-in on his face
                         {"type":"ring"}                          1 s of b-roll (assets/media/b_ring.mp4) with the big word on it, then him
                         {"type":"card","lines":[{"t":"TOLD SOMEONE","c":"ink","px":120},{"t":"WEIRD.","c":"red","px":290}]}   white typographic card
            caption_ink  "dark" on a light wall (white captions vanish on it); b-roll phrases stay white
            broll    [{name, at:[TOKEN,k], dur, lead, only:["A"]}]   cutaways, clips at assets/media/b_<name>.mp4 (SDR bt709 only: HDR clips hide captions)
            cards    [{take, from: TOKEN (default: the take's first word), word: KEYWORD, slam}]   white quote cards on a take, in every variant that has it
            fx       {TOKEN: effect}   keyword effects (plan.FX names)
            open.<V> may also be {"type":"clip","name":"kick"}: ~1 s of assets/media/b_open_<name>.mp4 with the big word on it, then him
Worked example: production/reels/2026-12-10-start-here/build.py.
"""
import json
import os
import re
import sys

sys.path.insert(0, "../../editing/reel-kit/editorial")
import cutout  # noqa: E402
import plan  # noqa: E402

V = sys.argv[1] if len(sys.argv) > 1 else "A"
REEL = json.load(open("work/reel.json", encoding="utf-8"))
VI = REEL["variants"].get(V, {})
d = json.load(open(f"work/edl_{V}.json", encoding="utf-8"))
FG = f"assets/media/fg_{V}_full.webm"
SEG = {i: x["name"] for i, x in enumerate(d["segments"])}
segspan = {i: (x["start"], x["end"]) for i, x in enumerate(d["segments"])}

# Whisper leaks a sliver of the neighbouring word into a cut: drop words that only just touch their segment
d["words"] = [w for w in d["words"] if w["e"] - segspan[w["seg"]][0] > 0.09 and segspan[w["seg"]][1] - w["s"] > 0.06]
for take, token, k in REEL.get("drop", []):        # a caption word Whisper placed in a take where it is not spoken
    hit = [w for w in d["words"] if SEG[w["seg"]] == take and w["w"] == token]
    if len(hit) >= k: d["words"].remove(hit[k - 1])
WORDS = d["words"]
for w in WORDS:
    w["o"] = w["w"]


def W(ref):
    word, k = ref
    return [w for w in WORDS if w["o"] == word][k - 1]["s"]


KEYS = REEL["key_at"]
KEYSET = {k[1] for k in KEYS}
seen = {}
for w in WORDS:
    if w["o"] in KEYSET:
        k = seen[(w["seg"], w["o"])] = seen.get((w["seg"], w["o"]), 0) + 1
        if [SEG[w["seg"]], w["o"], k] not in KEYS:
            w["w"] = w["o"] + "~"
SHOW = {**{x + "~": x.lower() for x in KEYSET}, **REEL.get("show", {})}

hook = VI.get("hook") or {"lead": [], "word": "", "on": None, "until": None}
title_end = (W(tuple(hook["until"])) - 0.06) if hook.get("until") else 0.0
swap = (W(tuple(hook["on"])) - 0.02) if hook.get("on") and hook["word"] else 0.0
cards, slam = [], set()
segname = {x["name"]: x for x in d["segments"]}
for c in REEL.get("cards", []):                       # quote cards: from a word of a take to that take's end
    sg = segname.get(c["take"])
    if not sg: continue
    ws = [w for w in WORDS if SEG[w["seg"]] == c["take"]]
    first = next((w for w in ws if w["o"] == c["from"]), ws[0]) if c.get("from") else ws[0]
    cards.append((first["s"] - 0.06, sg["end"] - 0.08, c["word"]))
    if c.get("slam"): slam.add(c["word"])
if VI.get("card") and VI["card"].get("from"):         # the CTA card runs to the last frame and carries the loop lead-in
    cards.append((W(tuple(VI["card"]["from"])) - 0.06, d["duration"], VI["card"]["word"]))
cards.sort()
head = lambda t: cutout.head_top(FG, t) or 660  # noqa: E731
word = hook["word"]
hook_size = min(360, int(825 / ((0.62 if word.isupper() else 0.45) * max(1, len(word)))))  # capitals are wider; 825 px so the 1.26x punch stays in frame
behind_top = min(head(t) for t in (0.0, swap / 2, swap)) - int(127 * hook_size / 360)

broll = {}
for b in REEL.get("broll", []):
    if b.get("only") and V not in b["only"]: continue
    broll[b["name"]] = {"start": round(W(tuple(b["at"])) - b.get("lead", 0.12), 3), "dur": b.get("dur", 1.0)}

# ---- the opening (frame 0 must differ between variants)
op = (REEL.get("open") or {}).get(V, {"type": "none"})
OPEN_HTML, OPEN_JS = "", ""
OPEN_CSS = '#title .lead { color: #0B0B0D; text-shadow: 0 0 16px rgba(255,255,255,.75), 0 0 3px rgba(255,255,255,.6); }\n' if REEL.get("caption_ink") == "dark" else ""
sfx = lambda f, t, v: f'<audio id="open-sfx" src="assets/sfx/ed/{f}.wav" data-start="{t}" data-duration="1.4" data-track-index="27" data-volume="{v}"></audio>'
if op["type"] == "zoom":
    OPEN_HTML = sfx("sub", 0, 0.5)
    # gentle punch-in, and the big word stays hidden until it punches: zoomed, it ran into the lead line and off the frame edge
    OPEN_JS = 'tl.fromTo("#cam", { scale: 1.3, transformOrigin: "50% 40%" }, { scale: 1, duration: 0.9, ease: "expo.out" }, 0); tl.set("#cam", { transformOrigin: "50% 50%" }, 1.0); tl.set("#behind", { opacity: 0 }, 0);'
elif op["type"] in ("ring", "clip"):
    broll["ring" if op["type"] == "ring" else "open_" + op["name"]] = {"start": 0.0, "dur": 1.05}
    OPEN_HTML = f'<div id="open-b" class="clip" data-start="0" data-duration="1.05" data-track-index="9">{word}</div>' + sfx("whoom", 0.85, 0.4)
    OPEN_CSS += ('#open-b { position: absolute; left: 0; right: 0; top: %dpx; z-index: 40; text-align: center; font-family: "Geist", sans-serif; font-weight: 800; '
                 'font-size: %dpx; line-height: 0.8; letter-spacing: -0.065em; color: #E8112D; white-space: nowrap; text-shadow: 0 6px 18px rgba(0,0,0,.6); }\n' % (behind_top, hook_size))
    OPEN_JS = ('tl.set("#title .lead", { color: "#fff", textShadow: "0 2px 14px rgba(0,0,0,.6)" }, 0); tl.to("#open-b", { opacity: 0, filter: "blur(10px)", duration: 0.1 }, 0.95); '
               'tl.set("#title .lead", { color: "#0B0B0D", textShadow: "0 0 16px rgba(255,255,255,.75)" }, 1.05);')
elif op["type"] == "card":
    lines = "".join(f'<div class="ol {"ob" if l.get("c") == "ink" else "or"}" style="font-size:{l.get("px", 200)}px">{l["t"]}</div>' for l in op["lines"])
    OPEN_HTML = f'<div id="open-c" class="clip" data-start="0" data-duration="1.2" data-track-index="9">{lines}</div>' + sfx("whoom", 0.9, 0.4)
    OPEN_CSS += ('#open-c { position: absolute; inset: 0; z-index: 40; background: #fff; display: flex; flex-direction: column; justify-content: center; align-items: center; }\n'
                 '#open-c .ol { font-family: "Geist", sans-serif; font-weight: 800; line-height: 0.92; letter-spacing: -0.06em; white-space: nowrap; }\n'
                 '#open-c .ob { color: #0B0B0D; } #open-c .or { color: #E8112D; }\n')
    OPEN_JS = 'tl.fromTo("#open-c .ol", { scale: 1.04 }, { scale: 1, duration: 0.5, ease: "expo.out", stagger: 0.06 }, 0); tl.to("#open-c", { xPercent: -105, filter: "blur(22px)", duration: 0.17, ease: "power3.in" }, 1.0);'

broll_html, broll_spans = plan.broll_html(broll)
ed = plan.build(d, keys=KEYSET, cards=cards, slam=slam, fx=REEL.get("fx", {}), fix=SHOW,
                hide=[(0, title_end)] if title_end else [], title_end=title_end, back_top=lambda t: head(t) - 235, broll=broll_spans)
css, js = plan.install(".", bed_seconds=d["duration"] + 1)
if REEL.get("caption_ink") == "dark":   # white captions disappear on a light wall: ink with a soft light halo, white again over b-roll
    css += """
.ed-ph .ed-lead, .ed-ph .ed-tail { color: #0B0B0D; text-shadow: 0 0 16px rgba(255,255,255,.7), 0 0 3px rgba(255,255,255,.6); }
.ed-ph.ed-onbr .ed-lead, .ed-ph.ed-onbr .ed-tail { color: #fff; text-shadow: 0 2px 6px rgba(0,0,0,.9), 0 0 24px rgba(0,0,0,.75); }
"""

fill = {"ED_CSS": css, "ED_JS": js, "ED_HTML_CAPS": ed["caps"], "ED_HTML_CAPS_BACK": ed["caps_back"],
        "ED_HTML_CARDS": ed["cards"], "ED_AUDIO": ed["audio"], "ED_PLAN": ed["plan"], "ED_BROLL": broll_html,
        "AROLL": f"assets/media/aroll_{V}.mp4", "FG": FG, "DUR": f"{d['duration']:.3f}",
        "HOOK_LEAD": "".join(f'<span class="lead">{x}</span>' for x in hook["lead"]), "HOOK_WORD": word,
        "HOOK_SIZE": str(hook_size), "BEHIND_TOP": str(behind_top), "TITLE_END": f"{title_end:.3f}",
        "HEAD_SWAP": f"{swap:.3f}", "FRONT_DUR": f"{max(0.1, title_end - swap):.3f}", "HEAD_SFX": f"{max(0, swap - 0.09):.3f}",
        "CAP_TOP": "330", "BACK_TOP": "0", "OPEN_HTML": f"<style>{OPEN_CSS}</style>" + OPEN_HTML, "OPEN_JS": OPEN_JS}
_plan = json.loads(ed["plan"])   # every moment the sound design needs (reel-kit/editorial/sound_design.py)
events = {"variant": V, "duration": d["duration"], "open": op["type"], "hook_punch": round(swap, 3), "title_end": round(title_end, 3),
          "cards": [{"t0": round(a, 3), "t1": round(b, 3), "word": kw, "slam": kw in slam,
                     "key_t": next((w["s"] for c in _plan["cards"] if abs(c["t0"] - a) < 1e-3 for w in c["words"] if w.get("key")), None)} for a, b, kw in cards],
          "broll": broll, "keys": [{"t": w["s"], "fx": w.get("fx")} for ph in _plan["phrases"] for w in ph["words"] if w.get("key")],
          "segments": d["segments"]}
json.dump(events, open(f"work/events_{V}.json", "w", encoding="utf-8"), indent=1)
src = open("work/template.html", encoding="utf-8").read()
open("index.html", "w", encoding="utf-8").write(re.sub(r"\{\{(\w+)\}\}", lambda m: fill[m.group(1)], src))
print(f"{V}: index.html built, {d['duration']:.1f}s, {len(json.loads(ed['plan'])['phrases'])} phrases, {len(cards)} cards, open={op['type']}")
