"""Honest Reels (11 Dec, Arpit: "make some honest reels, maybe use the taglines of d2c brands, maybe try P-TAL"):
the brand's own line as the hook, then the honest question, then the example arzi's card in the app's dark mode, then
"Comment karo: LE LE ya REHNE DE". Same scenes as cs_reel.py (Chainsmokers), with the hook and Bagu's lines from a spec.

python3 honest_reel.py honest_week.json <name> <card.png> out.mp4      python3 honest_reel.py check honest_week.json <name> <card.png> out.png
Spec per name: hook = [[text, size, colour key, y, appears at s], ...], say = [[line 1, line 2, colour key, size], [...]],
hook_s (hook length), faces (Bagu in the hook). Card: deck card screenshot from a reel_build.sh build (opinions hidden)."""
import json, sys
import cs_reel
from cs_reel import Card, P, text, pop, face_track, shadow, bagu


def setup(sp):
    h = sp["hook_s"]
    cs_reel.LABEL = sp.get("label", "EXAMPLE ARZI")
    cs_reel.T1, cs_reel.T2, cs_reel.T3, cs_reel.T4 = h, h + 4.8, h + 4.8, h + 7.2
    s1, s2 = sp["say"]
    cs_reel.SAY = [(h, *s1), (h + 2.5, *s2)]
    cs_reel.CHECKS = [.4, 1.2, h - .3, h + .7, h + 2.0, h + 3.6, h + 4.6, h + 6.4]

    def hook(img, d, t):
        for line, size, col, y, at in sp["hook"]:
            text(d, line, 360, y, size, P[col], 900 if size >= 60 else 700, scale=pop(t, at), maxw=660)
        f, pulse = face_track([(a, f) for a, f in sp["faces"]], t)
        shadow(d, 360, 1080 + 92, 84)
        bagu(img, d, 360, 1000, 90, t, f, sx=1 + .07 * pulse, sy=1 - .07 * pulse)
    cs_reel.hook = hook


if __name__ == "__main__":
    cs_reel.use_theme("appdark")
    a = sys.argv[1:]
    check = a[0] == "check"
    if check: a = a[1:]
    sp = json.load(open(a[0]))[a[1]]
    setup(sp)
    (cs_reel.check_sheet if check else cs_reel.render)(Card(a[2]), a[3])
