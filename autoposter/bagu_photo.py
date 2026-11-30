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


if __name__ == "__main__":
    {"intro": intro}[sys.argv[1]](sys.argv[2])
