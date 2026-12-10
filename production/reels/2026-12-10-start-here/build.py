"""Editorial talking-head reel (the look since 2026-10-20): python -P build.py A

Copy production/reels/_TEMPLATE/editorial/ (build.py, make.sh, work/template.html) into the new reel, fill REEL
below from the transcript, then `bash make.sh A` (assemble -> cut-out -> build -> render -> glitch check).
Kit + rules: production/editing/reel-kit/editorial/README.md. Worked example: 2026-10-20-freeze-editorial/.

Words are the UPPERCASE tokens in work/edl_<V>.json. ("WORD", k) = the k-th time that word is said.
"""
import json
import os
import re
import shutil
import sys

sys.path.insert(0, "../../editing/reel-kit/editorial")
import cutout  # noqa: E402
import plan  # noqa: E402

# ---------------------------------------------------------------- fill this in per reel
REEL = {
    # per variant: the hook title (the speaker 2026-12-10): A "NOT TRAINING TO FIGHT", B "NEVER GOING TO FIGHT?", C "TRAIN. NEVER FIGHT."
    # lead = small lines on frame 0; word = the big word behind his head that flies forward when he SAYS `on`.
    # v3 (2026-12-11, reviewer team): the text now ADDS to what he says instead of repeating it (his own rule)
    "hooks": {
        "A": {"lead": ["YOU'LL PROBABLY NEVER"], "word": "FIGHT.", "on": ("FIGHT", 1), "until": ("MOST", 1)},
        "B": {"lead": ["NEVER FIGHTING. STILL GETTING"], "word": "PUNCHED", "on": ("PUNCHED", 1), "until": ("BECAUSE", 1)},   # reads as a sentence on mute
        "C": {"lead": ["PADS TO MY STOMACH:"], "word": "BURN.", "on": ("BURN", 1), "until": ("ONE", 1)},
    },
    # keywords, per occurrence: (segment, word, k-th time in that segment). Every other NEVER/FIGHT/BURN stays plain.
    "key_at": [("L12", "NEVER", 1), ("L12", "FIGHT", 1), ("L3", "UNCOMFORTABLE", 1), ("L45", "STOMACH", 1), ("L45", "SCARED", 1), ("L7", "NEVER", 1)],
    "show": {},                         # captions are the transcription, word for word
    "fx": {"NEVER": "impact", "FIGHT": "jab", "UNCOMFORTABLE": "freeze", "BURN": "impact"},   # each keyword moves like its meaning
    "card_word": "FOLLOW",              # the CTA card: from DROP to the end of the CTA segment
    "slam": ["BURN"],                   # "just let it BURN" is the quote card that slams
    "bed": None,                        # synthesised piano placeholder (no library music, the speaker 2026-12-04)
}
# ----------------------------------------------------------------

V = sys.argv[1] if len(sys.argv) > 1 else "A"
d = json.load(open(f"work/edl_{V}.json", encoding="utf-8"))
FG = f"assets/media/fg_{V}_full.webm"
SEG = {i: x["name"] for i, x in enumerate(d["segments"])}
LAST = len(d["segments"]) - 1
# Whisper puts a sliver of the next word into a cut: keep only the lead-in word(s) in the last (loop) segment, and
# drop the stuttered first "that," of "and that, that never left"
d["words"] = [w for w in d["words"] if not (w["seg"] == LAST and w["w"] not in ("HERE'S", "WHY", "SO", "BECAUSE", "HE", "WOULD", "SAY"))]
for i, w in enumerate(d["words"]):
    if SEG[w["seg"]] == "L7" and w["w"] == "THAT" and d["words"][i + 1]["w"] == "THAT":
        d["words"].pop(i)
        break
WORDS = d["words"]
for w in WORDS:
    w["o"] = w["w"]                      # spoken token, for the refs below


def W(ref):
    word, k = ref
    return [w for w in WORDS if w["o"] == word][k - 1]["s"]


def Wseg(seg, word, k=1):
    return [w for w in WORDS if SEG[w["seg"]].startswith(seg) and w["o"] == word][k - 1]["s"]


def seg_end(seg):
    return next(x["end"] for x in d["segments"] if x["name"].startswith(seg))


# keywords exactly where the speaker asked: rename every other occurrence of a keyed word out of the key set
KEYSET = {x[1] for x in REEL["key_at"]}
seen = {}
for w in WORDS:
    if w["o"] in KEYSET:
        k = seen[(w["seg"], w["o"])] = seen.get((w["seg"], w["o"]), 0) + 1
        if (SEG[w["seg"]].rstrip("c"), w["o"], k) not in REEL["key_at"]:
            w["w"] = w["o"] + "~"
SHOW = {**{x + "~": x.lower() for x in KEYSET}, **REEL["show"]}


