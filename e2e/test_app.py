import json
import re

from conftest import BASE, open_app


def test_language_picker_english(page):
    open_app(page, "English")
    page.get_by_text("Vote", exact=True).wait_for()
    page.get_by_text("Results", exact=True).wait_for()


def test_language_picker_hindi(page):
    open_app(page, "हिन्दी")
    page.get_by_text("वोट करें", exact=True).wait_for()
    page.get_by_text("फ़ैसले", exact=True).wait_for()


def test_language_picker_hinglish(page):
    open_app(page, "Hinglish")
    page.get_by_text("Vote karo", exact=True).wait_for()
    page.get_by_text("Faisle", exact=True).wait_for()


def test_language_button_switches_on_the_go(page):
    open_app(page, "English")
    page.get_by_text("Vote", exact=True).wait_for()
    page.get_by_label("Change language / भाषा बदलें").first.click()
    page.get_by_text("Hinglish", exact=True).click()
    page.get_by_text("Vote karo", exact=True).wait_for()


def test_vote_reveals_results(page):
    """Results stay hidden until you vote, so the crowd's count doesn't sway you."""
    open_app(page, "English")
    page.get_by_text("Buy it", exact=True).first.wait_for()
    assert page.get_by_text(re.compile("Vote to see what people said|No votes yet")).count() > 0
    page.get_by_text("Buy it", exact=True).first.click()
    page.get_by_text("Worth the price", exact=True).click()   # the reason is the second tap
    page.get_by_text(re.compile(r"^\d+% say buy it$")).first.wait_for()


def test_results_tab(page):
    open_app(page, "English")
    page.get_by_text("Results", exact=True).click()
    page.get_by_text(re.compile(r"No results yet|Crowd says|% say buy it")).first.wait_for()


def test_post_arzi_asks_for_email_then_posts(page):
    open_app(page, "English")
    page.get_by_text("New request", exact=True).first.click()
    page.get_by_placeholder("e.g. Noise-cancelling headphones").fill("Test blender for smoothies")
    page.get_by_placeholder("e.g. 8999").fill("2499")
    page.get_by_placeholder("Need or want? What happened to the old one?").fill("Old one broke, I make smoothies daily")
    page.get_by_text("Send request", exact=True).click()
    # Not verified yet: the login screen opens, then the arzi posts by itself after verifying.
    page.get_by_placeholder("you@email.com").fill("tester@example.com")
    page.get_by_text("Send code", exact=True).click()
    page.get_by_placeholder("Code").fill("123456")
    page.get_by_text("Verify", exact=True).click()
    page.get_by_text("Test blender for smoothies").first.wait_for()
    assert "/request/" in page.url


def test_wrong_code_shows_error(page):
    open_app(page, "English")
    page.goto(BASE + "/login")
    page.get_by_placeholder("you@email.com").fill("tester@example.com")
    page.get_by_text("Send code", exact=True).click()
    page.get_by_placeholder("Code").fill("000000")
    page.get_by_text("Verify", exact=True).click()
    page.get_by_text(re.compile("123456")).first.wait_for()  # demo error message names the demo code


def test_whatsapp_share_sends_full_message(page):
    open_app(page, "Hinglish")
    page.get_by_text("Goa trip with college friends").click()  # open an arzi
    page.get_by_text("WhatsApp pe share karo").click()
    shared = page.evaluate("window.__shared")
    assert len(shared) == 1 and "url" not in shared[0], shared
    text = shared[0]["text"]
    assert "*" in text and "₹" in text and "/ruko-zara/request/" in text, text
    assert "?src=wa&lang=hinglish" in text, text  # so we can count who comes back through WhatsApp


def test_static_pages_exist(page, server):
    for path, must in [("/privacy.html", "Privacy"), ("/terms.html", "Terms"), ("/captcha.html", "rzTurnstileLoad")]:
        res = page.request.get(BASE + path)
        assert res.status == 200, path
        assert must in res.text(), path


def test_shared_link_lets_you_explore_more(page):
    """Someone opening a WhatsApp link lands on one arzi but can get to the rest."""
    open_app(page, "English")
    page.get_by_text("Buy it", exact=True).first.wait_for()
    page.goto(BASE + "/request/r1")  # fresh load, like tapping the link in WhatsApp
    page.get_by_text("Share on WhatsApp").wait_for()
    assert page.get_by_test_id("all-requests").count() > 0, "no way back to the feed on a shared link"
    page.get_by_text("Vote on more requests →").click()
    page.get_by_text("Results", exact=True).wait_for()   # exactly one feed, visible
    page.get_by_text("Buy it", exact=True).first.wait_for()
    assert page.get_by_text("Share on WhatsApp").count() == 0 or not page.get_by_text("Share on WhatsApp").is_visible()


def test_shared_link_header_back_goes_to_feed(page):
    """On an arzi opened from a shared link, back says where it goes (21 Nov)."""
    open_app(page, "English")
    page.get_by_text("Buy it", exact=True).first.wait_for()
    page.goto(BASE + "/request/r2")
    page.get_by_text("Share on WhatsApp").wait_for()
    page.get_by_test_id("all-requests").click()
    page.get_by_text("Results", exact=True).wait_for()
    page.get_by_text("Goa trip with college friends").click()  # opened inside the app: no intro strip
    page.get_by_text("Share on WhatsApp").wait_for()
    assert page.get_by_test_id("what-is").count() == 0


