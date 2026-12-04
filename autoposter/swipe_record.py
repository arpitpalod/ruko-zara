"""Records the app for bagu_swipe.py: one screenshot per frame (30 fps) while a card is dragged, with the page's
clock stepped by hand so every animation lands on a frame.   python3 swipe_record.py   -> /tmp/reelrec/

Needs a local build of the app whose sample backend shows the arzi you want (no photos, no brands):
  1. In the app repo, in src/lib/mockApi.ts just before "let seq = 100;", empty `rows`, `votes` and `comments`
     and push your own rows (created_at 25, 26, 27... hours back keeps them in that order). Do not commit this.
  2. npx expo export --platform web --output-dir dist-reel ; git checkout src/lib/mockApi.ts
Reason pills only exist once the card is about a third of the way across, so each swipe goes sideways first,
then looks up where its pill is. clock.pause_at needs a datetime (a plain number is read as seconds)."""
import functools, http.server, threading, os, json, math, sys, datetime
from playwright.sync_api import sync_playwright
DIST = '/home/claude/ruko-zara/dist-reel'
OUT = '/tmp/reelrec/'
class H(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        p = self.translate_path(self.path.split('?', 1)[0])
        if not os.path.exists(p): self.path = '/index.html'
        return super().send_head()
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8793), functools.partial(H, directory=DIST))
threading.Thread(target=srv.serve_forever, daemon=True).start()
FPS = 30; DT = 1000 / FPS
meta = []; n = 0
ease = lambda k: k * k * (3 - 2 * k)
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    ctx.add_init_script("""try{localStorage.setItem('ruko-zara.lang','hinglish');localStorage.setItem('rz.learned','1');
      localStorage.setItem('rz.votesCast','6');localStorage.setItem('ruko-zara.interests','[]');
      localStorage.setItem('ruko-zara.interests.mode','skip');localStorage.setItem('ruko-zara.interests.asked','1');}catch(e){}""")
    pg = ctx.new_page()
    pg.clock.install()
    pg.goto('http://127.0.0.1:8793/'); pg.wait_for_timeout(2500)
    for tid in ('intro-go', 'decide-later'):
        if pg.get_by_test_id(tid).count(): pg.get_by_test_id(tid).click(); pg.wait_for_timeout(800)
    pg.get_by_test_id('deck-card').first.wait_for(timeout=8000)
    pg.wait_for_timeout(1200)
    pg.clock.pause_at(datetime.datetime.fromtimestamp(pg.evaluate('Date.now()') / 1000 + 0.05))
    pos = [195.0, 470.0]; down = False
    def frame(beat):
        global n
        pg.clock.run_for(34 if n % 3 == 2 else 33)
        pg.screenshot(path=f'{OUT}f{n:04d}.jpg', type='jpeg', quality=92)
        meta.append(dict(x=pos[0], y=pos[1], down=down, beat=beat)); n += 1
    def hold(sec, beat):
        for _ in range(round(sec * FPS)): frame(beat)
    def glide(to, sec, beat):
        x0, y0 = pos; k = round(sec * FPS)
        for i in range(1, k + 1):
            e = ease(i / k); pos[0] = x0 + (to[0] - x0) * e; pos[1] = y0 + (to[1] - y0) * e
            pg.mouse.move(pos[0], pos[1]); frame(beat)
    def swipe(side, reason, beat, slow=1.0, aim=345, fb=None):
        global down
        sx = 250 if side < 0 else 140
        pos[0], pos[1] = sx, 470
        pg.mouse.move(sx, 470); pg.mouse.down(); down = True
        hold(0.2, beat)
        glide((sx + side * 128, 470 + (aim - 470) * 0.75), 0.55 * slow, beat)
        def where():
            r = pg.evaluate("""(t) => { const e = [...document.querySelectorAll('div')].filter(e => e.children.length === 0 && e.textContent.trim() === t).pop();
              if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }""", reason)
            return r
        w = where()
        print(beat, reason, 'pill', w)
        tx, ty = w if w else (fb or (sx + side * 170, aim))
        glide((tx, ty), 0.55 * slow, beat)
        w2 = where()
        if w2 and (abs(w2[0] - tx) > 6 or abs(w2[1] - ty) > 6):
            print('  moved to', w2); glide((w2[0], w2[1]), 0.2, beat)
        print('  locked:', pg.get_by_test_id('reason-locked').count(), pg.get_by_test_id('reason-locked').first.text_content() if pg.get_by_test_id('reason-locked').count() else '')
        hold(0.75 * slow, beat)
        pg.mouse.up(); down = False
        hold(0.75, beat + '-off')
    hold(1.7, 'a')
    swipe(-1, 'Zaroorat nahi', 'b')
    hold(0.8, 'c')
    swipe(1, 'Zaroorat hai', 'd')
    hold(0.7, 'e')
    swipe(1, 'Treat banta hai', 'f', slow=0.8, aim=537, fb=(302, 628))
    hold(2.4, 'g')
    print('cards left:', pg.get_by_test_id('deck-card').count(), 'turn:', pg.get_by_test_id('deck-turn').count())
    b.close()
json.dump(meta, open(OUT + 'meta.json', 'w')); srv.shutdown(); print('frames', n)
