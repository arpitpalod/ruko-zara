"""Records one real arzi on the app's deck for arzi_reel.py: one screenshot per frame (30 fps), dark mode, English.
python3 arzi_record.py spec.json <build_dir> <out_dir>
<build_dir> comes from reel_build.sh. spec.json is the daily spec (see bagu_week4.json): uses "arzi" (the card:
id, item, price_inr, category, reason, alternative; only the request's own text), "side" (-1 Skip it won, 1 Buy it
won), "reason" (the winning side's most picked reason in the live votes, as the app's English label, or null).
The finger leans the other way first, then drags to the winning side, rests on the reason, lets go.
Writes f0000.jpg... and meta.json: {frames: [{x, y, down, beat}]}; beats: a (still), lean, go, off."""
import datetime, functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright

spec, DIST, OUT = json.load(open(sys.argv[1])), sys.argv[2], sys.argv[3].rstrip("/") + "/"
os.makedirs(OUT, exist_ok=True)


class H(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        p = self.translate_path(self.path.split("?", 1)[0])
        if not os.path.exists(p): self.path = "/index.html"
        return super().send_head()
    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8794), functools.partial(H, directory=DIST))
threading.Thread(target=srv.serve_forever, daemon=True).start()
FPS = 30
frames = []; n = 0
ease = lambda k: k * k * (3 - 2 * k)
WHERE = """(t) => { const e = [...document.querySelectorAll('div')].filter(e => e.children.length === 0 && e.textContent.trim() === t).pop();
  if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }"""
SEEN = {"ruko-zara.lang": "en", "rz.theme": "dark", "rz.learned": "1", "rz.votesCast": "6", "ruko-zara.interests": "[]",
        "ruko-zara.interests.mode": "skip", "ruko-zara.interests.asked": "1", "rz.reelDeck": json.dumps([spec["arzi"]])}

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    ctx.add_init_script("try{" + "".join(f"localStorage.setItem({json.dumps(k)},{json.dumps(v)});" for k, v in SEEN.items()) + "}catch(e){}")
    pg = ctx.new_page()
    pg.clock.install()
    pg.goto("http://127.0.0.1:8794/"); pg.wait_for_timeout(2500)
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

    side, reason = spec["side"], spec.get("reason")
    hold(2.8, "a")
    pos[0], pos[1] = 195, 470
    pg.mouse.move(195, 470); pg.mouse.down(); down = True
    hold(0.2, "lean")
    glide((195 - side * 70, 480), 0.6, "lean")          # leans the losing way, not far enough to vote
    hold(0.35, "lean")
    glide((195 + side * 110, 470), 0.7, "go")
    w = pg.evaluate(WHERE, reason) if reason else None
    if w:
        glide((w[0], w[1]), 0.6, "go")
        w2 = pg.evaluate(WHERE, reason)
        if w2 and (abs(w2[0] - w[0]) > 6 or abs(w2[1] - w[1]) > 6): glide((w2[0], w2[1]), 0.2, "go")
    else:
        glide((195 + side * 170, 470), 0.5, "go")
    got = pg.get_by_test_id("reason-locked")
    print("reason", reason, "pill", w, "| picked:", got.first.text_content() if got.count() else "NOTHING")
    hold(0.8, "go")
    pg.mouse.up(); down = False
    hold(1.0, "off")
    b.close()
json.dump(dict(frames=frames), open(OUT + "meta.json", "w"))
srv.shutdown(); print("frames", n)
