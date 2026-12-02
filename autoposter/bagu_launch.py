"""One-off Reel: Bagu launched as Ruko Zara's mascot (Instagram, 29 Nov 2026).
python3 bagu_launch.py check out.png | python3 bagu_launch.py out.mp4
Story: the logo comes alive -> "Milo Bagu" -> his faces (what each vote result does to him) -> his situations ->
"roz 7:30 PM, ek asli arzi" -> end card."""
import math, os, subprocess, sys
from PIL import Image, ImageDraw
from mascots import W, H, FPS, S, C, R, text, pop, out_back, clamp, confetti
from bagu_face import FACES, BASE, bagu
from bagu_props import pose, TINT, DEFAULT_TINT
from bagu_reel import face_track, shadow, use_theme
use_theme("dark")  # made on the dark page before 2 Dec; keep it that way if re-rendered

# The plain logo: no eyes, no brows, two thick pause bars in the middle of the bag. "awake" = same bars, eyes open.
_BARS = dict(L=[(-.22, -.78), (-.22, -.28), (-.22, .22)], R=[(.22, -.78), (.22, -.28), (.22, .22)], w=.27)
FACES["logo"] = {**BASE, **_BARS, "size": 0, "brow": 0}
FACES["awake"] = {**BASE, "L": [(-.2, -.38), (-.2, -.1), (-.2, .18)], "R": [(.2, -.38), (.2, -.1), (.2, .18)], "w": .2,
                  "size": 1, "brow": 1, "pupil": .8}  # bars shrink down to make room for the eyes


def end_card(img, d, t):  # same as the daily end card, but it opens on the plain logo instead of the angry face
    a = out_back(t / .5)
    f, pulse = face_track([(0, "logo"), (.8, "awake"), (1.4, "khush")], t)
    r = 110 * a
    if r > 2:
        shadow(d, 360, 400 + r * 1.42, r * .95)
        bagu(img, d, 360, 400, r, t, f, sx=1 + .06 * pulse, sy=1 - .06 * pulse)
    text(d, "Ruko Zara", 360, 700, 96, C["OR"], scale=pop(t, .2))
    text(d, "Khareedne se pehle", 360, 820, 54, C["WH"], 700, scale=pop(t, .4))
    text(d, "janta se pooch lo.", 360, 892, 54, C["WH"], 700, scale=pop(t, .4))
    text(d, "Free · link in bio", 360, 1030, 40, C["GR"], 600, scale=pop(t, .7))

DUR = 24.0
CX, CY, RAD = 360, 600, 150
FACE_SEG = [("arre", "Arre!", "Price dekh ke"), ("ghabraya", "Ghabraya", "Votes ka intezaar"),
            ("khush", "Khush", "Janta ne kaha Rehne de"), ("udaas", "Udaas", "Janta ne kaha Le le")]
SIT_SEG = [("sale", "Sale ka nasha"), ("shaadi", "Shaadi season"), ("raat", "Raat ke 2 baje"),
           ("kangaal", "Mahine ka aakhri hafta")]
F0, FS = 6.4, 1.5      # faces start, seconds each
S0, SS = 12.4, 1.2     # situations start, seconds each
T0 = S0 + SS * len(SIT_SEG)   # "roz 7:30" starts (17.2)
E0 = 20.6                     # end card


def blink_at(t, f, period=2.9):
    bt = t % period
    return math.sin(bt / .14 * math.pi) if bt < .14 and f["cheek"] < .5 and f.get("heart", 0) < .5 else 0.0


def draw_bagu(img, d, t, f, pulse=0.0, jump=0.0, blink=None):
    sx, sy = 1 + .07 * pulse, 1 - .07 * pulse + .015 * math.sin(t * 4)
    shadow(d, CX, CY + RAD * 1.41, RAD * (1 - .25 * clamp(jump / 60)))
    bagu(img, d, CX, CY - jump, RAD, t, f, blink_at(t, f) if blink is None else blink, sx, sy)