def test_shared_link_skips_language_screen(page):
    """A WhatsApp link opens the arzi straight away in the sharer's language; the feed then asks interests once."""
    page.goto(BASE + "/request/r2?src=wa&lang=hi")
    page.get_by_text("सारी अर्ज़ियाँ", exact=True).wait_for()
    assert "जनता से पूछें" in page.get_by_test_id("what-is").inner_text()  # says what the app is
    assert page.get_by_text("Choose your language · अपनी भाषा चुनें").count() == 0
    page.get_by_test_id("all-requests").click()
    page.get_by_text("आप क्या-क्या ख़रीदते हैं?", exact=True).wait_for()
    page.get_by_test_id("intro-go").click()
    page.get_by_text("पहले दिखाएँ", exact=True).wait_for()


def test_first_visit_picks_order_the_feed(page):
    """Language, then "What do you shop for?" in that language; picks come first, nothing is hidden."""
    page.goto(BASE + "/")
    page.get_by_text("English", exact=True).click()
    page.get_by_text("What do you shop for?", exact=True).wait_for()
    page.get_by_test_id("intro-Khana").click()
    page.get_by_text("Show my feed", exact=True).click()
    page.get_by_text("Everything else", exact=True).wait_for()
    first_meta = page.get_by_text(re.compile(r"^(Gadgets|Fashion|Food|Beauty|Home|Travel|Fun|Health|Other) · ")).first.inner_text()
    assert first_meta.startswith("Food"), first_meta
    page.reload()  # asked once only
    page.get_by_text("Everything else", exact=True).wait_for()
    assert page.get_by_text("What do you shop for?").count() == 0


def test_interest_picker_puts_picks_first(page):
    open_app(page, "English")
    page.get_by_text("Buy it", exact=True).first.wait_for()
    page.get_by_text("Health", exact=True).first.wait_for()  # added 21 Nov
    page.get_by_text("Food", exact=True).first.click()
    page.get_by_text("Everything else", exact=True).wait_for()
    first_meta = page.get_by_text(re.compile(r"^(Gadgets|Fashion|Food|Beauty|Home|Travel|Fun|Health|Other) · ")).first.inner_text()
    assert first_meta.startswith("Food"), first_meta
    page.reload()  # remembered on this device
    page.get_by_text("Everything else", exact=True).wait_for()


def test_votes_pick_show_first(page):
    """From 3 votes on, 'Show first' follows what you vote on, until you pick yourself (21 Nov)."""
    hint = "Picked from your votes. Tap to change."
    open_app(page, "English")
    page.get_by_text("Buy it", exact=True).first.wait_for()
    assert page.get_by_text(hint).count() == 0
    for i in range(3):
        page.get_by_text("Buy it", exact=True).nth(i).click()
        page.get_by_text("Worth the price", exact=True).first.click()
        page.get_by_text(re.compile(r"^\d+% say buy it$")).nth(i).wait_for()
        page.wait_for_timeout(500)  # the demo saves a vote after a short delay
    assert page.get_by_text(hint).count() == 0, "cards reordered mid-voting"
    page.get_by_text("Results", exact=True).click()
    page.get_by_text(re.compile(r"No results yet|Crowd says|% say buy it")).first.wait_for()
    page.get_by_text("Vote", exact=True).click()
    page.get_by_text(re.compile(r"^You voted \(3\)")).wait_for()
    page.get_by_text(hint).wait_for()
    page.get_by_text("All", exact=True).click()  # their own choice from now on
    page.get_by_text(hint).wait_for(state="detached")


def test_english_mode_is_english(page):
    open_app(page, "English")
    page.get_by_text("Buy it", exact=True).first.wait_for()
    body = page.inner_text("body")
    assert "arzi" not in body, "Hinglish word in English mode: arzi"
    assert "1 opinions" not in body and "1 opinion" in body


def test_names_never_change_with_language(page):
    """A person's random name is their identity: the same in every language."""
    open_app(page, "English")
    page.get_by_text("Buy it", exact=True).first.wait_for()
    names = re.findall(r"(?:Kanjoos|Bachat|Sasta|Samajhdar|Chillar|Hisaabi|Sabar) [A-Za-z]+ \d+", page.inner_text("body"))
    assert names, "expected the usual random names"
    page.get_by_label("Change language / भाषा बदलें").first.click()
    page.get_by_text("हिन्दी", exact=True).last.click()
    page.get_by_text("ले लो", exact=True).first.wait_for()
    assert names[0] in page.inner_text("body")


def test_page_shell_and_no_icon_font(page):
    """A placeholder shows before the app starts, and no 380 KB icon font is downloaded."""
    fonts = []
    page.on("request", lambda r: fonts.append(r.url) if r.url.endswith(".ttf") else None)
    open_app(page, "English")
    page.get_by_text("Buy it", exact=True).first.wait_for()
    assert not [f for f in fonts if "Ionicons" in f], fonts
    html = page.request.get(page.url.split("#")[0]).text()
    assert 'class="boot"' in html and "preconnect" in html


