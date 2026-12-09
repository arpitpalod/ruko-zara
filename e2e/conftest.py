import re
"""Browser tests for the web app in demo mode (no live database).

Builds are served from DIST (default: ./dist-demo) with a tiny local server that sends unknown paths
to index.html, like GitHub Pages' 404 fallback.
"""
import functools
import http.server
import os
import threading

import pytest
from playwright.sync_api import sync_playwright

DIST = os.path.abspath(os.environ.get("DIST", "dist-demo"))
PORT = int(os.environ.get("E2E_PORT", "8787"))
BASE = f"http://127.0.0.1:{PORT}"
IPHONE_UA = (
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1"
)


class SpaHandler(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        path = self.translate_path(self.path.split("?", 1)[0])
        if not os.path.exists(path):
            self.path = "/index.html"
        return super().send_head()

    def log_message(self, *args):
        pass


@pytest.fixture(scope="session")
def server():
    assert os.path.isfile(os.path.join(DIST, "index.html")), f"No web build in {DIST}"
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), functools.partial(SpaHandler, directory=DIST))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    yield BASE
    httpd.shutdown()


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


@pytest.fixture
def page(browser, server):
    """A fresh phone-sized browser (no saved language, no saved login) for every test."""
    ctx = browser.new_context(user_agent=IPHONE_UA, viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    ctx.add_init_script("window.__shared = []; navigator.share = (d) => { window.__shared.push(d); return Promise.resolve(); };")
    ctx.add_init_script(LEARNED)
    pg = ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.set_default_timeout(15000)
    yield pg
    ctx.close()
    assert not errors, f"JavaScript errors on the page: {errors[:3]}"


# The practice card (4 Dec) comes first for new people; tests start past it unless the address has ?learn=1.
LEARNED = "if (!/[?&]learn=1/.test(location.search)) try { localStorage.setItem('rz.learned', '1'); } catch (e) {}"


def open_app(page, language="English"):
    """First visit (no language screen since 9 Dec: English by default); other languages via the button."""
    page.goto(BASE + "/")
    page.get_by_test_id("intro-go").click()  # first visit: "What do you shop for?" (skipped here)
    if language != "English":
        page.get_by_label("Change language / भाषा बदलें").first.click()
        page.get_by_text(language, exact=True).click()
    return page


def home_ready(page):
    """Home has loaded: the deck shows its first card."""
    page.locator("[data-testid=decide-card],[data-testid=deck-card],[data-testid=deck-turn],[data-testid=deck-done]").first.wait_for()


def skip_decide(page):
    """The demo person's own arzi has closed, so the deck opens with 'Did you buy it?': answer later."""
    home_ready(page)
    later = page.get_by_test_id("decide-later")
    if later.count():
        later.click()
    page.get_by_test_id("deck-card").wait_for()


def deck_vote(page, side="yes", reason=None):
    """Buy it (yes) or Skip it (no) on the top card with the round button: counts at once, no reason."""
    page.get_by_test_id(f"deck-{side}").click()
    page.wait_for_timeout(450)  # the card flies off


def drag_vote(page, side="yes", idx=0, release=True, rest=True, card_id="deck-card"):
    """Drag the top card that way slowly to reason `idx` on the rail; `rest` holds there long enough to
    lock it (1 Dec: only a reason rested on counts). Let go to vote."""
    card = page.get_by_test_id(card_id)
    b = card.bounding_box()
    n = 3 if side == "yes" else 4
    x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
    ry = b["y"] + b["height"] * (0.42 + 0.46 * idx / (n - 1))
    d = 1 if side == "yes" else -1
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + d * 80, y, steps=8)
    page.mouse.move(x + d * 190, ry, steps=10)
    page.wait_for_timeout(500 if rest else 60)
    if release:
        page.mouse.move(x + d * 200, ry, steps=8)  # slow: let go without a flick
        page.mouse.up()
        page.wait_for_timeout(450)


def open_profile(page, which=None):
    """The Profile tab (was My requests), optionally on its Results or My requests list."""
    page.get_by_test_id("tab-mine").click()
    page.get_by_test_id("mine-page").wait_for()
    if which:
        page.get_by_test_id("mine-page").get_by_text(which, exact=True).first.click()


def open_top_arzi(page):
    """Scroll the top card to its end and tap 'Read all and add yours' / 'Add the first opinion'."""
    page.get_by_test_id("deck-card").hover()
    page.mouse.wheel(0, 2500)
    page.wait_for_timeout(300)
    page.get_by_test_id("deck-open").click()
    page.wait_for_url(re.compile(r"/request/"))
