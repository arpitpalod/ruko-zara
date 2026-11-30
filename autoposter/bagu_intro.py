"""Intro Reel: what Ruko Zara is, for a first-time viewer (30 Nov 2026). Uses the app's own words.
python3 bagu_intro.py check out.png | python3 bagu_intro.py out.mp4
Hook -> 1. Arzi daalo (the real form fields) -> 2. Janta vote karegi -> 3. Faisla tumhara -> free / name hidden /
vote on others -> end card."""
import math, os, subprocess, sys
from PIL import Image, ImageDraw
from mascots import W, H, FPS, S, C, R, text, pop, out_back, out_cubic, clamp
from bagu_face import bagu
from bagu_props import arms, pose
from bagu_reel import face_track, shadow
from bagu_launch import end_card
from bagu_ruko import P, SC, arzi_screen

DUR = 22.0
INK, SUB, GREEN, RED, GOLD, OR, WH = C["INK"], C["SUB"], C["GREEN"], C["RED"], C["GOLD"], C["OR"], C["WH"]
SCREEN_BG = (246, 242, 236)
T1, T2, T3, T4, TE = 3.0, 7.4, 11.4, 14.6, 18.6
FIELDS = [("Kya kharidna hai?", "Wireless headphones"), ("Kitne ka? (₹)", "14,999"),
          ("Kyun chahiye? (sach bolna)", "Purane wale toot gaye")]


def typed(s, t, t0, cps=22):
    return s[:max(0, min(len(s), int((t - t0) * cps)))]


def form_screen(d, t, oy):
    x0, y0, x1, y1 = SC
    d.rectangle(R(x0, y0 + oy, x1, y1 + oy), fill=SCREEN_BG)
    d.rectangle(R(x0, y0 + oy, x1, 254 + oy), fill=OR)
    text(d, "Nayi arzi", 360, 226 + oy, 34, WH, 900)
    for i, (lab, val) in enumerate(FIELDS):
        y = 300 + i * 150 + oy
        text(d, lab, 190, y, 26, SUB, 800, anchor="ls")
        d.rounded_rectangle(R(186, y + 16, 534, y + 86), radius=16 * S, fill=WH, outline=(226, 218, 208), width=2 * S)
        start = T1 + .5 + i * 1.05
        s = typed(val, t, start)
        if s: text(d, s, 206, y + 62, 32, INK, 800, anchor="ls", maxw=310)
        if start <= t < start + 1.05 and int(t * 4) % 2 == 0:  # blinking cursor
            cx = 206 + d.textlength(s, font=__import__("mascots").font(800, 32)) / S + 3
            d.rectangle(R(cx, y + 34, cx + 3, y + 70), fill=OR)
    press = 1 - .06 * max(0, math.sin(clamp((t - (T2 - .55)) / .3) * math.pi))
    bw, bh = 174 * press, 38 * press
    d.rounded_rectangle(R(360 - bw, 836 - bh + oy, 360 + bw, 836 + bh + oy), radius=22 * S, fill=OR)
    text(d, "Arzi bhejo", 360, 848 + oy, 36, WH, 900)


def buttons(d, t, oy, active):
    for k, (lab, col, x, hw) in enumerate((("Le le", RED, 258, 74), ("Rehne de", GREEN, 438, 98))):
        hit = active and int((t - T2) * 2.6) % 2 == k and (t - T2) % (1 / 2.6) < .18
        fill = col if hit else WH
        d.rounded_rectangle(R(x - hw, 700 + oy, x + hw, 770 + oy), radius=34 * S, fill=fill, outline=col, width=4 * S)
        text(d, lab, x, 746 + oy, 30, WH if hit else col, 900, maxw=2 * hw - 24)


def result_screen(d, t, oy):
    x0, y0, x1, y1 = SC
    d.rectangle(R(x0, y0 + oy, x1, y1 + oy), fill=SCREEN_BG)
    d.rectangle(R(x0, y0 + oy, x1, 254 + oy), fill=OR)
    text(d, "ruko zara", 360, 226 + oy, 36, WH, 900)
    d.rounded_rectangle(R(184, 272 + oy, 536, 560 + oy), radius=26 * S, fill=WH)
    text(d, "Wireless headphones · ₹14,999", 360, 322 + oy, 24, SUB, 800, maxw=320)
    text(d, "JANTA NE KAHA", 360, 392 + oy, 24, SUB, 800)
    text(d, "Rehne de", 360, 470 + oy, 76, GREEN, 900, scale=pop(t, T3 + .45, .4))
    text(d, "Kharida ya nahi?", 360, 620 + oy, 30, INK, 800)  # the app's own words
    for k, (lab, col) in enumerate((("Nahi kharida", GREEN), ("Kharid liya", OR))):
        x = 264 + k * 192
        d.rounded_rectangle(R(x - 90, 650 + oy, x + 90, 716 + oy), radius=32 * S, fill=WH, outline=col, width=4 * S)
        text(d, lab, x, 694 + oy, 28, col, 900, maxw=160)


def tick(d, x, y, s, col):
    d.ellipse(R(x - s, y - s, x + s, y + s), fill=col)
    d.line(R(x - s * .45, y + s * .02, x - s * .1, y + s * .38), fill=WH, width=int(s * .28 * S))
    d.line(R(x - s * .1, y + s * .38, x + s * .5, y - s * .35), fill=WH, width=int(s * .28 * S))


