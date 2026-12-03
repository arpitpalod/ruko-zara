"""Reads a uiautomator dump (android-smoke.sh). No Android phone on the team, so this is how we look at the app.

  android_ui.py ui.xml tap REGEX   -> prints "x y", the middle of the first element whose text, label or id matches
  android_ui.py ui.xml tabbar      -> checks the floating tab bar sits in the middle of the screen (3 Dec: on
                                      Android it stuck to the left edge, the bar's own start: 0 beat our left)
"""
import re
import sys
import xml.etree.ElementTree as ET

nodes = list(ET.parse(sys.argv[1]).iter("node"))


def box(n):
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", n.get("bounds", "[0,0][0,0]")))
    return x1, y1, x2, y2


if sys.argv[2] == "tap":
    pat = re.compile(sys.argv[3])
    for n in nodes:
        if any(pat.fullmatch(n.get(k) or "") for k in ("text", "content-desc", "resource-id")):
            x1, y1, x2, y2 = box(n)
            print((x1 + x2) // 2, (y1 + y2) // 2)
            sys.exit(0)
    sys.exit(1)

if sys.argv[2] == "tabbar":
    width = max(box(n)[2] for n in nodes)
    tabs = [box(n) for n in nodes if re.fullmatch(r"Feed|New request|Profile", n.get("content-desc") or "")]
    if len(tabs) < 3:
        print("tab bar not found on this screen")
        sys.exit(2)
    left, right = min(b[0] for b in tabs), max(b[2] for b in tabs)
    print(f"tab bar buttons span {left}..{right} on a screen {width} wide (gap left {left}, right {width - right})")
    sys.exit(0 if abs(left - (width - right)) <= 12 else 1)
