"""Records the app for bagu_swipe.py: one screenshot per frame (30 fps) while cards are dragged, with the page's
clock stepped by hand so every animation lands on a frame.
python3 swipe_record.py <take> <build_dir> <out_dir>      take = light | dark | dark-en (TAKES below)

Needs a local build of the app whose sample backend shows the arzi you want (no photos, no brands):
  1. In the app repo, in src/lib/mockApi.ts just before "let seq = 100;", empty `rows`, `votes` and `comments`
     and push your own rows (created_at 25, 26, 27... hours back keeps them in that order). Do not commit this.
  2. npx expo export --platform web --output-dir <build_dir> ; git checkout src/lib/mockApi.ts
Reason pills only exist once the card is about a third of the way across, so each swipe goes sideways first,
then looks up where its pill is. clock.pause_at needs a datetime (a plain number is read as seconds).
Writes f0000.jpg... and meta.json: {frames: [{x, y, down, beat}], sides: {beat: -1|1}, faces: {beat: face}, lang}."""
import datetime, functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright

# A take: the app's theme, then one swipe per card: (side, reason pill, beat, speed, height to aim for first,
# where the pill is if it can't be found), and Bagu's face once each reason is picked.
TAKES = {
    "light": dict(theme=None,
                  swipes=[(-1, "Zaroorat nahi", "b", 1.0, 345, None), (1, "Zaroorat hai", "d", 1.0, 345, None),
                          (1, "Treat banta hai", "f", .8, 537, (302, 628))],
                  faces={"b": "khush", "b-off": "maza", "d": "dil", "e": "ghabraya", "f": "arre"}),
    "dark": dict(theme="dark",
                 swipes=[(1, "Zaroorat hai", "b", 1.0, 345, None), (-1, "Sasta option hai", "d", 1.0, 526, (85, 526)),
                         (1, "Treat banta hai", "f", .8, 537, (302, 628))],
                 faces={"b": "khush", "d": "maza", "f": "dil"}),
    "dark-en": dict(theme="dark", lang="en",
                    swipes=[(1, "Worth the price", "b", 1.0, 478, (312, 478)), (-1, "Cheaper option exists", "d", 1.0, 526, (95, 526)),
                            (1, "Treat yourself", "f", .8, 537, (302, 628))],
                    faces={"b": "dil", "d": "khush", "e": "ghabraya", "f": "arre"}),
}
take, DIST, OUT = TAKES[sys.argv[1]], sys.argv[2], sys.argv[3].rstrip("/") + "/"
os.makedirs(OUT, exist_ok=True)


class H(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        p = self.translate_path(self.path.split("?", 1)[0])
        if not os.path.exists(p): self.path = "/index.html"
        return super().send_head()
    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8793), functools.partial(H, directory=DIST))
threading.Thread(target=srv.serve_forever, daemon=True).start()
FPS = 30
frames = []; n = 0
ease = lambda k: k * k * (3 - 2 * k)
WHERE = """(t) => { const e = [...document.querySelectorAll('div')].filter(e => e.children.length === 0 && e.textContent.trim() === t).pop();
  if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }"""
# Straight to the deck: language chosen, interests skipped, practice card done.
SEEN = {"ruko-zara.lang": take.get("lang", "hinglish"), "rz.learned": "1", "rz.votesCast": "6", "ruko-zara.interests": "[]",
        "ruko-zara.interests.mode": "skip", "ruko-zara.interests.asked": "1"}
if take["theme"]: SEEN["rz.theme"] = take["theme"]

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    ctx.add_init_script("try{" + "".join(f"localStorage.setItem({json.dumps(k)},{json.dumps(v)});" for k, v in SEEN.items()) + "}catch(e){}")
    pg = ctx.new_page()
    pg.clock.install()
    pg.goto("http://127.0.0.1:8793/"); pg.wait_for_timeout(2500)
    pg.get_by_test_id("deck-card").first.wait_for(timeout=8000)
    pg.wait_for_timeout(1200)
    pg.clock.pause_at(datetime.datetime.fromtimestamp(pg.evaluate("Date.now()") / 1000 + 0.05))
    pos = [195.0, 470.0]; down = False

    def frame(beat):
        global n
        pg.clock.run_for(34 if n % 3 == 2 else 33)
        pg.screenshot(path=f"{OUT}f{n:04d}.jpg", type="jpeg", quality=92)
        frames.append(dict(x=pos[0], y=pos[1], down=down, beat=beat)); n += 1

    def hold(sec, beat):
        for _ in range(round(sec * FPS)): frame(beat)

    def glide(to, sec, beat):
        x0, y0 = pos; k = round(sec * FPS)
        for i in range(1, k + 1):
            e = ease(i / k); pos[0] = x0 + (to[0] - x0) * e; pos[1] = y0 + (to[1] - y0) * e
            pg.mouse.move(pos[0], pos[1]); frame(beat)

    def swipe(side, reason, beat, slow, aim, fb):
        global down
        sx = 250 if side < 0 else 140
        pos[0], pos[1] = sx, 470
        pg.mouse.move(sx, 470); pg.mouse.down(); down = True
        hold(0.2, beat)
        glide((sx + side * 128, 470 + (aim - 470) * 0.75), 0.55 * slow, beat)
        w = pg.evaluate(WHERE, reason)
        tx, ty = w if w else (fb or (sx + side * 170, aim))
        glide((tx, ty), 0.55 * slow, beat)
        w2 = pg.evaluate(WHERE, reason)
        if w2 and (abs(w2[0] - tx) > 6 or abs(w2[1] - ty) > 6): glide((w2[0], w2[1]), 0.2, beat)
        got = pg.get_by_test_id("reason-locked")
        print(beat, reason, "pill", w, "| picked:", got.first.text_content() if got.count() else "NOTHING")
        hold(0.75 * slow, beat)
        pg.mouse.up(); down = False
        hold(0.75, beat + "-off")

    hold(1.7, "a")
    for i, (side, reason, beat, slow, aim, fb) in enumerate(take["swipes"]):
        swipe(side, reason, beat, slow, aim, fb)
        if i < len(take["swipes"]) - 1: hold(0.8 if i == 0 else 0.7, "ce"[i])
    hold(2.4, "g")
    print("cards left:", pg.get_by_test_id("deck-card").count(), "| your-turn card:", pg.get_by_test_id("deck-turn").count())
    b.close()
json.dump(dict(frames=frames, sides={s[2]: s[0] for s in take["swipes"]}, faces=take["faces"], lang=take.get("lang", "hinglish")), open(OUT + "meta.json", "w"))
srv.shutdown(); print("frames", n)