def test_no_emojis_in_the_interface(page):
    """Icons, not emojis: emojis look different on every phone. (Shared WhatsApp messages may keep theirs.)"""
    emoji = re.compile("[\U0001F300-\U0001FAFF\u2600-\u27BF\u2705\u274C]")
    open_app(page, "English")
    page.get_by_text("Buy it", exact=True).first.wait_for()
    for tab in ["Feed", "New request", "My requests"]:
        page.get_by_text(tab, exact=True).first.click()
        page.wait_for_timeout(400)
        body = page.inner_text("body")
        # user-written text (demo arzi and comments) may contain emojis; check the app's own words only
        own = [l for l in body.split("\n") if emoji.search(l) and not re.search(r"[a-z]{4,} [a-z]{4,} [a-z]{4,}", l.lower())]
        assert not own, f"emoji in the interface on {tab}: {own}"


def test_verified_voters_not_shown_yet(page):
    """Verified votes are counted but not shown until Arpit says so (18 Nov)."""
    open_app(page, "English")
    page.get_by_text("Results", exact=True).click()
    page.get_by_text(re.compile(r"% say buy it$")).first.wait_for()
    assert "Verified voters" not in page.inner_text("body")


def test_vote_needs_a_reason(page):
    """Buy it / Skip it opens that side's reasons; the vote counts only once a reason is picked (18 Nov)."""
    open_app(page, "English")
    page.get_by_text("Buy it", exact=True).first.click()
    for r in ("You need it", "Worth the price", "Treat yourself"):
        page.get_by_text(r, exact=True).wait_for()
    assert page.get_by_text("Wait for a sale", exact=True).count() == 0, "Skip reasons shown for Buy it"
    assert page.get_by_text(re.compile(r"^\d+% say buy it$")).count() == 0, "results shown before a reason was picked"
    page.get_by_text("Skip it", exact=True).first.click()           # switch sides: the other reasons
    for r in ("Don't need it", "Wait for a sale", "Cheaper option exists", "Too much for this"):
        page.get_by_text(r, exact=True).wait_for()
    assert page.get_by_text("Treat yourself", exact=True).count() == 0
    page.get_by_text("Skip it", exact=True).first.click()           # tap again: closes, still no vote
    page.get_by_text("Wait for a sale", exact=True).wait_for(state="detached")
    assert page.get_by_text(re.compile(r"^\d+% say buy it$")).count() == 0


def test_reasons_tally_after_voting(page):
    """On the arzi page, once you've voted, you see why people voted, your reason included."""
    open_app(page, "English")
    page.get_by_text("Buy it", exact=True).first.wait_for()
    page.goto(BASE + "/request/r1")
    page.get_by_text("Share on WhatsApp").wait_for()
    assert page.get_by_text("Why people voted").count() == 0, "reasons shown before voting"
    page.get_by_text("Skip it", exact=True).last.click()  # the first one is in the intro card's sentence
    page.get_by_text("Wait for a sale", exact=True).click()
    tally = page.get_by_test_id("reason-tally")
    tally.wait_for()
    page.get_by_test_id("next-card").wait_for()  # after voting: more requests, or post your own
    assert page.get_by_text("Vote on more requests →").count() == 0
    text = tally.inner_text()
    assert "Why people voted" in text and "Wait for a sale" in text and "Don't need it" in text, text
    # Votes from before reasons existed have none: the tally says how many votes it covers.
    assert re.search(r"From \d+ of \d+ votes", text), text


def test_reasons_in_hinglish(page):
    open_app(page, "Hinglish")
    page.get_by_text("Le le", exact=True).first.click()
    page.get_by_text("Zaroorat hai", exact=True).wait_for()
    page.get_by_text("Rehne de", exact=True).first.click()
    page.get_by_text("Sale ka wait karo", exact=True).wait_for()


def test_my_requests_has_post_button(page):
    open_app(page, "English")
    page.get_by_text("My requests", exact=True).click()
    page.get_by_text(re.compile("^Verify email")).wait_for()   # My requests is open
    page.get_by_test_id("mine-post").click()
    page.get_by_text("What do you want to buy?").wait_for()


def test_hidden_posts_reach_nobody_but_admins(page):
    open_app(page, "English")
    page.get_by_text("Buy it", exact=True).first.wait_for()
    body = page.inner_text("body")
    assert "Something reported three times" not in body and "Spam from a banned account" not in body
    page.get_by_text("My requests", exact=True).click()
    page.get_by_text(re.compile("^Verify email")).wait_for()   # My requests is open
    assert page.get_by_text(re.compile("Hidden and banned posts")).count() == 0, "admin link shown to a non-admin"


def test_admin_hidden_posts_out_of_feed(page):
    """Admins: hidden and banned people's arzi stay out of the feed, on their own page (19 Nov)."""
    page.goto(BASE + "/?admin=1")
    page.get_by_text("English", exact=True).click()
    page.get_by_test_id("intro-go").click()  # skip "What do you shop for?"
    page.get_by_text("Buy it", exact=True).first.wait_for()
    body = page.inner_text("body")
    assert "Something reported three times" not in body and "Spam from a banned account" not in body, "hidden arzi in the admin feed"
    page.get_by_text("Results", exact=True).click()
    page.get_by_text(re.compile(r"% say buy it$")).first.wait_for()
    assert "Spam from a banned account" not in page.inner_text("body")
    page.get_by_text("My requests", exact=True).click()
    page.get_by_text("Hidden and banned posts (2)").click()
    page.get_by_text("Something reported three times").wait_for()
    page.get_by_text("Spam from a banned account").wait_for()
    page.get_by_text(re.compile("^Hidden \\(only admins")).wait_for()
    page.get_by_text(re.compile("^Banned")).wait_for()