def scene(t):
    if t >= E0:
        img = Image.new("RGB", (W * S, H * S), C["BG"]); d = ImageDraw.Draw(img)
        end_card(img, d, t - E0); return img

    if S0 <= t < T0:  # situations, quick cuts on their own background
        i = int((t - S0) / SS); u = t - S0 - i * SS
        name, label = SIT_SEG[i]
        img = Image.new("RGB", (W * S, H * S), TINT.get(name, DEFAULT_TINT))
        img = pose(img, name, CX, CY + 20, RAD, t, intro=out_back(u / .3, 1.4) if u < .3 else 1)
        d = ImageDraw.Draw(img)
        text(d, "Bagu ke haalaat", 360, 200, 40, C["GR"], 800)
        text(d, label, 360, 1000, 76, C["OR"], 900, scale=pop(u, .05, .3))
        return img

    img = Image.new("RGB", (W * S, H * S), C["BG"]); d = ImageDraw.Draw(img)

    if t < 3.6:  # the logo comes alive
        f, pulse = face_track([(0, "logo"), (1.2, "awake"), (2.3, "khush")], t)  # eyes pop open, then the bars smile
        if 1.5 <= t < 2.3: f["look"] = ((-1, 0) if t < 1.85 else (1, 0))  # looks around
        blink = math.sin((t - 1.95) / .16 * math.pi) if 1.95 <= t < 2.11 else 0.0
        draw_bagu(img, d, t, f, pulse, blink=blink)
        text(d, "Ye sirf logo nahi hai.", 360, 230, 62, C["WH"], scale=pop(t, .3))
        return img

    if t < F0:  # name reveal
        u = t - 3.6
        f, pulse = face_track([(0, "khush"), (.15, "maza")], u)
        jump = 70 * max(0, math.sin(u * 6)) * (1 if u < 1.6 else 0)
        confetti(d, t, 3.65, stop=6.2)
        draw_bagu(img, d, t, f, pulse, jump)
        text(d, "Milo Bagu.", 360, 240, 104, C["OR"], scale=pop(u, .1))
        text(d, "Har kharche pe iski nazar hai.", 360, 1000, 46, C["WH"], 700, scale=pop(u, .7))
        return img

    if t < S0:  # faces: what each moment does to him
        track = [(F0 - .01, "maza")] + [(F0 + i * FS, n) for i, (n, _, _) in enumerate(FACE_SEG)]
        f, pulse = face_track(track, t)
        i = min(int((t - F0) / FS), len(FACE_SEG) - 1); u = t - F0 - i * FS
        _, a, b = FACE_SEG[i]
        dx = 5 * math.sin(t * 50) if FACE_SEG[i][0] == "ghabraya" else 0
        sx, sy = 1 + .07 * pulse, 1 - .07 * pulse + .015 * math.sin(t * 4)
        shadow(d, CX, CY + RAD * 1.41, RAD)
        bagu(img, d, CX + dx, CY, RAD, t, f, blink_at(t, f), sx, sy)
        text(d, "Bagu ke chehre", 360, 200, 40, C["GR"], 800)
        text(d, a, 360, 980, 84, C["OR"], 900, scale=pop(u, .05, .3))
        text(d, b, 360, 1045, 42, C["WH"], 700, scale=pop(u, .15, .3))
        return img

    # what he will do from now on
    u = t - T0
    f, pulse = face_track([(0, "sachmein"), (1.7, "khush")], u)
    draw_bagu(img, d, t, f, pulse)
    text(d, "Roz shaam 7:30", 360, 220, 76, C["OR"], scale=pop(u, .1))
    text(d, "Bagu ek asli arzi pe", 360, 290, 46, C["WH"], 700, scale=pop(u, .4))
    text(d, "react karega.", 360, 345, 46, C["WH"], 700, scale=pop(u, .4))
    if u >= 1.7: text(d, "Agli arzi tumhari?", 360, 1000, 66, C["OR"], scale=pop(u, 1.7))
    return img


CHECK_TS = [.8, 2.6, 4.4, 7.0, 9.6, 11.2, 12.8, 14.1, 15.3, 18.9, 21.0, 23.0]


def sheet(out):
    sh = Image.new("RGB", (244 * 6 - 4, 431 * 2 - 4))
    for i, x in enumerate(CHECK_TS):
        sh.paste(scene(x).resize((240, 427), Image.LANCZOS), ((i % 6) * 244, (i // 6) * 431))
    sh.save(out); print("check", out)


def render(out):
    tmp = out.replace(".mp4", ".tmp.mp4")
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                          "-r", str(FPS), "-i", "-", "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
                          "-shortest", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
                          "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", tmp], stdin=subprocess.PIPE)
    for i in range(int(DUR * FPS)):
        p.stdin.write(scene(i / FPS).resize((W, H), Image.LANCZOS).tobytes())
    p.stdin.close()
    if p.wait() == 0: os.replace(tmp, out); print("rendered", out)


if __name__ == "__main__":
    sheet(sys.argv[2]) if sys.argv[1] == "check" else render(sys.argv[1])
