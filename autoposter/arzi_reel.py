"""Daily Reel in the app's own look (11 Dec, Arpit: "make the posts look better ... given the app ui change"; picked
the real swipe card, app dark, Hinglish words around an English app). One real, closed, OK-to-feature arzi:
  hook (Hinglish, 2 lines) over the phone showing the real deck card -> "Le le ya Rehne de?" while the finger leans
  the losing way, then drags to the winning side and its most-picked real reason -> the card goes -> verdict
  (% and side, "X mein se Y", Bagu reacting small) -> 2 closing lines from the arzi's own text -> end card.
python3 arzi_reel.py spec.json <frames_dir> out.mp4          python3 arzi_reel.py check spec.json <frames_dir> out.png
<frames_dir> comes from arzi_record.py (same spec). Spec keys: hook [2], votes_yes, votes_no, closing [2], arzi..."""
import json, math, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFilter
from mascots import W, H, FPS, S, R, text, pop, out_back, out_cubic, clamp, coins, confetti, font
from bagu_face import bagu
from bagu_reel import P, face_track, shadow, use_theme
from bagu_swipe import end_card, LANGS

use_theme("appdark")
PX, PY, PW = 84, 300, 552                 # the phone's screen on the 720x1280 page (the app is 390x844 points)
PH = round(PW * 844 / 390)
BEZ, RAD = 7, 44
FADE, END = .35, 3.4
_BG = {}


def page():
    """The dark page with a soft saffron glow behind the phone (made once)."""
    if "bg" not in _BG:
        g = Image.new("RGB", (W, H), P["BG"]); m = Image.new("L", (W, H), 0)
        ImageDraw.Draw(m).ellipse((60, 260, 660, 1000), fill=70)
        g.paste(Image.new("RGB", (W, H), P["ACC"]), (0, 0), m.filter(ImageFilter.GaussianBlur(150)))
        _BG["bg"] = g.resize((W * S, H * S), Image.BICUBIC)
    return _BG["bg"].copy()


class Take:
    def __init__(self, folder):
        self.folder = folder
        self.meta = json.load(open(os.path.join(folder, "meta.json")))["frames"]
        self.n = len(self.meta)
        self.start = {}
        for i, f in enumerate(self.meta):
            self.start.setdefault(f["beat"], i / FPS)
        self.mask = Image.new("L", (PW * S, PH * S), 0)
        ImageDraw.Draw(self.mask).rounded_rectangle([0, 0, PW * S - 1, PH * S - 1], radius=(RAD - BEZ) * S, fill=255)
        self._c = {}

    def shot(self, i):
        i = max(0, min(i, self.n - 1))
        if i not in self._c:
            self._c = {i: Image.open(os.path.join(self.folder, f"f{i:04d}.jpg")).convert("RGB").resize((PW * S, PH * S), Image.LANCZOS)}
        return self._c[i]


class Reel:
    def __init__(self, spec, take):
        self.spec, self.take = spec, take
        y, n = spec["votes_yes"], spec["votes_no"]
        self.y, self.n, self.total = y, n, y + n
        self.mood = "tie" if y == n else ("save" if n > y else "spend")
        self.pct = int(100 * max(y, n) / self.total + .5) if self.total else 0   # half up, like the app (5 of 8 = 63%)
        self.lead = .5                                   # the phone rises before the capture starts
        self.rel = self.lead + take.start["off"]         # the finger lets go
        self.ver = self.rel + .45                        # verdict
        self.clo = self.ver + 1.5                        # closing lines
        self.out = self.clo + 3.0                        # fade to the end card
        self.dur = self.out + FADE + END


def phone(img, d, take, i, rise):
    oy = (1 - rise) * 900
    d.rounded_rectangle(R(PX - BEZ, PY - BEZ + oy, PX + PW + BEZ, PY + PH + BEZ + oy), radius=RAD * S, fill=P["BEZEL"])
    img.paste(take.shot(i), (PX * S, int((PY + oy) * S)), take.mask)
    m = take.meta[max(0, min(i, take.n - 1))]
    near = [take.meta[j]["down"] for j in range(max(0, i - 3), min(take.n, i + 4))]
    a = sum(near) / len(near) if m["down"] or any(near) else 0
    if a > 0:  # the finger: a soft dot where the card is held
        x, y = PX + m["x"] * PW / 390, PY + oy + m["y"] * PH / 844
        dot = Image.new("RGBA", img.size, (0, 0, 0, 0)); dd = ImageDraw.Draw(dot)
        dd.ellipse(R(x - 25, y - 25, x + 25, y + 25), fill=(255, 255, 255, int(40 * a)), outline=(255, 255, 255, int(235 * a)), width=3 * S)
        img.paste(dot, (0, 0), dot)


def ask_line(d, t, y0):
    k = pop(t, 0, .35)
    if k <= .05: return
    parts = [("Le le", P["YES"]), ("  ya  ", P["TXT2"]), ("Rehne de?", P["NO"])]
    f_ = font(900, 58 * min(k, 1.05))
    x = 360 * S - sum(d.textlength(s_, font=f_) for s_, _ in parts) / 2
    for s_, col in parts:
        d.text((x, y0 * S), s_, font=f_, fill=col, anchor="ls"); x += d.textlength(s_, font=f_)


