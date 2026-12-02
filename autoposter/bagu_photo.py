"""Still image posts with Bagu (feed photo, 1080x1350, JPEG for Instagram).
python3 bagu_photo.py intro out.jpg"""
import sys
from PIL import Image, ImageDraw
from mascots import S, C, R, text, font
from bagu_face import FACES, bagu
from bagu_reel import shadow

PW, PH = 1080, 1350


def intro(out):
    img = Image.new("RGB", (PW * S, PH * S), C["BG"]); d = ImageDraw.Draw(img)
    cx, cy, r = 540, 470, 190
    shadow(d, cx, cy + r * 1.41, r * .95)
    bagu(img, d, cx, cy, r, 0.0, dict(FACES["khush"]))
    text(d, "Ruko Zara", 540, 905, 150, C["OR"], 900, maxw=960)
    text(d, "Khareedne se pehle", 540, 1030, 76, C["WH"], 700, maxw=960)
    text(d, "janta se pooch lo.", 540, 1118, 76, C["WH"], 700, maxw=960)
    parts = [("Le le", C["RED"]), ("  ya  ", C["GR"]), ("Rehne de?", C["GREEN"])]  # the two buttons, in their colours
    f = font(900, 60)
    x = 540 * S - sum(d.textlength(s_, font=f) for s_, _ in parts) / 2
    for s_, col in parts:
        d.text((x, 1240 * S), s_, font=f, fill=col, anchor="ls"); x += d.textlength(s_, font=f)
    img.resize((PW, PH), Image.LANCZOS).save(out, quality=94, subsampling=0)
    print("saved", out)


def intro_chai(out):
    """Intro photo in the app's look (2 Dec): swipe right for Le le, left for Rehne de, as in the app's deck."""
    from bagu_reel import P, use_theme
    from bagu_props import arms
    use_theme("chai")
    img = Image.new("RGB", (PW * S, PH * S), P["BG"]); d = ImageDraw.Draw(img)
    text(d, "Ruko Zara", 540, 190, 140, P["ACC"], 900, maxw=960)
    text(d, "Khareedne se pehle janta se pooch lo.", 540, 280, 50, P["TXT"], 700, maxw=980)
    cx, cy, r = 540, 690, 165
    shadow(d, cx, cy + r * 1.41, r * .95)
    g = bagu(img, d, cx, cy, r, 0.0, dict(FACES["khush"]))
    arms(d, g, cx, r, (-1.75, -.15, .2), (1.75, -.15, .2))
    for x0, x1, lab, col in ((40, 300, "\u2190 Rehne de", P["NO"]), (780, 1040, "Le le \u2192", P["YES"])):
        d.rounded_rectangle(R(x0, 620, x1, 712), radius=46 * S, fill=col)
        text(d, lab, (x0 + x1) / 2, 682, 40, (255, 255, 255), 900, maxw=x1 - x0 - 30)
    d.rounded_rectangle(R(110, 1060, 970, 1200), radius=36 * S, fill=P["CARD"], outline=P["LINE"], width=2 * S)
    text(d, "Le le ke liye right,", 540, 1118, 46, P["INK"], 800, maxw=820)
    text(d, "Rehne de ke liye left swipe karo", 540, 1172, 40, P["SUB"], 700, maxw=820)
    img.resize((PW, PH), Image.LANCZOS).save(out, quality=94, subsampling=0)
    print("saved", out)


if __name__ == "__main__":
    {"intro": intro, "intro_chai": intro_chai}[sys.argv[1]](sys.argv[2])