def step_title(d, t, n, label, t0):
    k = pop(t, t0, .4)
    d.ellipse(R(70, 62, 130, 122), fill=OR) if k > .5 else None
    if k > .5: text(d, str(n), 100, 106, 40, WH, 900)
    text(d, label, 150, 108, 60, WH, 900, anchor="ls", scale=k)


def scene(t):
    img = Image.new("RGB", (W * S, H * S), C["BG"]); d = ImageDraw.Draw(img)
    if t >= TE:
        end_card(img, d, t - TE); return img

    if t < T1:  # hook: Bagu thinking
        img = pose(img, "soch", 360, 620, 160, t, intro=out_back(t / .4, 1.4) if t < .4 else 1)
        d = ImageDraw.Draw(img)
        text(d, "Kuch khareedne ka", 360, 200, 64, WH, scale=pop(t, .3))
        text(d, "soch rahe ho?", 360, 278, 64, WH, scale=pop(t, .5))
        text(d, "Pehle janta se pooch lo.", 360, 1000, 52, OR, scale=pop(t, 1.4))
        return img

    # ---- the phone, from step 1 to step 3; slides off for the last bit
    py = 0 if t < T4 else -1300 * out_cubic((t - T4) / .5)
    enter = 0 if t >= T1 + .4 else (1 - out_cubic((t - T1) / .4)) * 900
    py += enter
    if py > -1250:
        d.rounded_rectangle(R(P[0], P[1] + py, P[2], P[3] + py), radius=56 * S, fill=(58, 52, 50))
        layer = Image.new("RGB", (W * S, H * S), SCREEN_BG); ld = ImageDraw.Draw(layer)
        if t < T2 + .5:
            sl = 0 if t < T2 else out_cubic((t - T2) / .5) * 800
            form_screen(ld, t, py - sl)
        if T2 <= t < T3 + .5:
            sl = 800 * (1 - out_cubic((t - T2) / .5)) if t < T2 + .5 else 0
            sl2 = 0 if t < T3 else out_cubic((t - T3) / .5) * 800
            v = t - T2 - .4
            arzi_screen(ld, t, py + sl - sl2, .62 * out_cubic(v / 2.6) if v > 0 else 0, .38 * out_cubic(v / 2.4) if v > 0 else 0)
            buttons(ld, t, py + sl - sl2, t < T3)
        if t >= T3:
            sl = 800 * (1 - out_cubic((t - T3) / .5)) if t < T3 + .5 else 0
            result_screen(ld, t, py + sl)
        mask = Image.new("L", (W * S, H * S), 0)
        ImageDraw.Draw(mask).rounded_rectangle(R(SC[0], SC[1] + py, SC[2], SC[3] + py), radius=44 * S, fill=255)
        img.paste(layer, (0, 0), mask)
        if T2 - .6 <= t < T2 - .1:  # tap on "Arzi bhejo"
            d.ellipse(R(410 - 34, 850 - 34, 410 + 34, 850 + 34), fill=(225, 216, 206))

    # ---- Bagu: small beside the phone during the steps, centre stage at the end
    if t < T4:
        track = [(T1, "sachmein"), (T2, "ghabraya"), (T3, "soch"), (T3 + 1.2, "khush")]
        f, pulse = face_track(track, t)
        r, cx, cy = 92, 590, 1000
        sx, sy = 1 + .07 * pulse, 1 - .07 * pulse + .015 * math.sin(t * 4)
        if T1 <= t < T2: f["look"] = (-1, -.6)
        if T2 <= t < T3: f["look"] = (-1, -.8)
        shadow(d, cx, cy + r * 1.41, r)
        g = bagu(img, d, cx, cy, r, t, f, 0.0, sx, sy)
        if T3 + 1.2 <= t:  # palms up: "your call"
            arms(d, g, cx, r, (-1.5, .25, -.25), (1.5, .25, -.25))
    else:
        u = t - T4
        f, pulse = face_track([(0, "khush"), (.6, "maza"), (1.4, "khush")], u)
        r = 92 + 58 * out_cubic(u / .5)
        cx, cy = 590 + (360 - 590) * out_cubic(u / .5), 1000 + (520 - 1000) * out_cubic(u / .5)
        shadow(d, cx, cy + r * 1.41, r)
        g = bagu(img, d, cx, cy, r, t, f, 0.0, 1 + .07 * pulse, 1 - .07 * pulse)
        for i, line in enumerate(("Free hai", "Asli naam kisi ko nahi dikhta", "Dusron ki arzi pe vote bhi karo")):
            k = pop(u, .4 + i * .35, .35)
            if k > .05:
                y = 830 + i * 76
                tick(d, 80, y - 15, 22 * min(k, 1.1), GREEN)
                text(d, line, 118, y, 42, WH, 800, anchor="ls", scale=min(k, 1.0), maxw=580)

    # ---- step titles
    if T1 <= t < T2: step_title(d, t, 1, "Arzi daalo", T1 + .1)
    elif T2 <= t < T3: step_title(d, t, 2, "Janta vote karegi", T2 + .1)
    elif T3 <= t < T4: step_title(d, t, 3, "Faisla tumhara", T3 + .1)
    return img


CHECK_TS = [1.8, 6.6, 8.8, 13.6, 17.0, 20.8]


def sheet(out):
    sh = Image.new("RGB", (244 * 6 - 4, 427))
    for i, x in enumerate(CHECK_TS):
        sh.paste(scene(x).resize((240, 427), Image.LANCZOS), (i * 244, 0))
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