def verdict(img, d, rl, t):
    k = pop(t, rl.ver, .4)
    if k <= .02: return
    cy, h = 640, 300
    hh = h / 2 * min(k, 1.04)
    d.rounded_rectangle(R(60, cy - hh, 660, cy + hh), radius=36 * S, fill=P["CARD"], outline=P["LINE"], width=2 * S)
    if t < rl.ver + .2: return
    col = P["NO"] if rl.mood == "save" else P["YES"] if rl.mood == "spend" else P["ACC"]
    if rl.mood == "tie":
        text(d, "JANTA NE KAHA", 360, cy - 70, 28, P["SUB"], 800)
        text(d, f"Tie! {rl.y} vs {rl.n}", 360, cy + 40, 110, col, 900, scale=pop(t, rl.ver + .2))
    else:
        shown = round(rl.pct * out_cubic((t - rl.ver - .2) / .9))
        text(d, f"{shown}% ne kaha", 360, cy - 62, 40, P["TXT2"], 800)
        text(d, "REHNE DE" if rl.mood == "save" else "LE LE", 360, cy + 52, 118, col, 900, scale=pop(t, rl.ver + .35), maxw=560)
    won = max(rl.y, rl.n)
    kind = "votes asli" if rl.spec.get("example") else "asli arzi"   # example arzi: Ruko Zara's own, real votes
    sub = f"{rl.total} votes · {kind}" if rl.mood == "tie" else f"{rl.total} mein se {won} · {kind}"
    text(d, sub, 360, cy + 112, 30, P["SUB"], 700)
    # Bagu, small, on the card's top edge: happy (coins in) when Rehne de wins, sad when Le le wins, puzzled on a tie.
    a = out_back(clamp((t - rl.ver - .3) / .4))
    if a > .05:
        r, bx, by = 66 * a, 360, cy - hh - 66 * 1.05
        face = {"save": [(0, "sachmein"), (.5, "khush"), (1.1, "maza"), (2.4, "khush")],
                "spend": [(0, "sachmein"), (.5, "arre"), (1.0, "udaas")], "tie": [(0, "sachmein"), (.5, "uljhan")]}[rl.mood]
        f, pulse = face_track(face, t - rl.ver - .3)
        jump = 26 * max(0, math.sin((t - rl.ver) * 7)) if rl.mood == "save" and t < rl.clo + 1 else 0
        bagu(img, d, bx, by - jump, r, t, f, 0, 1 + .07 * pulse, 1 - .07 * pulse)
        if rl.mood == "save": coins(img, t, rl.ver + .8, rl.ver + 2.4, bx, by - r * 1.05 + 20, n=6, from_y=300)


def scene(rl, t):
    sp, take = rl.spec, rl.take
    img = page(); d = ImageDraw.Draw(img)
    if t >= rl.out + FADE:
        end_card(img, d, t - rl.out - FADE, LANGS["hinglish"]); return img
    i = int((t - rl.lead) * FPS)
    drop = clamp((t - rl.rel - .25) / .45) ** 2          # the phone falls away once the card has gone
    if drop < 1: phone(img, d, take, i, out_cubic(clamp(t / .6)) - drop * 1.1)
    ask_t = rl.lead + take.start["lean"] - .2
    if t < ask_t:
        text(d, sp["hook"][0], 360, 172, 70, P["TXT"], 900, scale=pop(t, .15), maxw=640)
        text(d, sp["hook"][1], 360, 248, 48, P["ACC"], 800, scale=pop(t, .9), maxw=640)
    elif t < rl.ver:
        text(d, "Tum kya kehte?", 360, 168, 40, P["TXT2"], 800, scale=pop(t, ask_t))
        ask_line(d, t - ask_t - .15, 246)
    else:
        text(d, sp["what"], 360, 230, 40, P["TXT2"], 800, scale=pop(t, rl.ver), maxw=620)
        verdict(img, d, rl, t)
        d = ImageDraw.Draw(img)
        if t >= rl.clo:
            text(d, sp["closing"][0], 360, 900, 56, P["ACC"], 900, scale=pop(t, rl.clo), maxw=620)
            text(d, sp["closing"][1], 360, 962, 40, P["TXT"], 700, scale=pop(t, rl.clo + .45), maxw=620)
    if sp.get("example"):  # Ruko Zara's own example arzi: said on screen the whole time, votes are real
        f_ = font(800, 24); lab = "EXAMPLE ARZI · VOTES ASLI"; w = d.textlength(lab, font=f_) / S + 36
        d.rounded_rectangle(R(360 - w / 2, 78, 360 + w / 2, 114), radius=18 * S, outline=P["ACC"], width=2 * S)
        d.text((360 * S, 104 * S), lab, font=f_, fill=P["ACC"], anchor="ms")
    if t > rl.out:
        img = Image.blend(img, Image.new("RGB", img.size, P["BG"]), clamp((t - rl.out) / FADE))
    return img


def checks(rl):
    return [1.2, 2.6, rl.lead + rl.take.start["lean"] + .6, rl.rel - .3, rl.ver + .5, rl.ver + 1.3, rl.clo + 1.2, rl.out + FADE + 2.6]


def check_sheet(rl, out):
    sheet = Image.new("RGB", (364 * 4 - 4, 644 * 2 - 4))
    for n, t in enumerate(checks(rl)):
        sheet.paste(scene(rl, t).resize((360, 640), Image.LANCZOS), ((n % 4) * 364, (n // 4) * 644))
    sheet.save(out); print("check", out)


def render(rl, out):
    tmp = out.replace(".mp4", ".tmp.mp4")
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                          "-r", str(FPS), "-i", "-", "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
                          "-shortest", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
                          "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", tmp], stdin=subprocess.PIPE)
    for i in range(int(rl.dur * FPS)):
        p.stdin.write(scene(rl, i / FPS).resize((W, H), Image.LANCZOS).tobytes())
    p.stdin.close()
    if p.wait() == 0: os.replace(tmp, out); print("rendered", out, round(rl.dur, 2), "s")


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[0] == "check":
        check_sheet(Reel(json.load(open(a[1])), Take(a[2])), a[3])
    else:
        render(Reel(json.load(open(a[0])), Take(a[1])), a[2])
