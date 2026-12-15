"""Reel for the Chainsmokers arzi (11 Dec, Arpit: "be witty and assertive"). The vote is asked for in the comments,
because comments are what Instagram rewards; our Reels had 0 comments so far.
Hook (price, one night) | the live arzi card in the app's dark mode, inside a phone, Bagu talking | "Comment karo:
LE LE ya REHNE DE" | the usual end card.

python3 cs_reel.py <card.png> out.mp4        python3 cs_reel.py check <card.png> out.png
<card.png> is a 780x1688 screenshot of the deck card (local build, sample backend showing only this arzi, dark), with\nthe opinions panel painted over (AUTOPOSTER.md: opinions are hidden on the card in Reels)."""
import os, subprocess, sys
from PIL import Image, ImageDraw
from mascots import W, H, FPS, S, R, text, pop, out_back, clamp, font
from bagu_face import bagu
from bagu_reel import P, face_track, shadow, use_theme
from bagu_swipe import PX, PY, PW, PH, BEZ, RAD, BX, BY, BR, BUB, end_card, LANGS

T1, T2, T3, T4 = 2.6, 7.4, 7.4, 9.8            # hook | card | end card (the "Comment karo" scene was dropped 11 Dec:
# Instagram does not recommend posts that explicitly ask for comments)
LABEL = "EXAMPLE ARZI"   # the pill on top; "ASLI ARZI" for Arpit's own real arzi
SAY = [(T1, "Inhone decide kar liya hai.", "Bas blessing chahiye", "TXT", 38),
       (T1 + 2.5, "₹40,000. Ek raat.", "Tum kya bologe?", "ACC", 42)]


class Card:
    def __init__(self, path):
        self.img = Image.open(path).convert("RGB").resize((PW * S, PH * S), Image.LANCZOS)
        self.mask = Image.new("L", (PW * S, PH * S), 0)
        ImageDraw.Draw(self.mask).rounded_rectangle([0, 0, PW * S - 1, PH * S - 1], radius=(RAD - BEZ) * S, fill=255)


def hook(img, d, t):
    text(d, "₹40,000", 360, 540, 168, P["ACC"], 900, scale=pop(t, -.3, .4))
    text(d, "ek raat ke liye.", 360, 650, 66, P["TXT"], 800, scale=pop(t, .35))
    text(d, "The Chainsmokers  ·  Sunburn Mumbai  ·  18 Dec", 360, 770, 34, P["TXT2"], 700, scale=pop(t, 1.1))
    f, pulse = face_track([(0, "ghabraya"), (1.5, "arre")], t)
    shadow(d, 360, 1080 + 92, 84)
    bagu(img, d, 360, 1000, 90, t, f, sx=1 + .07 * pulse, sy=1 - .07 * pulse)


def bubble(d, t):
    start, l1, l2, col, size = [s for s in SAY if t >= s[0]][-1]
    since = t - start
    k = max(.05, pop(since, 0, .3)) if since < .3 else 1
    x0, y0, x1, y1 = BUB
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    w, h = (x1 - x0) * k, (y1 - y0) * k
    d.polygon(R(x0 + 4, cy - 16, x0 - 16, cy + 4, x0 + 4, cy + 16), fill=P["CARD"], outline=P["LINE"])
    d.rounded_rectangle(R(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2), radius=24 * S, fill=P["CARD"], outline=P["LINE"], width=2 * S)
    d.line(R(x0 + 1, cy - 12, x0 + 1, cy + 12), fill=P["CARD"], width=3 * S)
    if k > .6:
        text(d, l1, cx, cy - 12, 29, P["TXT2"], 600, maxw=x1 - x0 - 36)
        text(d, l2, cx, cy + 34, size, P[col], 900, maxw=x1 - x0 - 36)


def card_scene(img, d, card, t):
    up = (1 - out_back(clamp(t / .5), 1.2)) * 900       # the phone slides up from below
    py = PY + up
    d.rounded_rectangle(R(PX - BEZ - 3, py - BEZ + 8, PX + PW + BEZ + 3, py + PH + BEZ + 14), radius=(RAD + 4) * S, fill=P["SHADOW"])
    d.rounded_rectangle(R(PX - BEZ, py - BEZ, PX + PW + BEZ, py + PH + BEZ), radius=RAD * S, fill=P["BEZEL"])
    img.paste(card.img, (PX * S, int(py * S)), card.mask)
    d = ImageDraw.Draw(img)
    f, pulse = face_track([(0, "sachmein"), (1.0, "maza"), (2.5, "arre"), (3.6, "sachmein")], t)
    bagu(img, d, BX, BY + up, BR, t, f, sx=1 + .07 * pulse, sy=1 - .07 * pulse)
    if t > .45: bubble(d, T1 + t)


def ask(img, d, t):
    text(d, "Comment karo", 360, 400, 62, P["TXT2"], 800, scale=pop(t, 0))
    text(d, "LE LE", 360, 590, 168, P["YES"], 900, scale=pop(t, .25))
    text(d, "ya", 360, 690, 52, P["TXT2"], 700, scale=pop(t, .5))
    text(d, "REHNE DE", 360, 860, 140, P["NO"], 900, scale=pop(t, .7))
    f, pulse = face_track([(0, "sachmein"), (1.3, "khush")], t)
    shadow(d, 360, 1185 + 70, 62)
    bagu(img, d, 360, 1125, 66, t, f, sx=1 + .07 * pulse, sy=1 - .07 * pulse)


def scene(card, t):
    img = Image.new("RGB", (W * S, H * S), P["BG"]); d = ImageDraw.Draw(img)
    if t < T1: hook(img, d, t)
    elif t < T2: card_scene(img, d, card, t - T1)
    elif t < T3: ask(img, d, t - T2)
    else: end_card(img, d, t - T3, LANGS["hinglish"])
    if t < T3:  # Ruko Zara's own example arzi: said on screen until the end card, like arzi_reel.py
        d = ImageDraw.Draw(img); f_ = font(800, 24); lab = LABEL; w = d.textlength(lab, font=f_) / S + 36
        d.rounded_rectangle(R(360 - w / 2, 24, 360 + w / 2, 60), radius=18 * S, outline=P["ACC"], width=2 * S)
        d.text((360 * S, 50 * S), lab, font=f_, fill=P["ACC"], anchor="ms")
    return img


CHECKS = [0, .9, 2.0, T1 + .7, T1 + 2.0, T1 + 3.6, T2 + 1.6, T3 + 1.6]


def check_sheet(card, out):
    sheet = Image.new("RGB", (364 * 4 - 4, 644 * 2 - 4))
    for n, t in enumerate(CHECKS):
        sheet.paste(scene(card, t).resize((360, 640), Image.LANCZOS), ((n % 4) * 364, (n // 4) * 644))
    sheet.save(out); print("check", out)


def render(card, out):
    tmp = out.replace(".mp4", ".tmp.mp4")
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                          "-r", str(FPS), "-i", "-", "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
                          "-shortest", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
                          "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", tmp], stdin=subprocess.PIPE)
    for i in range(int(T4 * FPS)):
        p.stdin.write(scene(card, i / FPS).resize((W, H), Image.LANCZOS).tobytes())
    p.stdin.close()
    if p.wait() == 0: os.replace(tmp, out); print("rendered", out, T4, "s")


if __name__ == "__main__":
    use_theme("appdark")
    a = sys.argv[1:]
    if a[0] == "check": check_sheet(Card(a[1]), a[2])
    else: render(Card(a[0]), a[1])