def test_savings_always_on_top(page):
    """One constant thing on top of Feed and New request: savings. Big at the top, slim once you scroll."""
    page.goto(BASE + "/?new=1")  # a brand-new person
    page.get_by_text("English", exact=True).click()
    page.get_by_test_id("intro-go").click()  # skip "What do you shop for?"
    header = page.get_by_test_id("savings-header")
    header.wait_for()
    assert "₹0" in header.inner_text() and "Saved so far" in header.inner_text()
    tall = header.bounding_box()["height"]
    page.mouse.move(195, 500)
    page.mouse.wheel(0, 600)
    page.wait_for_timeout(400)
    short = header.bounding_box()["height"]
    assert short < tall * 0.6, (tall, short)
    assert header.is_visible(), "savings header scrolled away"
    header.click()                                                    # tap: My requests
    page.get_by_text(re.compile("^Verify email")).wait_for()
    page.get_by_text("New request", exact=True).click()
    page.get_by_text("What do you want to buy?").wait_for()
    # Tabs stay mounted, so count the headers in view: the feed's and this page's.
    assert page.locator('[data-testid="savings-header"] >> visible=true').count() >= 2, "no savings on New request"


def test_post_button_on_top_of_feed(page):
    """Feed: a 'Post a request' button in the savings header, still there after scrolling (19 Nov)."""
    open_app(page, "English")
    page.get_by_text("Buy it", exact=True).first.wait_for()
    page.mouse.move(195, 500)
    page.mouse.wheel(0, 800)
    page.wait_for_timeout(400)
    btn = page.get_by_test_id("post-button")
    assert btn.is_visible(), "post button scrolled away"
    assert btn.inner_text().strip() == "Post to Save ₹", btn.inner_text()
    btn.click()
    page.get_by_text("What do you want to buy?").wait_for()
    assert page.locator('[data-testid="post-button"] >> visible=true').count() <= 1, "post button also on New request"



def test_did_you_buy_it(page):
    """Voting closed on your arzi: the feed asks once. "Didn't buy" adds the price to your savings (20 Nov)."""
    open_app(page, "English")
    card = page.get_by_test_id("decide-card")
    card.wait_for()
    text = card.inner_text()
    assert "Voting closed on Bluetooth party speaker" in text and "64% said Skip it" in text, text
    header = page.get_by_test_id("savings-header")
    assert "₹16,995" in header.inner_text()
    card.get_by_text("Didn't buy", exact=True).click()
    card.wait_for(state="detached")
    page.wait_for_function("() => document.querySelector('[data-testid=savings-header]').innerText.includes('₹20,494')")
    page.reload()
    page.get_by_text("Buy it", exact=True).first.wait_for()
    assert page.get_by_test_id("decide-card").count() == 0, "asked again after answering"


def test_still_deciding_asks_only_once(page):
    open_app(page, "English")
    page.get_by_test_id("decide-card").get_by_text("Still deciding", exact=True).click()
    page.get_by_test_id("decide-card").wait_for(state="detached")
    page.reload()
    page.get_by_text("Buy it", exact=True).first.wait_for()
    assert page.get_by_test_id("decide-card").count() == 0
    page.get_by_text("My requests", exact=True).click()
    page.get_by_text("What did you finally do?").first.wait_for()   # still answerable there


def test_now_post_yours_after_7_votes(page):
    """From the 7th vote, 'What are you about to buy?' sits right under the card you just voted on (21 Nov)."""
    page.goto(BASE + "/?new=1")  # a brand-new person who has never posted
    page.get_by_text("English", exact=True).click()
    page.get_by_test_id("intro-go").click()  # skip "What do you shop for?"
    for i in range(7):
        assert page.get_by_test_id("post-nudge").count() == 0, f"nudge before vote {i + 1}"
        page.get_by_text("Buy it", exact=True).nth(i).click()
        page.get_by_text("You need it", exact=True).click()
        page.wait_for_timeout(150)
    nudge = page.get_by_test_id("post-nudge")
    nudge.wait_for()
    assert "You've helped 7 people decide." in nudge.inner_text()
    assert nudge.bounding_box()["y"] > page.get_by_text("Buy it", exact=True).nth(6).bounding_box()["y"], "not under the voted card"
    nudge.get_by_test_id("nudge-later").click()
    nudge.wait_for(state="detached")


def test_post_card_carries_into_the_form(page):
    """Feed card: type the item and price, 'Ask mine', pick a category: the form opens with all three filled (21 Nov)."""
    page.goto(BASE + "/?new=1")
    page.get_by_text("English", exact=True).click()
    page.get_by_test_id("intro-Health").click()
    page.get_by_text("Show my feed", exact=True).click()
    for i in range(7):
        page.get_by_text("Buy it", exact=True).nth(i).click()
        page.get_by_text("You need it", exact=True).click()
        page.wait_for_timeout(150)
    nudge = page.get_by_test_id("post-nudge")
    nudge.wait_for()
    assert "Your turn to ask." in nudge.inner_text()
    ideas = [c.get_attribute("data-testid") for c in nudge.locator("[data-testid^=nudge-idea-]").all()]
    assert ideas[0] == "nudge-idea-Health", ideas  # their interests first
    page.get_by_test_id("nudge-item").fill("Standing desk")
    page.get_by_test_id("nudge-price").fill("18,500")
    page.get_by_test_id("nudge-ask").click()
    cats = [c.get_attribute("data-testid") for c in nudge.locator("[data-testid^=nudge-cat-]").all()]
    assert cats[0] == "nudge-cat-Health", cats
    page.get_by_test_id("nudge-cat-Ghar").click()
    page.wait_for_function("""() => [...document.querySelectorAll('input,textarea')].some((i) => i.value === 'Standing desk')""")
    values = page.eval_on_selector_all("input,textarea", "els => els.map((e) => e.value)")
    assert "18500" in values, values


