"""Launch Reel for Bagu, told as a skit instead of a logo animation (30 Nov 2026).
python3 bagu_ruko.py check out.png | python3 bagu_ruko.py out.mp4

2 AM, a sale timer ticking, a thumb heading for BUY NOW -> Bagu jumps in front of the button: "RUKO!" (his pause-bar
face) -> "Pehle janta se pooch" -> the purchase becomes an arzi, votes come in -> REHNE DE stamp, coins into the bag ->
"Milo Bagu. Har 'Buy now' se pehle, ek 'Ruko!'" -> end card. A made-up example: no real request, no vote numbers."""
import math, os, random, subprocess, sys
from PIL import Image, ImageDraw
from mascots import W, H, FPS, S, C, R, text, pop, out_back, out_cubic, clamp, coins, confetti, paste_emoji, font
from bagu_face import FACES, bagu
from bagu_props import arms
from bagu_reel import face_track, shadow
from bagu_launch import end_card  # opens on the plain logo, then smiles

DUR = 20.5
P = (150, 160, 570, 950)            # phone outline
SC = (164, 174, 556, 936)           # screen
INK, SUB, GREEN, RED, GOLD, OR, WH = C["INK"], C["SUB"], C["GREEN"], C["RED"], C["GOLD"], C["OR"], C["WH"]
T_RUKO, T_POOCH, T_VOTE, T_STAMP, T_MILO, T_END = 2.3, 4.6, 7.2, 10.4, 13.6, 17.0


def shop_screen(d, img, t, oy):
    x0, y0, x1, y1 = SC
    d.rectangle(R(x0, y0, x1, y1), fill=(246, 242, 236))
    text(d, "2:07", x0 + 30, y0 + 36 + oy, 24, INK, 800, anchor="ls")
    text(d, "Cart", 360, y0 + 36 + oy, 26, INK, 800)
    d.rounded_rectangle(R(190, 230 + oy, 530, 510 + oy), radius=28 * S, fill=(230, 224, 216))
    paste_emoji(img, "🎧", 360, 372 + oy, 150)
    d.rounded_rectangle(R(204, 244 + oy, 424, 290 + oy), radius=12 * S, fill=RED)
    text(d, "40% OFF · sirf aaj", 314, 276 + oy, 24, WH, 800, maxw=210)
    text(d, "Wireless headphones", 192, 570 + oy, 36, INK, 800, anchor="ls", maxw=335)
    text(d, "₹14,999", 192, 628 + oy, 50, INK, 900, anchor="ls")
    left = max(0, 179 - int(t))  # the sale timer keeps ticking down
    text(d, f"Sale khatam: 00:{left // 60:02d}:{left % 60:02d}", 192, 676 + oy, 26, RED, 800, anchor="ls")
    d.rounded_rectangle(R(190, 800 + oy, 530, 880 + oy), radius=24 * S, fill=GOLD)
    text(d, "BUY NOW", 360, 854 + oy, 40, INK, 900)


def arzi_screen(d, t, oy, rehne, lele):
    x0, y0, x1, y1 = SC
    d.rectangle(R(x0, y0 + oy, x1, y1 + oy), fill=(246, 242, 236))
    d.rectangle(R(x0, y0 + oy, x1, 254 + oy), fill=OR)
    text(d, "ruko zara", 360, 226 + oy, 36, WH, 900)
    d.rounded_rectangle(R(184, 272 + oy, 536, 646 + oy), radius=26 * S, fill=WH)
    text(d, "NAYI ARZI", 206, 312 + oy, 22, SUB, 800, anchor="ls")
    text(d, "Wireless headphones", 206, 360 + oy, 34, INK, 900, anchor="ls", maxw=310)
    text(d, "₹14,999", 206, 414 + oy, 46, OR, 900, anchor="ls")
    text(d, "Le le ya Rehne de?", 206, 458 + oy, 28, SUB, 700, anchor="ls")
    for k, (lab, col, v) in enumerate((("Rehne de", GREEN, rehne), ("Le le", RED, lele))):
        y = 510 + k * 64 + oy
        text(d, lab, 206, y, 26, col, 800, anchor="ls")
        d.rounded_rectangle(R(206, y + 12, 514, y + 36), radius=12 * S, fill=(236, 230, 222))
        if v > .01: d.rounded_rectangle(R(206, y + 12, 206 + 308 * v, y + 36), radius=12 * S, fill=col)