hook = REEL["hooks"][V]
title_end = W(hook["until"]) - 0.06
swap = W(hook["on"]) - 0.02
lead_s = min(w["s"] for w in WORDS if w["seg"] == LAST)
# three white cards: the coach's quote (slams on BURN), "I show up ANYWAYS", and the CTA. The CTA card runs to the very
# last frame with the loop lead-in written on it (0.3-0.6 s of face after the card read as a glitch, the speaker 2026-12-11)
_l7 = [w for w in WORDS if SEG[w["seg"]] == "L7"]
_show = next(i for i, w in enumerate(_l7) if w["o"] == "SHOW")
_dont = [w["s"] for w in WORDS if SEG[w["seg"]].startswith("L45") and w["o"] == "DON'T"]     # A/B say the second half too: that stays on his face
cards = [(Wseg("L45", "HE") - 0.06, (_dont[0] if _dont else seg_end("L45")) - 0.08, "BURN"),
         (_l7[_show - 1]["s"] - 0.06, seg_end("L7") - 0.08, "ANYWAYS"),
         (W(("DROP", 1)) - 0.06, d["duration"], REEL["card_word"])]
head = lambda t: cutout.head_top(FG, t) or 660  # noqa: E731
# hook word: sized to fit, placed so his head hides ~40% of it until it flies forward
hook_size = min(360, int(825 / ((0.62 if hook["word"].isupper() else 0.45) * max(1, len(hook["word"])))))  # capitals are wider; 825 px so the 1.26x punch stays in frame
behind_top = min(head(t) for t in (0.0, swap / 2, swap)) - int(127 * hook_size / 360)


# ---- three openings that look different in frame 0 (STATUS 13: lookalike hooks compete). the speaker 2026-12-10: "stronger visual hook".
# A: pull-back from a tight punch-in on his face.  B: ringside footage with the big word already in place, then to him.
# C: a white typographic card (TRAIN. / NEVER / FIGHT.), then a whip to him.  Same words as the spoken hook, nothing new.
OPEN_CLIP = {"B": "pads", "C": "coach"}       # B and C open on ~1 s of his own pad work with the big word on it, then cut to him
def _clip_open():
    return {"html": ('<div id="open-b" class="clip" data-start="0" data-duration="1.05" data-track-index="9">' + hook["word"] + '</div>'
                     '<audio id="open-sfx" src="assets/sfx/ed/whoom.wav" data-start="0.85" data-duration="0.6" data-track-index="27" data-volume="0.4"></audio>'),
            "js": ('tl.set("#title .lead", { color: "#fff", textShadow: "0 2px 14px rgba(0,0,0,.7)" }, 0); tl.to("#open-b", { opacity: 0, filter: "blur(10px)", duration: 0.1 }, 0.95); '
                   'tl.set("#title .lead", { color: "#0B0B0D", textShadow: "0 0 16px rgba(255,255,255,.75)" }, 1.05);')}
OPENING = {
    "A": {"html": '<audio id="open-sfx" src="assets/sfx/ed/sub.wav" data-start="0" data-duration="1.4" data-track-index="27" data-volume="0.5"></audio>',
          "js": 'tl.fromTo("#cam", { scale: 1.3, transformOrigin: "50% 40%" }, { scale: 1, duration: 0.9, ease: "expo.out" }, 0); tl.set("#cam", { transformOrigin: "50% 50%" }, 1.0); tl.set("#behind", { opacity: 0 }, 0);'},
    "B": _clip_open(), "C": _clip_open(),
}
OPEN_CSS = """
#title .lead { color: #0B0B0D; text-shadow: 0 0 16px rgba(255,255,255,.75), 0 0 3px rgba(255,255,255,.6); }
#open-b { position: absolute; left: 0; right: 0; top: %dpx; z-index: 40; text-align: center; font-family: "Geist", sans-serif; font-weight: 800;
  font-size: %dpx; line-height: 0.8; letter-spacing: -0.065em; color: #E8112D; white-space: nowrap; text-shadow: 0 6px 18px rgba(0,0,0,.6); }
#open-c { position: absolute; inset: 0; z-index: 40; background: #fff; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 0; }
#open-c .ol { font-family: "Geist", sans-serif; font-weight: 800; font-size: 290px; line-height: 0.92; letter-spacing: -0.06em; }
#open-c .ob { color: #0B0B0D; } #open-c .or { color: #E8112D; }
""" % (behind_top, hook_size)

# cutaways: make_broll.py-style work/broll.json ({name: {start, dur}}, files assets/media/b_<name>.mp4), if the reel has any
# line 6: the speaker's own Muay Thai footage, corner stool only, no fighting, 1.1 s on "before my first fight"
# his own pad work in Thailand ("pads chaiya.MOV", Drive; iPhone HDR, tone-mapped to SDR), full screen, real speed
MID = "pads" if V == "C" else "coach"          # C already opened on the coach clip
broll = {MID: {"start": round(Wseg("L45", "ONE") - 0.12, 3), "dur": 1.2 if MID == "pads" else 1.8},     # "one of my first coaches in Thailand"
         "kick": {"start": round(Wseg("L7", "TO") - 0.12, 3), "dur": 1.3}}                                # "to this day, even if it doesn't feel good"
if V in OPEN_CLIP:
    broll["open_" + OPEN_CLIP[V]] = {"start": 0.0, "dur": 1.05}