def test_three_interests_go_straight_to_feed(page):
    page.goto(BASE + "/")
    page.get_by_text("English", exact=True).click()
    for c in ("Gadgets", "Travel", "Health"):
        page.get_by_test_id(f"intro-{c}").click()
    page.get_by_text("Buy it", exact=True).first.wait_for()  # no button press needed


def test_share_result_card(page):
    """The poster's closed arzi: Share result makes a 1080x1920 image (downloaded where files can't be shared)."""
    page.add_init_script("Object.defineProperty(navigator, 'canShare', { value: undefined })")
    open_app(page, "English")
    page.get_by_text("Buy it", exact=True).first.wait_for()
    page.goto(BASE + "/request/r7")
    # The image maker (72 KB) loads only when Share is tapped, never with the page.
    assert page.evaluate("() => [...document.scripts].some((s) => s.src.includes('html2canvas'))") is False
    page.get_by_test_id("share-result").click()
    card = page.get_by_test_id("result-card")
    card.wait_for()
    text = card.inner_text()
    assert "82%" in text and "said Skip it" in text and "Saved ₹16,995 by not buying" in text, text
    with page.expect_download() as dl:
        page.get_by_test_id("share-result-go").click()
    path = dl.value.path()
    with open(path, "rb") as f:
        head = f.read(24)
    assert head[:8] == b"\x89PNG\r\n\x1a\n", "not a PNG"
    w, h = int.from_bytes(head[16:20], "big"), int.from_bytes(head[20:24], "big")
    assert (w, h) == (1080, 1920), (w, h)
    page.get_by_text("Image saved", exact=False).wait_for()


def test_no_share_result_on_others_arzi(page):
    open_app(page, "English")
    page.get_by_text("Buy it", exact=True).first.wait_for()
    page.goto(BASE + "/request/r1")
    page.get_by_text("Share on WhatsApp").wait_for()
    assert page.get_by_test_id("share-result").count() == 0


def test_ok_to_feature_is_off_unless_ticked(page):
    """Posting asks for the OK to feature the arzi on our social pages: off by default, changeable later."""
    open_app(page, "English")
    page.get_by_text("New request", exact=True).first.click()
    box = page.get_by_test_id("feature-ok")
    assert box.get_attribute("aria-checked") == "false"
    box.click()
    assert box.get_attribute("aria-checked") == "true"
    page.get_by_placeholder("e.g. Noise-cancelling headphones").fill("Feature test headphones")
    page.get_by_placeholder("e.g. 8999").fill("3499")
    page.get_by_placeholder("Need or want? What happened to the old one?").fill("Mine broke last week, need for calls")
    page.get_by_text("Send request", exact=True).click()
    page.get_by_placeholder("you@email.com").fill("tester@example.com")
    page.get_by_text("Send code", exact=True).click()
    page.get_by_placeholder("Code").fill("123456")
    page.get_by_text("Verify", exact=True).click()
    page.get_by_text("Feature test headphones").first.wait_for()
    own = page.get_by_test_id("feature-own")
    assert own.get_attribute("aria-checked") == "true"
    own.click()  # the poster can take the OK back
    assert own.get_attribute("aria-checked") == "false"


def test_ok_to_feature_only_on_your_own_arzi(page):
    open_app(page, "English")
    page.goto(BASE + "/request/r1")
    page.get_by_text("Share on WhatsApp", exact=True).wait_for()
    assert page.get_by_test_id("feature-own").count() == 0


# ── QA sweep, 21 Nov ──────────────────────────────────────────────────────────

def _fresh(page):
    page.goto(BASE + "/?new=1")
    page.get_by_text("English", exact=True).click()
    page.get_by_test_id("intro-go").click()
    page.get_by_text("Buy it", exact=True).first.wait_for()


def _vote(page, i):
    page.get_by_text("Buy it", exact=True).nth(i).click()
    page.get_by_text("You need it", exact=True).click()
    page.wait_for_timeout(200)


def test_post_card_stays_put_and_keeps_typing(page):
    """The 'post yours' card doesn't jump to the next voted card, and what was typed survives more votes."""
    page.add_init_script("localStorage.setItem('rz.votesCast', '5')")  # 5 votes from an earlier visit
    _fresh(page)
    _vote(page, 0)
    _vote(page, 1)
    card = page.get_by_test_id("post-nudge")
    card.wait_for()
    page.get_by_test_id("nudge-item").fill("Standing desk")
    _vote(page, 2)
    page.wait_for_timeout(300)
    buy = page.get_by_text("Buy it", exact=True)
    # still between the 2nd card (where it appeared) and the 3rd (just voted), measured at the same moment
    ys = [buy.nth(1).bounding_box()["y"], card.bounding_box()["y"], buy.nth(2).bounding_box()["y"]]
    assert ys[0] < ys[1] < ys[2], f"the card moved: {ys}"
    assert page.eval_on_selector_all("input", "els => els.some(e => e.value === 'Standing desk')"), "typing lost"