def stamp(img, t):
    k = clamp((t - T_STAMP) / .28)
    sc = 2.4 - 1.4 * out_cubic(k)
    w, h = 330 * sc, 96 * sc
    tile = Image.new("RGBA", (int(w * S * 1.3), int(w * S * 1.3)), (0, 0, 0, 0)); td = ImageDraw.Draw(tile)
    cx, cy = tile.width / 2, tile.height / 2
    a = int(255 * min(1, k * 2.5))
    td.rounded_rectangle((cx - w * S / 2, cy - h * S / 2, cx + w * S / 2, cy + h * S / 2), radius=14 * S * sc,
                         outline=GREEN + (a,), width=int(9 * S * sc), fill=(255, 255, 255, int(a * .85)))
    td.text((cx, cy + 2 * S), "REHNE DE", font=font(900, 64 * sc), fill=GREEN + (a,), anchor="mm")
    tile = tile.rotate(9, resample=Image.BICUBIC)
    img.paste(tile, (int(360 * S - tile.width / 2), int(440 * S - tile.height / 2)), tile)


def burst(d, t, cx, cy):
    k = (t - T_RUKO) / .55
    if not 0 <= k <= 1: return
    for i in range(16):
        a = i / 16 * 2 * math.pi + .1
        r0, r1 = 170 + 260 * k, 230 + 330 * k
        col = GOLD if i % 2 else WH
        d.line(R(cx + r0 * math.cos(a), cy + r0 * math.sin(a), cx + r1 * math.cos(a), cy + r1 * math.sin(a)),
               fill=col, width=int(10 * (1 - k) * S) + 1)


def tap(d, t):  # the thumb's touch point heading for BUY NOW, then pulled back when Bagu jumps in
    if t < .9 or t > T_RUKO + .35: return
    if t < T_RUKO:
        k = out_cubic((t - .9) / (T_RUKO - .9))
        x, y = 640 + (390 - 640) * k, 1200 + (848 - 1200) * k
    else:
        k = (t - T_RUKO) / .35
        x, y = 390 + 300 * k, 848 + 400 * k
    for rr, col in ((46, (255, 255, 255)), (34, (210, 200, 190))):
        d.ellipse(R(x - rr, y - rr, x + rr, y + rr), fill=col)


