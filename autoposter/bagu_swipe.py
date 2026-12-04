"""Reel in the app's own look (4 Dec, Arpit: "post one with the new ui"): the real app being swiped, inside a
phone, with Bagu standing on the phone and saying the app's own practice-card lines.

python3 bagu_swipe.py <frames_dir> out.mp4 [chai|appdark]      python3 bagu_swipe.py check <frames_dir> out.png [chai|appdark]

<frames_dir> comes from swipe_record.py: f0000.jpg... (780x1688, 30 fps) and meta.json (per frame x, y, down,
beat, x/y in the app's 390x844 points; which side each swipe went; Bagu's face after each; the language). It is a
frame-by-frame capture of a local build of the app (the built-in sample backend) whose deck was set to three of
the live example arzi. "appdark" is the page look for a take recorded in the app's dark mode.
Beats: a (first card) | b (first swipe) | c, d (second swipe) | e, f (third swipe, reason lower down) | g ("Ab
tumhari baari" card). Then the end card: Bagu, the app's "ruko zara" wordmark (Baloo 2), the line."""
import json, math, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont, ImageStat
from mascots import W, H, FPS, S, R, text, pop, out_back, clamp, font
from bagu_face import bagu
from bagu_reel import P, face_track, shadow, use_theme

HERE = os.path.dirname(os.path.abspath(__file__))
PX, PY, PW, PH = 120, 212, 480, 1039          # the phone's screen on the 720x1280 page
BEZ, RAD = 7, 44
BX, BY, BR = 152, 123, 58                      # Bagu, feet on the phone's top edge
BUB = (232, 76, 668, 190)                      # his speech bubble
# What Bagu says, by language: the practice card's own words (src/lib/i18n.tsx, learn.*), and the end card.
LANGS = {
    "hinglish": dict(a=("Log poochte hain:", "kya main ye khareedun?"), left=("Left khincho:", "Rehne de"),
                     right=("Right khincho:", "Le le"), f=("Khinchte hue", "wajah bhi chuno"),
                     g=("Ab tumhari baari.", "Apni arzi daalo"), tag=("Khareedne se pehle", "janta se pooch lo."),
                     ask=("Le le", "  ya  ", "Rehne de?")),
    "en": dict(a=("People ask:", "should I buy this?"), left=("Drag left:", "Skip it"), right=("Drag right:", "Buy it"),
               f=("While dragging,", "pick a reason too"), g=("Your turn.", "Post your own"),
               tag=("Ask the crowd", "before you buy."), ask=("Buy it", "  or  ", "Skip it?")),
}
SAY_FOR = {"a": "a", "b": "b", "b-off": "b", "c": "d", "d": "d", "d-off": "d", "e": "f", "f": "f", "f-off": "f", "g": "g"}
FADE, END = .35, 3.4


def wordmark(size):
    return ImageFont.truetype(os.path.join(HERE, "Baloo2-Wordmark.ttf"), int(size * S))


class Take:
    def __init__(self, folder):
        self.folder = folder
        m = json.load(open(os.path.join(folder, "meta.json")))
        if isinstance(m, list):  # the first take (4 Dec, light) was saved as a bare list of frames
            m = dict(frames=m, sides={"b": -1, "d": 1, "f": 1}, faces={"b": "khush", "b-off": "maza", "d": "dil", "e": "ghabraya", "f": "arre"})
        self.meta, fc = m["frames"], m["faces"]
        L = self.L = LANGS[m.get("lang", "hinglish")]
        side = lambda v: (*L["left"], "NO", 46) if v < 0 else (*L["right"], "YES", 46)
        self.say = {"a": (*L["a"], "TXT", 33), "b": side(m["sides"]["b"]), "d": side(m["sides"]["d"]),
                    "f": (*L["f"], "TXT", 36), "g": (*L["g"], "ACC", 36)}
        self.n = len(self.meta)
        self.dur = self.n / FPS
        self.start = {}
        for i, f in enumerate(self.meta):
            self.start.setdefault(f["beat"], i / FPS)
        self.mask = Image.new("L", (PW * S, PH * S), 0)
        ImageDraw.Draw(self.mask).rounded_rectangle([0, 0, PW * S - 1, PH * S - 1], radius=(RAD - BEZ) * S, fill=255)
        # Bagu's face: judging each new card, then the take's own face once a reason is picked.
        s = self.start
        self.faces = [(0, "sachmein"), (s["b"] + 1.15, fc["b"]), (s["b-off"], fc.get("b-off", fc["b"])), (s["c"], "sachmein"),
                      (s["d"] + 1.15, fc["d"]), (s["e"], fc.get("e", "sachmein")), (s["f"] + 1.0, fc["f"]), (s["g"], "khush")]

        # Right after a swipe the capture has 1-2 frames where the next card is still empty: hold the frame before.
        self.hold = {}
        for i, f in enumerate(self.meta):
            if f["beat"].endswith("-off") and i:
                card = Image.open(self.path(i)).convert("L").crop((80, 280, 700, 1200))
                if ImageStat.Stat(card).stddev[0] < 6: self.hold[i] = self.hold.get(i - 1, i - 1)

    def path(self, i):
        return os.path.join(self.folder, f"f{i:04d}.jpg")

    def shot(self, i):
        return Image.open(self.path(self.hold.get(i, i))).convert("RGB").resize((PW * S, PH * S), Image.LANCZOS)