def test_post_card_for_someone_who_voted_on_everything(page):
    _fresh(page)
    for i in range(page.get_by_text("Buy it", exact=True).count()):
        _vote(page, i)
    page.get_by_text("Results", exact=True).click()
    page.get_by_text(re.compile("No results yet|Crowd says|% say buy it")).first.wait_for()
    page.get_by_text("Vote", exact=True).click()
    page.get_by_text(re.compile(r"^You voted \(\d+\)")).wait_for()
    page.get_by_test_id("post-nudge").wait_for()


def test_no_everything_else_heading_on_its_own(page):
    _fresh(page)
    page.get_by_text("Fashion", exact=True).first.click()   # no open Fashion arzi in the demo
    page.wait_for_timeout(400)
    assert page.get_by_text("Everything else", exact=True).count() == 0


def test_shared_link_to_a_removed_arzi(page):
    page.goto(BASE + "/request/doesnotexist?src=wa&lang=en")
    page.get_by_text(re.compile("not found")).wait_for()
    page.get_by_test_id("what-is").wait_for()
    page.get_by_text("Vote on more requests", exact=True).click()
    page.get_by_text("What do you shop for?", exact=True).wait_for()


def test_third_interest_unticked_in_time_stays(page):
    page.goto(BASE + "/")
    page.get_by_text("English", exact=True).click()
    for c in ("Gadgets", "Travel", "Health"):
        page.get_by_test_id(f"intro-{c}").click()
    page.get_by_test_id("intro-Health").click()   # changed mind within the half second
    page.wait_for_timeout(900)
    assert page.get_by_text("What do you shop for?", exact=True).count() == 1


def test_share_open_arzi_to_instagram_story(page):
    """Your open arzi: 'Share to Instagram Story' makes a 1080x1920 'Should I buy this?' image and copies the link (21 Nov)."""
    page.context.grant_permissions(["clipboard-read", "clipboard-write"])
    page.add_init_script("Object.defineProperty(navigator, 'canShare', { value: undefined })")
    open_app(page, "English")
    page.get_by_text("New request", exact=True).first.click()
    page.get_by_placeholder("e.g. Noise-cancelling headphones").fill("Story test speaker")
    page.get_by_placeholder("e.g. 8999").fill("4999")
    page.get_by_placeholder("Need or want? What happened to the old one?").fill("Old one broke, parties every month")
    page.get_by_text("Send request", exact=True).click()
    page.get_by_placeholder("you@email.com").fill("tester@example.com")
    page.get_by_text("Send code", exact=True).click()
    page.get_by_placeholder("Code").fill("123456")
    page.get_by_text("Verify", exact=True).click()
    page.get_by_text("Story test speaker").first.wait_for()
    page.get_by_test_id("share-story").click()
    card = page.get_by_test_id("ask-card")
    card.wait_for()
    text = card.inner_text()
    assert "Should I buy this?" in text and "Story test speaker" in text and "Buy it" in text, text
    page.wait_for_timeout(800)  # the image is made while the preview shows
    with page.expect_download() as dl:
        page.get_by_test_id("share-story-go").click()
    with open(dl.value.path(), "rb") as f:
        head = f.read(24)
    assert head[:8] == b"\x89PNG\r\n\x1a\n"
    assert (int.from_bytes(head[16:20], "big"), int.from_bytes(head[20:24], "big")) == (1080, 1920)
    page.get_by_test_id("share-story-note").wait_for()
    assert "Link copied" in page.get_by_test_id("share-story-note").inner_text()
    copied = page.evaluate("navigator.clipboard.readText()")
    assert "/request/" in copied and "src=igs" in copied, copied


def test_no_story_button_on_others_arzi(page):
    open_app(page, "English")
    page.get_by_text("Buy it", exact=True).first.wait_for()
    page.goto(BASE + "/request/r1")
    page.get_by_text("Share on WhatsApp").wait_for()
    assert page.get_by_test_id("share-story").count() == 0


# ── Google sign-in, 22 Nov (the demo signs in at once; the real site goes to Google and back) ──

def test_google_signin_from_login(page):
    open_app(page, "English")
    page.get_by_text("Buy it", exact=True).first.wait_for()
    page.get_by_text("My requests", exact=True).first.click()
    page.get_by_text("Verify email: post, comment, vote without limits", exact=True).click()
    page.get_by_test_id("google-signin").wait_for()
    assert page.get_by_text("or get a code by email", exact=True).count() == 1
    page.get_by_test_id("google-signin").click()
    page.get_by_test_id("google-signin").wait_for(state="detached")  # back on My requests, signed in
    assert page.get_by_text("Verify email: post, comment, vote without limits", exact=True).count() == 0


def test_google_signin_posts_the_waiting_arzi(page):
    """Fill the form, Send, choose Google: the arzi posts itself once signed in."""
    open_app(page, "English")
    page.get_by_text("New request", exact=True).first.click()
    page.get_by_placeholder("e.g. Noise-cancelling headphones").fill("Google test kettle")
    page.get_by_placeholder("e.g. 8999").fill("1999")
    page.get_by_placeholder("Need or want? What happened to the old one?").fill("Old kettle leaks every morning")
    page.get_by_text("Send request", exact=True).click()
    page.get_by_test_id("google-signin").click()
    page.get_by_text("Share on WhatsApp").wait_for()
    page.get_by_text("Google test kettle").first.wait_for()