# a small place tag slides in over the coach footage
TAG_T = broll[MID]["start"] + 0.25
TAG_HTML = (f'<div id="tag" class="clip" data-start="{TAG_T:.3f}" data-duration="{broll[MID]["dur"] - 0.3:.3f}" data-track-index="8">'
            '<span class="dot"></span>THAILAND</div>')
TAG_CSS = """
#tag { position: absolute; left: 70px; top: 1330px; z-index: 30; font-family: "Geist", sans-serif; font-weight: 700; font-size: 54px; letter-spacing: 0.08em;
  color: #fff; text-shadow: 0 2px 14px rgba(0,0,0,.65); display: flex; align-items: center; gap: 18px; }
#tag .dot { width: 18px; height: 18px; border-radius: 50%; background: #E8112D; display: inline-block; }
"""
TAG_JS = (f'tl.fromTo("#tag", {{ x: -60, opacity: 0, filter: "blur(8px)" }}, {{ x: 0, opacity: 1, filter: "blur(0px)", duration: 0.3, ease: "expo.out" }}, {TAG_T:.3f}); '
          f'tl.to("#tag", {{ opacity: 0, duration: 0.15 }}, {TAG_T + broll[MID]["dur"] - 0.5:.3f});')
broll_html, broll_spans = plan.broll_html(broll)
ed = plan.build(d, keys=set(REEL["key_at"][i][1] for i in range(len(REEL["key_at"]))), cards=cards, slam=set(REEL["slam"]), fx=REEL["fx"], fix=SHOW,
                hide=[(0, title_end)], title_end=title_end, back_top=lambda t: head(t) - 235, broll=broll_spans,
                **({"bed": "assets/media/bed" + os.path.splitext(REEL["bed"])[1]} if REEL.get("bed") else {}))
css, js = plan.install(".", bed_seconds=None if REEL.get("bed") else d["duration"] + 1)

# light wall (the START HERE look): white captions disappear on it, so captions are ink with a soft light halo,
# and stay white over b-roll footage
css += """
.ed-ph .ed-lead, .ed-ph .ed-tail { color: #0B0B0D; text-shadow: 0 0 16px rgba(255,255,255,.7), 0 0 3px rgba(255,255,255,.6); }
.ed-ph.ed-onbr .ed-lead, .ed-ph.ed-onbr .ed-tail { color: #fff; text-shadow: 0 2px 6px rgba(0,0,0,.9), 0 0 24px rgba(0,0,0,.75); }
"""
if REEL.get("bed"):
    os.makedirs("assets/media", exist_ok=True)
    shutil.copy(REEL["bed"], "assets/media/bed" + os.path.splitext(REEL["bed"])[1])

fill = {"ED_CSS": css, "ED_JS": js, "ED_HTML_CAPS": ed["caps"], "ED_HTML_CAPS_BACK": ed["caps_back"],
        "ED_HTML_CARDS": ed["cards"], "ED_AUDIO": ed["audio"], "ED_PLAN": ed["plan"], "ED_BROLL": broll_html,
        "AROLL": f"assets/media/aroll_{V}.mp4", "FG": FG, "DUR": f"{d['duration']:.3f}",
        "HOOK_LEAD": "".join(f'<span class="lead">{x}</span>' for x in hook["lead"]), "HOOK_WORD": hook["word"],
        "HOOK_SIZE": str(hook_size), "BEHIND_TOP": str(behind_top), "TITLE_END": f"{title_end:.3f}",
        "HEAD_SWAP": f"{swap:.3f}", "FRONT_DUR": f"{title_end - swap:.3f}", "HEAD_SFX": f"{swap - 0.09:.3f}",
        "CAP_TOP": "330", "BACK_TOP": "0",
        "OPEN_HTML": "<style>" + OPEN_CSS + TAG_CSS + ("#title .lead { font-size: 56px; }" if V == "B" else "") + "</style>" + OPENING[V]["html"] + TAG_HTML, "OPEN_JS": OPENING[V]["js"] + " " + TAG_JS}
_plan = json.loads(ed["plan"])
events = {"variant": V, "duration": d["duration"], "open": {"A": "zoom", "B": "clip", "C": "clip"}[V], "hook_punch": round(swap, 3), "title_end": round(title_end, 3),
          "cards": [{"t0": round(a, 3), "t1": round(b, 3), "word": kw, "slam": kw in REEL["slam"],
                     "key_t": next((w["s"] for c in _plan["cards"] if abs(c["t0"] - a) < 1e-3 for w in c["words"] if w.get("key")), None)} for a, b, kw in cards],
          "broll": broll, "keys": [{"t": w["s"], "fx": w.get("fx")} for ph in _plan["phrases"] for w in ph["words"] if w.get("key")],
          "segments": d["segments"]}
json.dump(events, open(f"work/events_{V}.json", "w", encoding="utf-8"), indent=1)
src = open("work/template.html", encoding="utf-8").read()
open("index.html", "w", encoding="utf-8").write(re.sub(r"\{\{(\w+)\}\}", lambda m: fill[m.group(1)], src))
print(f"{V}: index.html built, {d['duration']:.1f}s, {len(json.loads(ed['plan'])['phrases'])} phrases, {len(cards)} cards")