def phone(img, d, take, i):
    d.rounded_rectangle(R(PX - BEZ - 3, PY - BEZ + 8, PX + PW + BEZ + 3, PY + PH + BEZ + 14), radius=(RAD + 4) * S, fill=P["SHADOW"])
    d.rounded_rectangle(R(PX - BEZ, PY - BEZ, PX + PW + BEZ, PY + PH + BEZ), radius=RAD * S, fill=P.get("BEZEL", P["INK"]))
    img.paste(take.shot(i), (PX * S, PY * S), take.mask)
    m = take.meta[i]
    # The finger: a soft dot where the card is held (fades in and out over 4 frames).
    near = [take.meta[j]["down"] for j in range(max(0, i - 3), min(take.n, i + 4))]
    a = sum(near) / len(near) if m["down"] or any(near) else 0
    if a > 0:
        x, y = PX + m["x"] * PW / 390, PY + m["y"] * PH / 844
        dot = Image.new("RGBA", img.size, (0, 0, 0, 0)); dd = ImageDraw.Draw(dot)
        dd.ellipse(R(x - 25, y - 25, x + 25, y + 25), fill=(*P.get("DOT", (35, 26, 22)), int(34 * a)), outline=(255, 255, 255, int(240 * a)), width=3 * S)
        img.paste(dot, (0, 0), dot)


def bubble(d, take, t, beat):
    key = SAY_FOR[beat]
    l1, l2, col, size = take.say[key]
    since = t - min(take.start[b] for b, k in SAY_FOR.items() if k == key and b in take.start)
    k = max(.05, pop(since, 0, .3)) if since < .3 and key != "a" else 1
    x0, y0, x1, y1 = BUB
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    w, h = (x1 - x0) * k, (y1 - y0) * k
    d.polygon(R(x0 + 4, cy - 16, x0 - 16, cy + 4, x0 + 4, cy + 16), fill=P["CARD"], outline=P["LINE"])
    d.rounded_rectangle(R(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2), radius=24 * S, fill=P["CARD"], outline=P["LINE"], width=2 * S)
    d.line(R(x0 + 1, cy - 12, x0 + 1, cy + 12), fill=P["CARD"], width=3 * S)  # join the tail to the bubble
    if k > .6:
        text(d, l1, cx, cy - 12, 29, P["TXT2"], 600, maxw=x1 - x0 - 36)
        text(d, l2, cx, cy + (36 if size > 40 else 31), size, P[col], 900, maxw=x1 - x0 - 36)


def end_card(img, d, t, L):
    f, pulse = face_track([(0, "logo"), (.7, "awake"), (1.25, "khush")], t)
    r = 110 * out_back(clamp(t / .45))
    if r > 2:
        shadow(d, 360, 400 + r * 1.42, r * .95)
        bagu(img, d, 360, 400, r, t, f, sx=1 + .06 * pulse, sy=1 - .06 * pulse)
    k = pop(t, .2)
    if k > .05:
        d.text((360 * S, 716 * S), "ruko zara", font=wordmark(112 * min(k, 1.06)), fill=P["TXT"], anchor="ms")
    text(d, L["tag"][0], 360, 826, 50, P["TXT2"], 700, scale=pop(t, .4))
    text(d, L["tag"][1], 360, 892, 50, P["TXT2"], 700, scale=pop(t, .4))
    k = pop(t, .7)
    if k > .05:
        parts = [(L["ask"][0], P["YES"]), (L["ask"][1], P["TXT2"]), (L["ask"][2], P["NO"])]
        f_ = font(900, 46 * min(k, 1.05))
        x = 360 * S - sum(d.textlength(s_, font=f_) for s_, _ in parts) / 2
        for s_, col in parts:
            d.text((x, 1020 * S), s_, font=f_, fill=col, anchor="ls"); x += d.textlength(s_, font=f_)


def scene(take, t):
    img = Image.new("RGB", (W * S, H * S), P["BG"]); d = ImageDraw.Draw(img)
    if t >= take.dur + FADE:
        end_card(img, d, t - take.dur - FADE, take.L); return img
    i = min(int(t * FPS), take.n - 1)
    phone(img, d, take, i)
    d = ImageDraw.Draw(img)
    f, pulse = face_track(take.faces, t)
    bagu(img, d, BX, BY, BR, t, f, sx=1 + .07 * pulse, sy=1 - .07 * pulse)
    bubble(d, take, t, take.meta[i]["beat"])
    if t > take.dur:  # fade to the page colour before the end card
        img = Image.blend(img, Image.new("RGB", img.size, P["BG"]), clamp((t - take.dur) / FADE))
    return img


def checks(take):
    s = take.start
    return [.8, s["b"] + 1.6, s["b-off"] + .2, s["d"] + 1.6, s["f"] + .75, s["f"] + 1.5, s["g"] + 1.2, take.dur + FADE + 2.6]


def check_sheet(take, out):
    sheet = Image.new("RGB", (364 * 4 - 4, 644 * 2 - 4))
    for n, t in enumerate(checks(take)):
        sheet.paste(scene(take, t).resize((360, 640), Image.LANCZOS), ((n % 4) * 364, (n // 4) * 644))
    sheet.save(out); print("check", out)


def render(take, out):
    dur = take.dur + FADE + END
    tmp = out.replace(".mp4", ".tmp.mp4")
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                          "-r", str(FPS), "-i", "-", "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
                          "-shortest", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
                          "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", tmp], stdin=subprocess.PIPE)
    for i in range(int(dur * FPS)):
        p.stdin.write(scene(take, i / FPS).resize((W, H), Image.LANCZOS).tobytes())
    p.stdin.close()
    if p.wait() == 0: os.replace(tmp, out); print("rendered", out, round(dur, 2), "s")


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[0] == "check":
        use_theme(a[3] if len(a) > 3 else "chai"); check_sheet(Take(a[1]), a[2])
    else:
        use_theme(a[2] if len(a) > 2 else "chai"); render(Take(a[0]), a[1])