def test_new_form_survives_a_reload(page):
    """The form is kept until posted (Google sign-in comes back with a fresh page)."""
    open_app(page, "English")
    page.get_by_text("New request", exact=True).first.click()
    page.get_by_placeholder("e.g. Noise-cancelling headphones").fill("Half written arzi")
    page.get_by_placeholder("Need or want? What happened to the old one?").fill("Still thinking about it")
    page.wait_for_timeout(700)
    page.reload()
    page.get_by_text("New request", exact=True).first.click()
    page.wait_for_function("() => [...document.querySelectorAll('input,textarea')].some((i) => i.value === 'Half written arzi')")


def test_google_that_did_not_finish_reopens_login(page):
    """Back from Google without finishing (e.g. over 5 minutes): login again with a clear message, still a guest."""
    page.add_init_script("sessionStorage.setItem('rz.googleFailed', '1')")
    page.goto(BASE + "/")
    page.get_by_text("English", exact=True).click()
    page.get_by_text("Google sign-in didn't finish. Please try again.", exact=True).wait_for()
    page.get_by_test_id("google-signin").wait_for()
    assert page.get_by_text("Sign in to post, comment and vote freely", exact=True).count() == 1


# ── Link preview on the New form, 25 Nov (the demo answers like the real fetcher) ──

def test_link_preview_fills_the_item(page):
    open_app(page, "English")
    page.get_by_text("New request", exact=True).first.click()
    page.get_by_placeholder("e.g. Noise-cancelling headphones").wait_for()
    page.get_by_placeholder(re.compile("Paste")).fill("Check this out https://amzn.in/d/abc123")
    page.get_by_test_id("link-preview").wait_for()
    assert "Sony WH-1000XM5" in page.get_by_test_id("link-preview").inner_text()
    page.wait_for_function("() => [...document.querySelectorAll('input')].some((i) => i.value.startsWith('Sony WH-1000XM5'))")


def test_link_preview_keeps_what_they_typed(page):
    open_app(page, "English")
    page.get_by_text("New request", exact=True).first.click()
    page.get_by_placeholder("e.g. Noise-cancelling headphones").fill("My own name")
    page.get_by_placeholder(re.compile("Paste")).fill("https://www.amazon.in/dp/B0TEST")
    page.get_by_test_id("link-preview").wait_for()
    assert page.eval_on_selector_all("input", "els => els.some(e => e.value === 'My own name')")


def test_shop_not_allowed_is_said_before_send(page):
    open_app(page, "English")
    page.get_by_text("New request", exact=True).first.click()
    page.get_by_placeholder("e.g. Noise-cancelling headphones").fill("Test speaker")
    page.get_by_placeholder("e.g. 8999").fill("2999")
    page.get_by_placeholder("Need or want? What happened to the old one?").fill("Old one broke last week")
    page.get_by_placeholder(re.compile("Paste")).fill("https://www.example.com/speaker")
    page.get_by_test_id("link-not-allowed").wait_for()
    assert page.get_by_role("button", name="Send request").is_disabled()


def test_shop_photo_on_feed_and_arzi_page(page):
    open_app(page, "English")
    card = page.get_by_text("iPhone 17 Pro (256GB)").first
    card.wait_for()
    # The feed shows a small photo on arzi whose shop link has one, and none on the others.
    assert page.get_by_role("img", name="Photo of iPhone 17 Pro (256GB) from the shop").count() == 1
    assert page.get_by_role("img", name=re.compile("Photo of Raat 1 baje")).count() == 0
    card.click()
    page.wait_for_url(re.compile(r"/request/r1"))
    big = page.get_by_test_id("photo").last
    big.wait_for()
    assert big.bounding_box()["height"] >= 200


def _verify_email(page):
    page.get_by_placeholder("you@email.com").fill("tester@example.com")
    page.get_by_text("Send code", exact=True).click()
    page.get_by_placeholder("Code").fill("123456")
    page.get_by_text("Verify", exact=True).click()


def test_log_out_and_back_in(page):
    open_app(page, "English")
    page.get_by_text("My requests", exact=True).click()
    page.get_by_text(re.compile("^Verify email")).wait_for()
    assert page.get_by_test_id("logout").count() == 0, "guests can't log out: they'd lose everything"
    page.get_by_text(re.compile("^Verify email")).click()
    _verify_email(page)
    page.get_by_text("Verified: tester@example.com").wait_for()
    page.get_by_text("Sneakers (limited drop)").first.wait_for()  # their own arzi

    # A half-written arzi shouldn't be left for the next person on a shared phone.
    page.get_by_text("New request", exact=True).first.click()
    page.get_by_placeholder("e.g. Noise-cancelling headphones").fill("Surprise gift, don't tell")
    page.wait_for_timeout(600)  # the draft is saved on the phone
    page.get_by_text("My requests", exact=True).click()
    page.get_by_test_id("logout").click()

    page.get_by_text("Buy it", exact=True).first.wait_for()  # back on the feed, as a new visitor
    page.wait_for_timeout(500)
    assert page.get_by_text("₹16,995").count() == 0, "the last person's savings are still on top"
    page.get_by_text("My requests", exact=True).click()
    page.get_by_text(re.compile("^Verify email")).wait_for()
    assert page.get_by_text("Verified: tester@example.com").count() == 0
    assert page.get_by_text("Sneakers (limited drop)").count() == 0
    page.get_by_text("New request", exact=True).first.click()
    assert page.get_by_placeholder("e.g. Noise-cancelling headphones").input_value() == ""
    page.reload()  # nor kept on the phone
    page.get_by_text("New request", exact=True).first.click()
    page.get_by_placeholder("e.g. Noise-cancelling headphones").wait_for()
    page.wait_for_timeout(500)
    assert page.get_by_placeholder("e.g. Noise-cancelling headphones").input_value() == ""

    # The same email brings everything back.
    page.get_by_text("My requests", exact=True).click()
    page.get_by_text(re.compile("^Verify email")).click()
    _verify_email(page)
    page.get_by_text("Verified: tester@example.com").wait_for()
    page.get_by_text("Sneakers (limited drop)").first.wait_for()