def scene(t):
    if t >= T_END:
        img = Image.new("RGB", (W * S, H * S), C["BG"]); d = ImageDraw.Draw(img)
        end_card(img, d, t - T_END); return img

    img = Image.new("RGB", (W * S, H * S), C["BG"]); d = ImageDraw.Draw(img)

    # ---- the phone (slides off when Bagu is introduced)
    py = 0 if t < T_MILO else -1300 * out_cubic((t - T_MILO) / .5)
    if py > -1250:
        d.rounded_rectangle(R(P[0], P[1] + py, P[2], P[3] + py), radius=56 * S, fill=(58, 52, 50))
        layer = Image.new("RGB", (W * S, H * S), (246, 242, 236)); ld = ImageDraw.Draw(layer)
        if t < T_POOCH + .1:
            shop_screen(ld, layer, t, py)
        sl = 0 if t >= T_POOCH + .55 else (1 - out_cubic((t - T_POOCH - .1) / .45)) * 780
        if t >= T_POOCH + .1:
            if t < T_POOCH + .55: shop_screen(ld, layer, t, py - (780 - sl))
            rehne = .72 * out_cubic((t - T_VOTE - .3) / 2.4) if t > T_VOTE else 0
            lele = .28 * out_cubic((t - T_VOTE - .5) / 2.2) if t > T_VOTE else 0
            arzi_screen(ld, t, py + sl, rehne, lele)
        mask = Image.new("L", (W * S, H * S), 0)
        ImageDraw.Draw(mask).rounded_rectangle(R(SC[0], SC[1] + py, SC[2], SC[3] + py), radius=44 * S, fill=255)
        img.paste(layer, (0, 0), mask)
        if T_STAMP <= t < T_MILO + .5:
            stamp(img, t) if py == 0 else None
        tap(d, t)

    if t >= T_MILO: confetti(d, t, T_MILO + .2, stop=T_END)  # behind Bagu

    # ---- Bagu
    if t >= T_RUKO:
        u = t - T_RUKO
        track = [(0, "ruko"), (T_POOCH - T_RUKO, "sachmein"), (T_VOTE - T_RUKO, "ghabraya"),
                 (T_STAMP - T_RUKO + .15, "maza"), (T_MILO - T_RUKO, "khush")]
        f, pulse = face_track(track, u)
        r = 140 if t < T_MILO else 140 + 30 * out_cubic((t - T_MILO) / .5)
        rest = 845 if t < T_MILO else 845 + (640 - 845) * out_cubic((t - T_MILO) / .5)
        cy = 1500 + (rest - 1500) * out_back(u / .35, 1.3) if u < .35 else rest
        dx = 0
        if T_VOTE <= t < T_STAMP: f["look"] = (0, -1); dx = 4 * math.sin(t * 50)
        jump = 0
        if T_STAMP + .15 <= t < T_MILO: jump = 55 * max(0, math.sin((t - T_STAMP) * 7))
        if T_RUKO <= t < T_RUKO + .55: burst(d, t, 360, cy)
        blink = 0.0
        bt = t % 3.0
        if bt < .14 and f["cheek"] < .5: blink = math.sin(bt / .14 * math.pi)
        sx, sy = 1 + .08 * pulse, 1 - .08 * pulse + .015 * math.sin(t * 4)
        shadow(d, 360, rest + r * 1.41, r * (1 - .25 * clamp(jump / 55)))
        g = bagu(img, d, 360 + dx, cy - jump, r, t, f, blink, sx, sy)
        if t < T_POOCH:  # arms spread wide: blocking the button
            A = ((-1.85, -.45, .15), (1.85, -.45 + .06 * math.sin(t * 20), .15))
        elif t < T_VOTE:  # points at the phone
            A = (None, (1.25, -1.55, .3))
        elif t < T_STAMP:
            A = ((-1.0, .55, -.3), (1.0, .55, -.3))
        elif t < T_MILO:  # celebrating
            A = ((-1.45, -1.05 + .15 * math.sin(t * 9), .3), (1.45, -1.05 - .15 * math.sin(t * 9), .3))
        else:  # waving
            A = (None, (1.45, -1.0 + .28 * math.sin(t * 11), .3))
        arms(d, g, 360 + dx, r, *A)
        if T_STAMP + .2 <= t < T_MILO: coins(img, t, T_STAMP + .2, T_STAMP + 2.8, 360, g["top"] + 30, from_y=-80)

    # ---- words
    if t < T_RUKO:
        text(d, "Raat ke 2 baje...", 360, 118, 58, WH, scale=pop(t, .2))
    elif t < T_POOCH:
        u = t - T_RUKO
        sh = 10 * math.sin(u * 60) * max(0, 1 - u / .4)
        text(d, "RUKO!", 366 + sh, 436, 170, (40, 20, 10), scale=pop(t, T_RUKO + .05, .3))
        text(d, "RUKO!", 360 + sh, 430, 170, OR, scale=pop(t, T_RUKO + .05, .3))
    elif t < T_VOTE:
        text(d, "Pehle janta se pooch.", 360, 118, 54, WH, scale=pop(t, T_POOCH + .2))
    elif t < T_STAMP:
        dots = "." * (1 + int((t - T_VOTE) * 3) % 3)
        text(d, "Janta vote kar rahi hai" + dots, 360, 118, 46, WH, 800, scale=pop(t, T_VOTE))
    elif t < T_MILO:
        text(d, "₹14,999 bache.", 360, 118, 66, GOLD, scale=pop(t, T_STAMP + .4))
    else:
        u = t - T_MILO
        text(d, "Milo Bagu.", 360, 240, 110, OR, scale=pop(u, .35))
        text(d, "Har ‘Buy now’ se pehle,", 360, 985, 48, WH, 800, scale=pop(u, .9))
        text(d, "ek ‘Ruko!’", 360, 1050, 58, OR, 900, scale=pop(u, 1.2))

    # a short screen shake on impact
    if T_RUKO <= t < T_RUKO + .3:
        k = 1 - (t - T_RUKO) / .3
        ox, oy = int(14 * k * math.sin(t * 90) * S), int(10 * k * math.cos(t * 70) * S)
        moved = Image.new("RGB", img.size, C["BG"]); moved.paste(img, (ox, oy)); img = moved
    return img


CHECK_TS = [.6, 2.0, 2.5, 3.6, 5.4, 6.8, 9.0, 10.6, 11.8, 14.8, 16.4, 19.6]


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