def test_event_log_follows_the_journey_without_what_was_typed(page):
    page.goto(BASE + "/?src=wa")
    page.get_by_text("English", exact=True).click()
    page.get_by_test_id("intro-go").click()
    page.get_by_text("Buy it", exact=True).first.click()
    page.get_by_text("You need it", exact=True).first.click()
    page.wait_for_timeout(800)
    page.get_by_text("New request", exact=True).first.click()
    page.get_by_placeholder("e.g. Noise-cancelling headphones").fill("Secret blender gift")
    page.get_by_placeholder("e.g. 8999").fill("2499")
    page.get_by_placeholder("Need or want? What happened to the old one?").fill("Old one broke, I make smoothies daily")
    page.get_by_text("Send request", exact=True).click()
    page.get_by_placeholder("you@email.com").fill("tester@example.com")
    page.get_by_text("Send code", exact=True).click()
    page.get_by_placeholder("Code").fill("123456")
    page.get_by_text("Verify", exact=True).click()
    page.get_by_text("Secret blender gift").first.wait_for()
    page.evaluate("async () => { await window.__rzFlush(); await window.__rzFlush(); }")
    ev = page.evaluate("window.__rzEvents || []")
    names = [e["n"] for e in ev]
    for n in ["app_open", "language_picked", "interests_skipped", "feed_seen", "vote_open", "vote_cast",
              "new_open", "new_field", "login_open", "login_method", "login_done", "post_sent"]:
        assert n in names, (n, names)
    opened = next(e for e in ev if e["n"] == "app_open")["p"]
    assert opened["src"] == "wa" and opened["returning"] is False, opened
    assert {e["p"]["field"] for e in ev if e["n"] == "new_field"} >= {"item", "price", "reason"}
    assert next(e for e in ev if e["n"] == "login_open")["p"]["from"] == "new"
    assert len({e["visitor"] for e in ev}) == 1, "one phone, one id"
    sent = json.dumps(ev)
    for private in ["Secret blender", "smoothies", "tester@example.com", "2499"]:
        assert private not in sent, f"{private} was sent"


def _drag(page, el, dx):
    b = el.bounding_box()
    x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + dx, y + 10, steps=12)
    page.mouse.up()


def test_quick_vote_deck(page):
    open_app(page, "English")
    page.get_by_test_id("quick-entry").click()
    card = page.get_by_test_id("deck-card")
    card.wait_for()
    # Swipe right: Buy it, then one tap for the reason, then the crowd's split.
    _drag(page, card, 320)
    page.get_by_test_id("deck-why").get_by_text("Why buy it?").wait_for()
    page.get_by_test_id("reason-need_it").click()
    page.get_by_test_id("deck-note").get_by_text(re.compile(r"You and \d+% said Buy it")).wait_for()
    # Swipe left: Skip it.
    _drag(page, page.get_by_test_id("deck-card"), -320)
    page.get_by_test_id("deck-why").get_by_text("Why skip it?").wait_for()
    page.get_by_test_id("reason-wait_sale").click()
    page.get_by_test_id("deck-note").get_by_text(re.compile(r"said Skip it")).wait_for()
    # A small drag springs back; the buttons do the same as swiping; Undo brings the card back.
    _drag(page, page.get_by_test_id("deck-card"), 40)
    page.wait_for_timeout(500)
    assert page.get_by_test_id("deck-why").count() == 0
    page.get_by_test_id("deck-yes").click()
    page.get_by_test_id("deck-undo").click()
    page.get_by_test_id("deck-card").wait_for()
    page.get_by_test_id("deck-no").click()
    page.get_by_test_id("reason-too_much").click()
    # After three cards: "Your turn", which carries what they type into the New request form.
    page.get_by_test_id("deck-turn").get_by_text("Your turn: what are you about to buy?").wait_for()
    page.get_by_test_id("deck-turn-input").fill("Air fryer")
    page.get_by_test_id("deck-ask").click()
    item = page.get_by_placeholder("e.g. Noise-cancelling headphones")
    item.wait_for()
    assert item.input_value() == "Air fryer"
    # The three votes count on the feed too.
    page.evaluate("async () => { await window.__rzFlush(); }")
    ev = page.evaluate("window.__rzEvents || []")
    assert [e["p"]["side"] for e in ev if e["n"] == "vote_cast"] == ["yes", "no", "no"]
    assert any(e["n"] == "vote_open" and e["p"].get("via") == "deck" for e in ev)
