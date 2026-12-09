import json
import re

from conftest import BASE, IPHONE_UA, LEARNED, deck_vote, drag_vote, home_ready, open_app, open_profile, open_top_arzi, skip_decide


def test_english_by_default_no_language_screen(page):
    """9 Dec, Arpit: no language screen on first open; English until someone changes it."""
    page.goto(BASE + "/")
    page.get_by_test_id("intro-go").wait_for()
    assert page.get_by_text("Choose your language · अपनी भाषा चुनें").count() == 0
    page.get_by_test_id("intro-go").click()
    page.get_by_label("Profile", exact=True).wait_for()


def test_language_picker_hindi(page):
    open_app(page, "हिन्दी")
    page.get_by_label("चौपाल", exact=True).first.wait_for()
    page.get_by_label("प्रोफ़ाइल", exact=True).first.wait_for()


def test_language_picker_hinglish(page):
    open_app(page, "Hinglish")
    page.get_by_label("Chaupal", exact=True).first.wait_for()


def test_language_button_switches_on_the_go(page):
    open_app(page, "English")
    page.get_by_label("Feed", exact=True).first.wait_for()
    page.get_by_label("Change language / भाषा बदलें").first.click()
    page.get_by_text("Hinglish", exact=True).click()
    page.get_by_label("Chaupal", exact=True).first.wait_for()


def test_vote_reveals_results(page):
    """The crowd's split stays hidden until you vote, so it doesn't sway you. After a vote nothing pops up
    (1 Dec); going back to that arzi shows your vote and the split."""
    open_app(page, "English")
    skip_decide(page)
    assert "%" not in page.get_by_test_id("deck-card").inner_text()
    deck_vote(page, "yes")
    for box in ("deck-saved", "deck-note", "deck-ask-why"):
        assert page.get_by_test_id(box).count() == 0, f"{box} shown after a vote"
    page.get_by_test_id("deck-back").click()
    page.get_by_test_id("deck-split").get_by_text(re.compile(r"^You and \d+% said Buy it$")).wait_for()


def test_results_tab(page):
    """Results moved from home to Profile (1 Dec)."""
    open_app(page, "English")
    open_profile(page, "Results")
    page.get_by_text(re.compile(r"No results yet|Crowd says|% say buy it")).first.wait_for()


def test_post_arzi_asks_for_email_then_posts(page):
    open_app(page, "English")
    page.get_by_test_id("tab-new").click()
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
    skip_decide(page)
    open_top_arzi(page)
    page.get_by_text("WhatsApp pe bhejo").click()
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
    home_ready(page)
    page.goto(BASE + "/request/r1")  # fresh load, like tapping the link in WhatsApp
    page.get_by_text("Share on WhatsApp").wait_for()
    assert page.get_by_test_id("all-requests").count() > 0, "no way back to the feed on a shared link"
    page.get_by_test_id("all-requests").click()  # the header's way back (2 Dec: no "Vote on more" button)
    home_ready(page)
    assert page.get_by_text("Share on WhatsApp").count() == 0 or not page.get_by_text("Share on WhatsApp").is_visible()


def test_shared_link_header_back_goes_to_feed(page):
    """On an arzi opened from a shared link, back says where it goes (21 Nov)."""
    open_app(page, "English")
    home_ready(page)
    page.goto(BASE + "/request/r2")
    page.get_by_text("Share on WhatsApp").wait_for()
    page.get_by_test_id("all-requests").click()
    skip_decide(page)
    open_top_arzi(page)  # opened inside the app: no intro strip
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
    page.get_by_label("चौपाल", exact=True).first.wait_for()


def test_first_visit_picks_order_the_feed(page):
    """Language, then "What do you shop for?" in that language; picks come first in the deck, nothing is hidden."""
    page.goto(BASE + "/")
    page.get_by_text("What do you shop for?", exact=True).wait_for()
    page.get_by_test_id("intro-Khana").click()
    page.get_by_text("Show my feed", exact=True).click()
    skip_decide(page)
    top = page.get_by_test_id("deck-card").inner_text()
    assert top.startswith(("Raat 1 baje Biryani order", "Coffee machine")), top[:60]  # a Food arzi
    page.reload()  # asked once only
    home_ready(page)
    assert page.get_by_text("What do you shop for?").count() == 0


def test_english_mode_is_english(page):
    open_app(page, "English")
    skip_decide(page)
    body = page.inner_text("body")
    assert "arzi" not in body, "Hinglish word in English mode: arzi"
    assert "1 opinions" not in body


def test_names_never_change_with_language(page):
    """A person's random name is their identity: the same in every language. (Read on the arzi page since
    1 Dec, when the deck card stopped showing who asked; Arpit OK'd moving this check. Since 2 Dec the arzi
    page doesn't say who asked either, and later that day the Block link stopped naming them too, so the
    names are read off the opinions; Arpit OK'd both moves.)"""
    open_app(page, "English")
    skip_decide(page)
    deck_vote(page, "no")  # past Goa to the iPhone arzi, which has opinions
    open_top_arzi(page)
    page.get_by_text("What people say (2)").wait_for()
    names = re.findall(r"(?:Kanjoos|Bachat|Sasta|Samajhdar|Chillar|Hisaabi|Sabar) [A-Za-z]+ \d+", page.inner_text("body"))
    assert names, "expected the usual random names"
    page.locator('[aria-label="Change language / भाषा बदलें"] >> visible=true').first.click()
    page.get_by_text("हिन्दी", exact=True).last.click()
    page.get_by_text("इस व्यक्ति को ब्लॉक करें").first.wait_for()
    assert all(n in page.inner_text("body") for n in names), names


def test_page_shell_and_no_icon_font(page):
    """A placeholder shows before the app starts, and no 380 KB icon font is downloaded."""
    fonts = []
    page.on("request", lambda r: fonts.append(r.url) if r.url.endswith(".ttf") else None)
    open_app(page, "English")
    home_ready(page)
    assert not [f for f in fonts if "Ionicons" in f], fonts
    html = page.request.get(page.url.split("#")[0]).text()
    assert 'class="boot"' in html and "preconnect" in html


def test_no_emojis_in_the_interface(page):
    """Icons, not emojis: emojis look different on every phone. (Shared WhatsApp messages may keep theirs.)"""
    emoji = re.compile("[\U0001F300-\U0001FAFF\u2600-\u27BF\u2705\u274C]")
    open_app(page, "English")
    home_ready(page)
    for tab in ["tab-feed", "tab-new", "tab-mine"]:
        page.get_by_test_id(tab).click()
        page.wait_for_timeout(400)
        body = page.inner_text("body")
        # user-written text (demo arzi and comments) may contain emojis; check the app's own words only
        own = [l for l in body.split("\n") if emoji.search(l) and not re.search(r"[a-z]{4,} [a-z]{4,} [a-z]{4,}", l.lower())]
        assert not own, f"emoji in the interface on {tab}: {own}"


def test_verified_voters_not_shown_yet(page):
    """Verified votes are counted but not shown until Arpit says so (18 Nov)."""
    open_app(page, "English")
    open_profile(page, "Results")
    page.get_by_text(re.compile(r"% say buy it$")).first.wait_for()
    assert "Verified voters" not in page.inner_text("body")


def test_reason_comes_with_the_drag(page):
    """Dragging slowly shows that side's reasons down the edge; resting on one locks it; letting go votes
    with it (1 Dec)."""
    open_app(page, "English")
    skip_decide(page)
    drag_vote(page, "yes", 1, release=False)
    assert page.get_by_test_id("reason-locked").inner_text() == "✓ Worth the price"
    for r in ("You need it", "Treat yourself"):
        page.get_by_text(r, exact=True).wait_for()
    assert page.get_by_text("Wait for a sale", exact=True).count() == 0, "Skip reasons shown for Buy it"
    page.mouse.move(195, 300, steps=10)  # back to the middle: no vote
    page.mouse.up()
    page.wait_for_timeout(500)
    drag_vote(page, "yes", 1)
    drag_vote(page, "no", 0)
    page.evaluate("async () => { await window.__rzFlush(); }")
    cast = [{"side": e["p"]["side"], "reason": e["p"]["reason"]} for e in page.evaluate("window.__rzEvents || []") if e["n"] == "vote_cast"]
    assert cast == [{"side": "yes", "reason": "worth_price"}, {"side": "no", "reason": "dont_need"}], cast


def test_reasons_tally_after_voting(page):
    """On the arzi page, once you've voted, you see why people voted, your reason included. Voting there
    takes you back to the deck (1 Dec), which says how your vote compares."""
    open_app(page, "English")
    home_ready(page)
    page.goto(BASE + "/request/r1")
    page.get_by_text("Share on WhatsApp").wait_for()
    assert page.get_by_text("Why people voted").count() == 0, "reasons shown before voting"
    page.get_by_test_id("vote-no").click()
    page.get_by_text("Wait for a sale", exact=True).click()
    page.wait_for_url(re.compile(r"/$"))
    home_ready(page)
    assert "/request/" not in page.url
    open_profile(page, "Results")  # (a reload would reset the demo, so reopen it from the app)
    page.get_by_test_id("mine-page").get_by_text("iPhone 17 Pro (256GB)").first.click()
    tally = page.get_by_test_id("reason-tally")
    tally.wait_for()
    text = tally.inner_text()
    assert "Why people voted" in text and "Wait for a sale" in text and "Don't need it" in text, text
    # Votes from before reasons existed have none: the tally says how many votes it covers.
    assert re.search(r"From \d+ of \d+ votes", text), text


def test_voting_on_the_arzi_page_returns_to_the_deck(page):
    open_app(page, "English")
    skip_decide(page)
    assert "asked by" not in page.get_by_test_id("deck-card").inner_text()  # no space spent on who asked
    open_top_arzi(page)
    page.get_by_test_id("vote-row").wait_for()
    assert "asked by" not in page.inner_text("body")  # 2 Dec: the arzi page doesn't say it either
    assert page.get_by_text("Block this person", exact=True).count() == 1  # nor does Block (2 Dec)
    page.get_by_test_id("vote-yes").click()
    page.get_by_test_id("reason-need_it").click()
    page.wait_for_url(re.compile(r"/$"))
    page.wait_for_timeout(300)
    assert "Goa trip with college friends" not in page.get_by_test_id("deck-card").inner_text(), "voted arzi still on top"
    page.wait_for_timeout(800)  # the reload after coming back keeps the deck where it is
    assert "Goa trip with college friends" not in page.get_by_test_id("deck-card").inner_text()
    page.get_by_test_id("deck-back").click()  # and Back brings it back, with that vote
    page.get_by_test_id("deck-you-said").get_by_text("You said Buy it · You need it. Swipe to change").wait_for()
    # 3 Dec: the banner stays inside the card (it used to run off both sides) and off the title.
    page.wait_for_timeout(700)  # the card slides back in first
    said, card = page.get_by_test_id("deck-you-said").bounding_box(), page.get_by_test_id("deck-card").bounding_box()
    assert card["x"] <= said["x"] and said["x"] + said["width"] <= card["x"] + card["width"], (said, card)
    assert said["y"] > card["y"] + card["height"] / 2, "banner covers the top of the card"


def test_reasons_in_hinglish(page):
    open_app(page, "Hinglish")
    skip_decide(page)
    drag_vote(page, "yes", 0, release=False, rest=False)
    page.get_by_text(re.compile("Zaroorat hai$")).first.wait_for()
    page.mouse.move(195, 300, steps=10)
    page.mouse.up()
    page.wait_for_timeout(500)
    drag_vote(page, "no", 1, release=False, rest=False)
    page.get_by_text(re.compile("Sale ka wait karo$")).first.wait_for()


def test_my_requests_has_post_button(page):
    open_app(page, "English")
    page.get_by_test_id("tab-mine").click()
    page.get_by_text(re.compile("^Verify email")).wait_for()   # My requests is open
    page.get_by_test_id("mine-post").click()
    page.get_by_text("What do you want to buy?").wait_for()


def test_hidden_posts_reach_nobody_but_admins(page):
    open_app(page, "English")
    home_ready(page)
    body = page.inner_text("body")
    assert "Something reported three times" not in body and "Spam from a banned account" not in body
    page.get_by_test_id("tab-mine").click()
    page.get_by_text(re.compile("^Verify email")).wait_for()   # My requests is open
    assert page.get_by_text(re.compile("Hidden and banned posts")).count() == 0, "admin link shown to a non-admin"


def test_admin_hidden_posts_out_of_feed(page):
    """Admins: hidden and banned people's arzi stay out of the feed, on their own page (19 Nov)."""
    page.goto(BASE + "/?admin=1")
    page.get_by_test_id("intro-go").click()  # skip "What do you shop for?"
    home_ready(page)
    body = page.inner_text("body")
    assert "Something reported three times" not in body and "Spam from a banned account" not in body, "hidden arzi in the admin feed"
    open_profile(page, "Results")
    page.get_by_text(re.compile(r"% say buy it$")).first.wait_for()
    assert "Spam from a banned account" not in page.inner_text("body")
    page.get_by_text("Hidden and banned posts (2)").click()
    page.get_by_text("Something reported three times").wait_for()
    page.get_by_text("Spam from a banned account").wait_for()
    page.get_by_text(re.compile("^Hidden \\(only admins")).wait_for()
    page.get_by_text(re.compile("^Banned")).wait_for()


def test_savings_always_on_top(page):
    """One constant thing on top of Home and New request: savings, as a slim bar so the deck gets the screen."""
    page.goto(BASE + "/?new=1")  # a brand-new person
    page.get_by_test_id("intro-go").click()  # skip "What do you shop for?"
    header = page.get_by_test_id("savings-header")
    header.wait_for()
    assert "₹0" in header.inner_text() and "Saved so far" in header.inner_text()
    assert header.bounding_box()["height"] < 70, header.bounding_box()
    page.mouse.move(195, 500)
    page.mouse.wheel(0, 600)
    page.wait_for_timeout(400)
    assert header.is_visible(), "savings header scrolled away"
    header.click()                                                    # tap: My requests
    page.get_by_text(re.compile("^Verify email")).wait_for()
    page.get_by_test_id("tab-new").click()
    page.get_by_text("What do you want to buy?").wait_for()
    # Tabs stay mounted, so count the headers in view: home's and this page's.
    assert page.locator('[data-testid="savings-header"] >> visible=true').count() >= 2, "no savings on New request"


def test_no_post_button_on_top(page):
    """5 Dec, Arpit: no Post button in the top row (the ⊕ tab below already posts); the tab still opens the form."""
    open_app(page, "English")
    home_ready(page)
    assert page.get_by_test_id("post-button").count() == 0
    page.get_by_test_id("tab-new").click()
    page.get_by_text("What do you want to buy?").wait_for()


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
    home_ready(page)
    assert page.get_by_test_id("decide-card").count() == 0, "asked again after answering"


def test_still_deciding_asks_only_once(page):
    open_app(page, "English")
    page.get_by_test_id("decide-card").get_by_text("Still deciding", exact=True).click()
    page.get_by_test_id("decide-card").wait_for(state="detached")
    page.reload()
    home_ready(page)
    assert page.get_by_test_id("decide-card").count() == 0
    page.get_by_test_id("tab-mine").click()
    page.get_by_text("What did you finally do?").first.wait_for()   # still answerable there


def test_three_interests_go_straight_to_feed(page):
    page.goto(BASE + "/")
    for c in ("Gadgets", "Travel", "Health"):
        page.get_by_test_id(f"intro-{c}").click()
    home_ready(page)  # no button press needed


def test_share_result_card(page):
    """The poster's closed arzi: Share result makes a 1080x1920 image (downloaded where files can't be shared)."""
    page.add_init_script("Object.defineProperty(navigator, 'canShare', { value: undefined })")
    open_app(page, "English")
    home_ready(page)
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
    home_ready(page)
    page.goto(BASE + "/request/r1")
    page.get_by_text("Share on WhatsApp").wait_for()
    assert page.get_by_test_id("share-result").count() == 0


def test_ok_to_feature_is_off_unless_ticked(page):
    """Posting asks for the OK to feature the arzi on our social pages: off by default, changeable later."""
    open_app(page, "English")
    page.get_by_test_id("tab-new").click()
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

def test_shared_link_to_a_removed_arzi(page):
    page.goto(BASE + "/request/doesnotexist?src=wa&lang=en")
    page.get_by_text(re.compile("not found")).wait_for()
    page.get_by_test_id("what-is").wait_for()
    page.get_by_text("Vote on more requests", exact=True).click()
    page.get_by_text("What do you shop for?", exact=True).wait_for()


def test_third_interest_unticked_in_time_stays(page):
    page.goto(BASE + "/")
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
    page.get_by_test_id("tab-new").click()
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
    home_ready(page)
    page.goto(BASE + "/request/r1")
    page.get_by_text("Share on WhatsApp").wait_for()
    assert page.get_by_test_id("share-story").count() == 0


# ── Google sign-in, 22 Nov (the demo signs in at once; the real site goes to Google and back) ──

def test_google_signin_from_login(page):
    open_app(page, "English")
    home_ready(page)
    page.get_by_test_id("tab-mine").click()
    page.get_by_text("Verify email: post, comment, vote without limits", exact=True).click()
    page.get_by_test_id("google-signin").wait_for()
    assert page.get_by_text("or get a code by email", exact=True).count() == 1
    page.get_by_test_id("google-signin").click()
    page.get_by_test_id("google-signin").wait_for(state="detached")  # back on Profile, signed in
    assert page.get_by_text("Verify email: post, comment, vote without limits", exact=True).count() == 0


def test_google_signin_posts_the_waiting_arzi(page):
    """Fill the form, Send, choose Google: the arzi posts itself once signed in."""
    open_app(page, "English")
    page.get_by_test_id("tab-new").click()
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
    page.get_by_test_id("tab-new").click()
    page.get_by_placeholder("e.g. Noise-cancelling headphones").fill("Half written arzi")
    page.get_by_placeholder("Need or want? What happened to the old one?").fill("Still thinking about it")
    page.wait_for_timeout(700)
    page.reload()
    page.get_by_test_id("tab-new").click()
    page.wait_for_function("() => [...document.querySelectorAll('input,textarea')].some((i) => i.value === 'Half written arzi')")


def test_google_that_did_not_finish_reopens_login(page):
    """Back from Google without finishing (e.g. over 5 minutes): login again with a clear message, still a guest."""
    page.add_init_script("sessionStorage.setItem('rz.googleFailed', '1')")
    page.goto(BASE + "/")
    page.get_by_text("Google sign-in didn't finish. Please try again.", exact=True).wait_for()
    page.get_by_test_id("google-signin").wait_for()
    assert page.get_by_text("Sign in to post, comment and vote freely", exact=True).count() == 1


# ── Link preview on the New form, 25 Nov (the demo answers like the real fetcher) ──

def test_link_preview_fills_the_item(page):
    open_app(page, "English")
    page.get_by_test_id("tab-new").click()
    page.get_by_placeholder("e.g. Noise-cancelling headphones").wait_for()
    page.get_by_placeholder(re.compile("Paste")).fill("Check this out https://amzn.in/d/abc123")
    page.get_by_test_id("link-preview").wait_for()
    assert "Sony WH-1000XM5" in page.get_by_test_id("link-preview").inner_text()
    page.wait_for_function("() => [...document.querySelectorAll('input')].some((i) => i.value.startsWith('Sony WH-1000XM5'))")


def test_link_preview_keeps_what_they_typed(page):
    open_app(page, "English")
    page.get_by_test_id("tab-new").click()
    page.get_by_placeholder("e.g. Noise-cancelling headphones").fill("My own name")
    page.get_by_placeholder(re.compile("Paste")).fill("https://www.amazon.in/dp/B0TEST")
    page.get_by_test_id("link-preview").wait_for()
    assert page.eval_on_selector_all("input", "els => els.some(e => e.value === 'My own name')")


def test_shop_not_allowed_is_said_before_send(page):
    open_app(page, "English")
    page.get_by_test_id("tab-new").click()
    page.get_by_placeholder("e.g. Noise-cancelling headphones").fill("Test speaker")
    page.get_by_placeholder("e.g. 8999").fill("2999")
    page.get_by_placeholder("Need or want? What happened to the old one?").fill("Old one broke last week")
    page.get_by_placeholder(re.compile("Paste")).fill("https://www.example.com/speaker")
    page.get_by_test_id("link-not-allowed").wait_for()
    assert page.get_by_role("button", name="Send request").is_disabled()


def test_shop_photo_on_feed_and_arzi_page(page):
    """A shop photo, when the server found one: big on the deck card and on the arzi page."""
    open_app(page, "English")
    skip_decide(page)
    card = page.get_by_test_id("deck-card")
    for _ in range(7):
        if "iPhone 17 Pro (256GB)" in card.inner_text():
            break
        deck_vote(page, "no")
    assert card.get_by_role("img", name="Photo of iPhone 17 Pro (256GB) from the shop").count() == 1
    open_top_arzi(page)
    page.wait_for_url(re.compile(r"/request/r1"))
    big = page.get_by_test_id("photo").last
    big.wait_for()
    assert big.bounding_box()["height"] >= 200
    # 2 Dec, Arpit: a tap on the picture opens nothing; the shop has its own link button.
    pages = len(page.context.pages)
    big.click()
    page.wait_for_timeout(600)
    assert len(page.context.pages) == pages, "the photo opened the shop"
    assert "/request/r1" in page.url


def _verify_email(page):
    page.get_by_placeholder("you@email.com").fill("tester@example.com")
    page.get_by_text("Send code", exact=True).click()
    page.get_by_placeholder("Code").fill("123456")
    page.get_by_text("Verify", exact=True).click()


def test_log_out_and_back_in(page):
    open_app(page, "English")
    page.get_by_test_id("tab-mine").click()
    page.get_by_text(re.compile("^Verify email")).wait_for()
    assert page.get_by_test_id("logout").count() == 0, "guests can't log out: they'd lose everything"
    page.get_by_text(re.compile("^Verify email")).click()
    _verify_email(page)
    page.get_by_text("Verified: tester@example.com").wait_for()
    page.get_by_text("Sneakers (limited drop)").first.wait_for()  # their own arzi

    # A half-written arzi shouldn't be left for the next person on a shared phone.
    page.get_by_test_id("tab-new").click()
    page.get_by_placeholder("e.g. Noise-cancelling headphones").fill("Surprise gift, don't tell")
    page.wait_for_timeout(600)  # the draft is saved on the phone
    page.get_by_test_id("tab-mine").click()
    page.get_by_test_id("logout").click()

    home_ready(page)  # back home, as a new visitor
    page.wait_for_timeout(500)
    assert "₹16,995" not in page.get_by_test_id("savings-header").first.inner_text(), "the last person's savings are still on top"
    page.get_by_test_id("tab-mine").click()
    page.get_by_text(re.compile("^Verify email")).wait_for()
    assert page.get_by_text("Verified: tester@example.com").count() == 0
    page.get_by_test_id("mine-page").get_by_text("My requests", exact=True).click()
    assert page.get_by_test_id("mine-page").get_by_text("Sneakers (limited drop)").count() == 0
    page.get_by_test_id("tab-new").click()
    assert page.get_by_placeholder("e.g. Noise-cancelling headphones").input_value() == ""
    page.reload()  # nor kept on the phone
    page.get_by_test_id("tab-new").click()
    page.get_by_placeholder("e.g. Noise-cancelling headphones").wait_for()
    page.wait_for_timeout(500)
    assert page.get_by_placeholder("e.g. Noise-cancelling headphones").input_value() == ""

    # The same email brings everything back.
    page.get_by_test_id("tab-mine").click()
    page.get_by_text(re.compile("^Verify email")).click()
    _verify_email(page)
    page.get_by_text("Verified: tester@example.com").wait_for()
    page.get_by_text("Sneakers (limited drop)").first.wait_for()


def test_event_log_follows_the_journey_without_what_was_typed(page):
    page.goto(BASE + "/?src=wa")
    page.get_by_test_id("intro-go").click()
    skip_decide(page)
    deck_vote(page, "yes")
    page.get_by_test_id("tab-new").click()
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
    for n in ["app_open", "interests_skipped", "feed_seen", "vote_open", "vote_cast",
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


def test_home_is_the_deck(page):
    """Home is a swipe deck (1 Dec): right = Buy it, left = Skip it, with the reason from the same drag;
    'Your turn' after the third card; Results live on Profile."""
    open_app(page, "English")
    skip_decide(page)
    card = page.get_by_test_id("deck-card")
    assert "Goa trip with college friends" in card.inner_text()
    _drag(page, card, 40)  # a small drag springs back and opens nothing
    page.wait_for_timeout(500)
    assert "/request/" not in page.url
    assert "Goa trip with college friends" in page.get_by_test_id("deck-card").inner_text()
    drag_vote(page, "yes", 0)
    drag_vote(page, "no", 1)
    deck_vote(page, "no")
    # After three cards: "Your turn", which carries what they type into the New request form.
    page.get_by_test_id("deck-turn").get_by_text("Your turn: what are you about to buy?").wait_for()
    page.get_by_test_id("deck-turn-input").fill("Air fryer")
    page.get_by_test_id("deck-ask").click()
    field = page.get_by_placeholder("e.g. Noise-cancelling headphones")
    field.wait_for()
    assert field.input_value() == "Air fryer"
    page.evaluate("async () => { await window.__rzFlush(); }")
    ev = page.evaluate("window.__rzEvents || []")
    assert [e["p"]["side"] for e in ev if e["n"] == "vote_cast"] == ["yes", "no", "no"]
    assert any(e["n"] == "vote_open" and e["p"].get("via") == "deck" for e in ev)
    # The three votes are listed on Profile; back home, "Not now" skips Your turn; the end says so.
    open_profile(page, "Results")
    page.get_by_text("You voted (3) · still open").wait_for()
    page.get_by_test_id("tab-feed").click()
    for _ in range(10):
        if page.get_by_test_id("deck-done").count():
            break
        if page.get_by_test_id("deck-later").count():
            page.get_by_test_id("deck-later").click()
            page.wait_for_timeout(400)
        else:
            deck_vote(page, "yes")
    page.get_by_test_id("deck-done").wait_for()
    page.get_by_test_id("deck-post").wait_for()
    page.get_by_test_id("deck-results").click()                    # how the others ended
    page.get_by_text(re.compile(r"% say buy it$")).first.wait_for()


def test_finger_scrolls_the_card_and_swipes_it(browser, server):
    """On a phone: up-down scrolls inside the card, sideways is the vote (iPhone Chrome size, 1 Dec)."""
    ctx = browser.new_context(viewport={"width": 393, "height": 662}, has_touch=True, is_mobile=True)
    ctx.add_init_script(LEARNED)
    page = ctx.new_page()
    page.goto(BASE + "/")
    page.get_by_test_id("intro-go").click()
    skip_decide(page)
    cdp = ctx.new_cdp_session(page)

    def finger(x, y, dx, dy):
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
        for i in range(1, 16):
            cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x + dx * i / 15, "y": y + dy * i / 15}]})
            page.wait_for_timeout(16)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})

    page.get_by_test_id("deck-no").click()  # Goa fits on screen; the iPhone card (picture) needs scrolling
    page.wait_for_timeout(500)
    card = page.get_by_test_id("deck-card")
    b = card.bounding_box()
    # The whole card and both buttons fit above the floating tab bar (44 tall, 10 above the bottom edge).
    assert page.get_by_test_id("deck-yes").bounding_box()["y"] + 64 <= 662 - 54, page.get_by_test_id("deck-yes").bounding_box()
    finger(b["x"] + 150, b["y"] + 300, 4, -200)
    page.wait_for_timeout(400)
    scrolled = page.evaluate("() => Math.max(...[...document.querySelectorAll('[data-testid=deck-card] *')].map(e => e.scrollTop))")
    assert scrolled > 50, scrolled
    assert "iPhone 17 Pro" in card.inner_text(), "a scroll counted as a vote"
    finger(b["x"] + 120, b["y"] + 200, 260, 20)
    page.wait_for_timeout(500)
    page.evaluate("async () => { await window.__rzFlush(); }")
    assert [e["p"]["side"] for e in page.evaluate("window.__rzEvents || []") if e["n"] == "vote_cast"] == ["no", "yes"]
    assert "/request/" not in page.url
    ctx.close()


def test_reason_is_picked_instantly(page):
    """4 Dec, Arpit ("instant"): the reason at the finger's height is picked at once and the stamp says so;
    moving to another picks that one; letting go votes with it. (Until 4 Dec it needed a ⅓ s rest.)"""
    open_app(page, "English")
    skip_decide(page)
    drag_vote(page, "yes", 0, release=False, rest=False)
    assert page.get_by_test_id("reason-locked").inner_text() == "✓ You need it"
    b = page.get_by_test_id("deck-card").bounding_box()
    page.mouse.move(b["x"] + b["width"] / 2 + 200, b["y"] + b["height"] * 0.65, steps=6)  # down to the next one
    assert page.get_by_test_id("reason-locked").inner_text() == "✓ Worth the price"
    assert "Worth the price" in page.get_by_test_id("reason-picked").inner_text()  # on the stamp
    page.mouse.up()
    page.wait_for_timeout(500)
    page.evaluate("async () => { await window.__rzFlush(); }")
    cast = [{"side": e["p"]["side"], "reason": e["p"]["reason"]} for e in page.evaluate("window.__rzEvents || []") if e["n"] == "vote_cast"]
    assert cast == [{"side": "yes", "reason": "worth_price"}], cast


def test_back_button_brings_the_last_arzi_back(page):
    """Back (1 Dec): the last arzi comes back showing your vote; swiping again changes it, and it never
    uses up a guest vote."""
    open_app(page, "English")
    skip_decide(page)
    assert page.get_by_test_id("deck-back").count() == 0  # nothing to go back to yet
    drag_vote(page, "yes", 0)  # Goa: Buy it, reason from the rail
    deck_vote(page, "no")      # iPhone: Skip it, no reason
    page.get_by_test_id("deck-back").click()
    page.get_by_test_id("deck-you-said").get_by_text("You said Skip it. Swipe to change").wait_for()
    assert "iPhone 17 Pro (256GB)" in page.get_by_test_id("deck-card").inner_text()
    page.get_by_test_id("deck-back").click()  # and once more: Goa, with its reason
    page.get_by_test_id("deck-you-said").get_by_text("You said Buy it · You need it. Swipe to change").wait_for()
    deck_vote(page, "yes")  # same way again: the reason stays
    deck_vote(page, "yes")  # iPhone again: changed to Buy it
    page.evaluate("async () => { await window.__rzFlush(); }")
    cast = [{"side": e["p"]["side"], "reason": e["p"]["reason"]} for e in page.evaluate("window.__rzEvents || []") if e["n"] == "vote_cast"]
    assert cast[-2:] == [{"side": "yes", "reason": "need_it"}, {"side": "yes", "reason": None}], cast
    open_profile(page, "Results")
    page.get_by_text("You voted (2) · still open").wait_for()  # two arzi, not four votes




def test_letting_go_on_a_reason_votes(page):
    """With the finger on a reason, letting go votes even before the card is a third of the way out
    (1 Dec); since 4 Dec the reason counts without resting on it."""
    open_app(page, "English")
    skip_decide(page)
    for rest, want in ((True, "need_it"), (False, "need_it")):
        card = page.get_by_test_id("deck-card")
        b = card.bounding_box()
        x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
        ry = b["y"] + b["height"] * 0.42  # "You need it"
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 50, y, steps=6)
        page.mouse.move(x + 85, ry, steps=6)  # out only a quarter of the screen, at the reason's height
        page.wait_for_timeout(500 if rest else 60)
        page.mouse.up()
        page.wait_for_timeout(500)
        page.evaluate("async () => { await window.__rzFlush(); }")
        cast = [{"side": e["p"]["side"], "reason": e["p"]["reason"]} for e in page.evaluate("window.__rzEvents || []") if e["n"] == "vote_cast"]
        assert cast and cast[-1] == {"side": "yes", "reason": want}, cast
    assert len(cast) == 2


def test_card_with_photo_shows_the_whole_text(page):
    """3 Dec, Arpit: photo cards show the whole Why and Cheaper too (no "..."); the card scrolls for them."""
    open_app(page, "English")
    skip_decide(page)
    deck_vote(page, "no")  # past Goa to the iPhone arzi (photo)
    lines = page.get_by_test_id("deck-card").get_by_test_id("arzi-lines")
    assert lines.inner_text().count("office mein naya le aaye hain") == 1
    for el in lines.locator("div").all():
        clamp = el.evaluate("e => getComputedStyle(e).webkitLineClamp")
        assert clamp in ("none", "", None), clamp


def test_card_without_photo_shows_everything(page):
    """2 Dec, Arpit: a card without a photo has the room, so Why and Cheaper are shown in full, in large
    type (the 2-line / 1-line cut is only for cards with a photo)."""
    open_app(page, "English")
    skip_decide(page)
    card = page.get_by_test_id("deck-card")
    card.get_by_text("Goa trip with college friends").wait_for()
    full = card.get_by_test_id("arzi-full")
    full.get_by_text("5 saal se plan ban raha hai, is baar sab ready hain. Savings se jayega, EMI nahi.", exact=True).wait_for()
    full.get_by_text("Gokarna — sasta aur kam crowd", exact=True).wait_for()
    assert card.get_by_test_id("arzi-lines").count() == 0
    why = full.get_by_text("5 saal se plan", exact=False).first
    assert page.evaluate("e => getComputedStyle(e).webkitLineClamp", why.element_handle()) in ("none", "", None)


def test_deck_card_is_just_the_arzi(page):
    """The deck card (1 Dec): item and price on top, the picture, then Why and Cheaper; no category, time
    or vote count."""
    open_app(page, "English")
    skip_decide(page)
    deck_vote(page, "no")  # Goa (no picture) → the iPhone, with one
    card = page.get_by_test_id("deck-card")
    card.get_by_role("img", name="Photo of iPhone 17 Pro (256GB) from the shop").wait_for()
    text = card.inner_text()
    assert text.startswith("iPhone 17 Pro (256GB)\n₹1,34,900"), text[:80]
    lines = card.get_by_test_id("arzi-lines").inner_text()
    assert lines.startswith("Why: Mera iPhone 13") and "Cheaper: Battery change" in lines, lines
    for junk in ("Gadgets", "votes", "Vote to see", " · "):
        assert junk not in text.split("Opinions")[0], junk


def test_tinder_style_buttons_under_the_card(page):
    """Under the card, not over it (1 Dec): back, Skip it, Buy it, opinions."""
    open_app(page, "English")
    skip_decide(page)
    card = page.get_by_test_id("deck-card").bounding_box()
    for b in ("deck-no", "deck-yes", "deck-opinions"):
        assert page.get_by_test_id(b).bounding_box()["y"] >= card["y"] + card["height"], b
    page.get_by_test_id("deck-opinions").click()
    page.wait_for_url(re.compile(r"/request/"))
    page.get_by_test_id("comment-input").wait_for()
    page.wait_for_timeout(300)
    # Ready to type: the opinion box has the focus (on an iPhone, the keyboard is up).
    assert page.evaluate("document.activeElement && document.activeElement.getAttribute('data-testid')") == "comment-input"
    assert page.locator("input[aria-hidden=true]").count() == 0  # the stand-in box is gone


def test_tap_on_a_card_opens_the_arzi(page):
    open_app(page, "English")
    skip_decide(page)
    page.get_by_test_id("deck-card").get_by_text("Goa trip with college friends").click()
    page.wait_for_url(re.compile(r"/request/"))
    page.get_by_text("Share on WhatsApp").wait_for()


def test_arzi_page_votes_sit_around_whatsapp(page):
    """2 Dec: no separate box for the votes. ✕ [Share on WhatsApp] ✓ in one row, and before you vote no
    vote count or time left."""
    open_app(page, "English")
    skip_decide(page)
    page.get_by_test_id("deck-card").get_by_text("Goa trip with college friends").click()
    page.wait_for_url(re.compile(r"/request/"))
    row = page.get_by_test_id("vote-row")
    row.wait_for()
    no, wa, yes = (page.get_by_test_id("vote-no").bounding_box(), row.get_by_text("Share on WhatsApp").bounding_box(),
                   page.get_by_test_id("vote-yes").bounding_box())
    assert no["x"] + no["width"] <= wa["x"] and wa["x"] + wa["width"] <= yes["x"], (no, wa, yes)
    assert abs((no["y"] + no["height"] / 2) - (wa["y"] + wa["height"] / 2)) < 12, "WhatsApp not level with the buttons"
    assert page.get_by_text("Share on WhatsApp").count() == 1
    body = page.locator("body").inner_text()
    assert "Vote to see" not in body and not re.search(r"\b\d+h left\b", body), "vote count or time left shown"
    assert re.search(r"\b\d+ votes\b", body) is None, "vote count shown before voting"


# A stand-in for the iPhone keyboard: the page keeps its height, only the visible part shrinks.
FAKE_KEYBOARD = """
(() => {
  const v = new EventTarget();
  Object.assign(v, { width: innerWidth, height: innerHeight, offsetTop: 0, offsetLeft: 0, pageTop: 0, pageLeft: 0, scale: 1 });
  Object.defineProperty(window, 'visualViewport', { value: v, configurable: true });
  window.__kb = (h) => { v.height = h; v.dispatchEvent(new Event('resize')); };
})();
"""


def test_arzi_page_scrolls_with_the_keyboard_up(browser, server):
    """2 Dec, Arpit: with the keyboard up (opinions button) the arzi page must scroll, keyboard staying up.
    While typing, the page itself and the app are sized to the visible part, so a drag reaches the arzi."""
    ctx = browser.new_context(user_agent=IPHONE_UA, viewport={"width": 393, "height": 662}, has_touch=True, is_mobile=True)
    ctx.add_init_script(LEARNED)
    ctx.add_init_script(FAKE_KEYBOARD)
    page = ctx.new_page()
    page.goto(BASE + "/")
    page.get_by_test_id("intro-go").click()
    skip_decide(page)
    cdp = ctx.new_cdp_session(page)

    def finger(x, y, dx, dy):
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
        for i in range(1, 16):
            cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x + dx * i / 15, "y": y + dy * i / 15}]})
            page.wait_for_timeout(16)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})

    focused = "document.activeElement && document.activeElement.getAttribute('data-testid')"
    sizes = "[document.documentElement.style.height, document.body.style.height, document.getElementById('root').style.height]"
    page.get_by_test_id("deck-no").click()  # the iPhone arzi (photo): a page long enough to scroll
    page.wait_for_timeout(500)
    page.get_by_test_id("deck-opinions").tap()
    page.wait_for_url(re.compile(r"/request/"))
    page.get_by_test_id("vote-row").wait_for()
    page.wait_for_timeout(500)
    assert page.evaluate(focused) == "comment-input"
    seen = 662 - 300
    page.evaluate(f"window.__kb({seen})")
    page.wait_for_timeout(100)
    assert page.evaluate(sizes) == [f"{seen}px"] * 3, page.evaluate(sizes)
    box = page.get_by_test_id("comment-input").bounding_box()
    assert box["y"] + box["height"] <= seen, "opinion box under the keyboard"
    y0 = page.get_by_test_id("vote-row").bounding_box()["y"]
    finger(200, 200, 3, -120)
    page.wait_for_timeout(500)
    assert page.get_by_test_id("vote-row").bounding_box()["y"] < y0 - 60, "page did not scroll"
    assert page.evaluate(focused) == "comment-input", "keyboard closed on a drag"
    # Keyboard down: everything back to normal.
    page.evaluate("document.activeElement.blur(); window.__kb(662)")
    page.wait_for_timeout(500)
    assert page.evaluate(sizes) == ["", "", ""]
    # Pinch-zoom (visible part shrinks, nobody typing) changes nothing.
    page.evaluate(f"window.__kb({seen})")
    page.wait_for_timeout(100)
    assert page.evaluate(sizes) == ["", "", ""]
    ctx.close()


def test_arzi_page_reasons_come_on_their_side(page):
    """2 Dec: tapping ✕ / ✓ brings that side's reasons in from that edge of the screen, like the deck's
    rail, stacked just above the vote row: in view without scrolling, the tapped button still visible. A tap
    elsewhere closes them."""
    open_app(page, "English")
    skip_decide(page)
    page.get_by_test_id("deck-card").get_by_text("Goa trip with college friends").click()
    page.wait_for_url(re.compile(r"/request/"))
    no, yes, row = page.get_by_test_id("vote-no"), page.get_by_test_id("vote-yes"), page.get_by_test_id("vote-row")
    vw, vh = page.viewport_size["width"], page.viewport_size["height"]
    row.scroll_into_view_if_needed()
    no.click()
    page.wait_for_timeout(300)
    rb = row.bounding_box()
    for code in ("dont_need", "wait_sale", "cheaper_option", "too_much"):
        b = page.get_by_test_id(f"reason-{code}").bounding_box()
        assert abs(b["x"] - 12) <= 2, (code, "not on the left edge", b)
        assert 0 <= b["y"] and b["y"] + b["height"] <= vh, (code, "out of view")
        assert b["y"] + b["height"] <= rb["y"] or b["y"] >= rb["y"] + rb["height"], (code, "covers the vote row")
    page.get_by_test_id("reasons-close").click(position={"x": vw / 2, "y": 80})
    page.wait_for_timeout(300)
    assert page.get_by_test_id("deck-why").count() == 0, "a tap elsewhere didn't close the reasons"
    yes.click()
    page.wait_for_timeout(300)
    for code in ("need_it", "worth_price", "treat_yourself"):
        b = page.get_by_test_id(f"reason-{code}").bounding_box()
        assert abs((b["x"] + b["width"]) - (vw - 12)) <= 2, (code, "not on the right edge", b)
        assert 0 <= b["y"] and b["y"] + b["height"] <= vh, (code, "out of view")
    page.get_by_test_id("reason-worth_price").click()
    page.wait_for_url(re.compile(r"/$"))


def test_arzi_page_is_just_the_arzi(page):
    """2 Dec, Arpit: nothing that isn't the arzi. No category, age, asker or vote count, no "Vote on more
    requests" (the header has back), no line under the photo, no "What people say (0)"."""
    open_app(page, "English")
    skip_decide(page)
    page.get_by_test_id("deck-no").click()  # the iPhone arzi: it has a photo
    page.wait_for_timeout(500)
    page.get_by_test_id("deck-card").get_by_text("iPhone 17 Pro (256GB)").click()
    page.wait_for_url(re.compile(r"/request/"))
    page.get_by_test_id("vote-row").wait_for()
    body = page.locator("body").inner_text()
    for junk in ("asked by", "Gadgets", " · ", "Vote on more", "What people say (0)", "No opinions yet", "votes"):
        assert junk not in body, junk
    assert page.evaluate("getComputedStyle(document.querySelector('[data-testid=photo]')).borderBottomWidth") == "0px"
    item, photo = page.get_by_text("iPhone 17 Pro (256GB)").first.bounding_box(), page.get_by_test_id("photo").bounding_box()
    assert item["y"] < photo["y"], "item name should sit above the photo"
    page.go_back()
    open_profile(page, "Results")
    assert "Gadgets ·" not in page.get_by_test_id("mine-page").inner_text()


def test_asker_can_vote_on_their_own_arzi(page):
    """2 Dec, Arpit: askers can vote on their own arzi, in the deck and on its page; it counts like
    anyone's vote (he chose "count it")."""
    open_app(page, "English")
    page.get_by_test_id("tab-new").click()
    page.get_by_placeholder("e.g. Noise-cancelling headphones").fill("Test blender for smoothies")
    page.get_by_placeholder("e.g. 8999").fill("2499")
    page.get_by_placeholder("Need or want? What happened to the old one?").fill("Old one broke, I make smoothies daily")
    page.get_by_text("Send request", exact=True).click()
    _verify_email(page)
    page.wait_for_url(re.compile(r"/request/"))
    # Their own arzi page: the same ✕ [WhatsApp] ✓ row as everyone, plus the result they always see.
    page.get_by_test_id("vote-row").wait_for()
    page.get_by_test_id("vote-yes").click()
    page.get_by_test_id("reason-need_it").click()
    page.wait_for_url(re.compile(r"/$"))  # back to the deck, like any vote on an arzi page
    open_profile(page, "My requests")  # (a reload would reset the demo)
    mine = page.get_by_test_id("mine-page")
    mine.get_by_text("Test blender for smoothies").first.wait_for()
    mine.get_by_text("100% say buy it").first.wait_for()  # their vote counted
    # And in the deck: a new arzi of their own shows up there too.
    page.get_by_test_id("tab-new").click()
    page.wait_for_timeout(800)  # the form clears itself after the last post; don't type into it before that
    page.get_by_placeholder("e.g. Noise-cancelling headphones").fill("Own deck test kettle")
    page.get_by_placeholder("e.g. 8999").fill("1999")
    page.get_by_placeholder("Need or want? What happened to the old one?").fill("Old kettle leaks from the bottom now")
    page.get_by_text("Send request", exact=True).click()  # already verified: posts straight away
    page.wait_for_url(re.compile(r"/request/"))
    page.go_back()  # to New request
    page.get_by_test_id("tab-feed").click()
    skip_decide(page)
    card = page.get_by_test_id("deck-card")
    seen = False
    for _ in range(20):  # skips arzi and the "Your turn" card
        if card.count() and "Own deck test kettle" in card.inner_text():
            seen = True
            break
        if page.get_by_test_id("deck-done").count():
            break
        if page.get_by_test_id("deck-turn").count():
            page.get_by_test_id("deck-turn").get_by_text("Not now", exact=True).click()
            page.wait_for_timeout(450)
            continue
        deck_vote(page, "no")
    assert seen, "own arzi not in the deck"


def test_arzi_page_card_swipes_like_the_deck(page):
    """3 Dec, Arpit (from Tinder's open profile): on the arzi page the card still moves like a deck card.
    Drag sideways: that side's reasons come down the visible part of the screen, the button on that side
    grows and fills with colour; rest on a reason, let go: the vote counts with it and you're back on the
    deck. Report and Block sit at the very bottom, under the opinions."""
    open_app(page, "English")
    skip_decide(page)
    deck_vote(page, "no")  # past Goa to the iPhone arzi (has opinions)
    page.get_by_test_id("deck-card").click(position={"x": 150, "y": 30})
    page.wait_for_url(re.compile(r"/request/"))
    card = page.get_by_test_id("arzi-card")
    card.wait_for()
    # Bottom of the page: opinions first, then Block and Report as the last two things.
    ends = [page.get_by_test_id("arzi-block").bounding_box(), page.get_by_test_id("arzi-report").bounding_box()]
    last_opinion = page.get_by_text("Hisaabi Chacha 88").first.bounding_box()
    assert last_opinion["y"] < ends[0]["y"] < ends[1]["y"], (last_opinion, ends)
    assert ends[0]["width"] > 300, "Block should be full width"
    # Drag the card right, onto Buy it's 2nd reason, and rest there.
    w0 = page.get_by_test_id("vote-yes").bounding_box()["width"]
    vh = page.viewport_size["height"]
    b = card.bounding_box()
    top, bottom = max(b["y"], 72), min(b["y"] + b["height"], vh - 96)
    ry = top + max(220, bottom - top) * (0.42 + 0.46 * 1 / 2)
    x, y = b["x"] + b["width"] / 2, top + 40
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 80, y, steps=8)
    page.mouse.move(x + 190, ry, steps=10)
    page.wait_for_timeout(500)
    page.get_by_test_id("reason-locked").wait_for()
    assert "Worth the price" in page.get_by_test_id("reason-locked").inner_text()
    assert page.get_by_test_id("vote-yes").bounding_box()["width"] > w0 * 1.15, "✓ didn't grow"
    page.mouse.move(x + 200, ry, steps=8)
    page.mouse.up()
    page.wait_for_url(re.compile(r"/$"))
    page.evaluate("async () => { await window.__rzFlush(); await window.__rzFlush(); }")
    ev = page.evaluate("window.__rzEvents || []")
    cast = [e["p"] for e in ev if e["n"] == "vote_cast"]
    assert cast and cast[-1].get("side") == "yes" and cast[-1].get("reason") == "worth_price", ev[-6:]


def test_deck_button_fills_with_colour_while_dragging(page):
    """3 Dec, Arpit (from Tinder): dragging a deck card, the button on that side grows and fills with its
    colour; the other fades."""
    open_app(page, "English")
    skip_decide(page)
    w0 = page.get_by_test_id("deck-no").bounding_box()["width"]
    drag_vote(page, "no", 0, release=False, rest=False)
    fill = float(page.get_by_test_id("deck-no-fill").evaluate("e => getComputedStyle(e).opacity"))
    assert fill > 0.9, fill
    assert page.get_by_test_id("deck-no").bounding_box()["width"] > w0 * 1.15
    other = float(page.get_by_test_id("deck-yes").evaluate("e => getComputedStyle(e.parentElement).opacity"))
    assert other < 0.5, other
    page.mouse.up()


def test_dark_and_light_switch(page):
    """3 Dec, Arpit: dark and light, switched by a button next to the language; since 9 Dec dark is the
    default. The choice is kept (a reload stays light) and the loading screen matches it."""
    open_app(page, "English")
    skip_decide(page)
    bg = "getComputedStyle(document.body).backgroundColor"
    assert page.evaluate(bg) == "rgb(20, 17, 16)", page.evaluate(bg)  # dark first
    assert page.evaluate("document.documentElement.classList.contains('dark')")  # loading screen dark too
    card = page.get_by_test_id("deck-card")
    assert card.evaluate("e => getComputedStyle(e).backgroundColor") == "rgb(38, 33, 31)"
    toggle = page.locator('[data-testid="theme-toggle"] >> visible=true').first
    assert toggle.get_attribute("aria-label") == "Switch to light mode"
    toggle.click()
    page.wait_for_load_state()
    page.locator('[data-testid="theme-toggle"] >> visible=true').first.wait_for()
    assert not page.evaluate("document.documentElement.classList.contains('dark')")
    assert page.evaluate(bg) in ("rgb(243, 238, 232)", "rgba(0, 0, 0, 0)"), page.evaluate(bg)
    page.reload()
    page.locator('[data-testid="theme-toggle"] >> visible=true').first.wait_for()
    assert page.evaluate(bg) != "rgb(20, 17, 16)", "light wasn't kept"
    back = page.locator('[data-testid="theme-toggle"] >> visible=true').first
    assert back.get_attribute("aria-label") == "Switch to dark mode"
    back.click()
    page.wait_for_load_state()
    page.locator('[data-testid="theme-toggle"] >> visible=true').first.wait_for()
    assert page.evaluate(bg) == "rgb(20, 17, 16)"


def test_arrow_keys_vote_on_a_computer(page):
    """3 Dec, Arpit: on a laptop the arrow keys play the deck, reasons too. → leans the card and shows Buy
    it's reasons, ↓ / ↑ pick one, → again votes with it; Esc or the other arrow puts the card back; ← ←
    votes Skip it with no reason. Not while typing."""
    open_app(page, "English")
    skip_decide(page)
    card = page.get_by_test_id("deck-card")
    card.get_by_text("Goa trip with college friends").wait_for()
    page.keyboard.press("ArrowRight")
    page.get_by_text("Worth the price", exact=True).wait_for()  # Buy it's reasons are out, nothing voted yet
    assert page.get_by_test_id("reason-locked").count() == 0
    page.keyboard.press("ArrowDown")
    page.keyboard.press("ArrowDown")
    assert page.get_by_test_id("reason-locked").inner_text().strip().endswith("Worth the price")
    page.keyboard.press("ArrowUp")
    assert page.get_by_test_id("reason-locked").inner_text().strip().endswith("You need it")
    page.keyboard.press("ArrowDown")
    page.keyboard.press("ArrowRight")  # votes, with "Worth the price"
    card.get_by_text("Goa trip with college friends").wait_for(state="detached")
    page.wait_for_timeout(500)
    nxt = card.inner_text()
    page.keyboard.press("ArrowLeft")
    page.get_by_text("Wait for a sale", exact=True).wait_for()
    page.keyboard.press("Escape")  # back to the middle, nothing voted
    page.wait_for_timeout(500)
    assert card.inner_text() == nxt and page.get_by_text("Wait for a sale", exact=True).count() == 0
    page.keyboard.press("ArrowLeft")
    page.keyboard.press("ArrowLeft")  # Skip it, no reason
    page.wait_for_timeout(700)
    assert card.inner_text() != nxt, "← ← didn't vote"
    page.evaluate("async () => { await window.__rzFlush(); await window.__rzFlush(); }")
    cast = [{"side": e["p"]["side"], "reason": e["p"]["reason"]} for e in page.evaluate("window.__rzEvents || []") if e["n"] == "vote_cast"]
    assert [(c.get("side"), c.get("reason")) for c in cast[-2:]] == [("yes", "worth_price"), ("no", None)], cast[-2:]
    # Typing somewhere (the opinion box on an arzi page) never votes.
    page.get_by_test_id("deck-opinions").click()
    page.wait_for_url(re.compile(r"/request/"))
    box = page.get_by_test_id("comment-input")
    box.fill("abc")
    box.press("ArrowLeft")
    assert "/request/" in page.url and box.input_value() == "abc"


def test_android_link_on_the_admins_profile(page):
    """3 Dec, Arpit (on an iPhone): the Android app link sits on his Profile. Other iPhone visitors keep just
    the Add-to-Home-Screen tip: the app can't install on an iPhone."""
    open_app(page, "English")
    home_ready(page)
    open_profile(page)
    page.get_by_text(re.compile("^iPhone tip")).wait_for()
    assert page.get_by_test_id("android-link").count() == 0, "Android link shown to an ordinary iPhone visitor"
    page.goto(BASE + "/?admin=1")
    home_ready(page)
    open_profile(page)
    link = page.get_by_test_id("android-link")
    link.wait_for()
    assert "Get the Android app (53 MB)" in link.inner_text()
    page.get_by_text(re.compile("^iPhone tip")).wait_for()


def test_card_without_photo_fills_the_card(page):
    """4 Dec, Arpit (Android photo: empty space at the bottom): on a card without a photo, Why and Cheaper grow
    to the largest of three fixed sizes (normal, 1.25×, 1.5×) that still fits the card."""
    open_app(page, "English")
    skip_decide(page)
    card = page.get_by_test_id("deck-card")
    card.get_by_text("Goa trip with college friends").wait_for()
    page.wait_for_timeout(800)
    cb = card.bounding_box()
    fb = card.get_by_test_id("arzi-full").bounding_box()
    end, bottom = fb["y"] + fb["height"], cb["y"] + cb["height"]
    assert end <= bottom, "the text pushed the card past its bottom"
    size = page.evaluate("() => parseFloat(getComputedStyle([...document.querySelectorAll('[data-testid=arzi-full] div')].find(d => d.textContent.startsWith('5 saal se plan'))).fontSize)")
    assert size in (17 * 1.25, 17 * 1.5), f"text isn't one of the fixed sizes ({size}px)"


def test_first_timers_get_a_practice_card(page):
    """4 Dec, Arpit ("B with a hint of A", then "nudge by moving the card as well"): new people first get a
    practice card. It leans right with Buy it's reasons and left with Skip it's by itself, again if left
    untouched; dragging it counts as no vote; the next real cards keep wiggling while left untouched; it never comes back."""
    page.goto(BASE + "/?learn=1")
    page.get_by_test_id("intro-go").click()
    page.locator("[data-testid=decide-card],[data-testid=deck-learn]").first.wait_for()
    if page.get_by_test_id("decide-later").count():
        page.get_by_test_id("decide-later").click()
    learn = page.get_by_test_id("deck-learn")
    learn.get_by_text("Try it").wait_for()
    assert learn.get_by_text("Drag right: Buy it").count() and learn.get_by_text("Drag left: Skip it").count()
    page.get_by_text("Worth the price", exact=True).wait_for(timeout=3000)  # leans right by itself
    page.get_by_text("Wait for a sale", exact=True).wait_for(timeout=4000)  # then left
    page.get_by_text("Wait for a sale", exact=True).wait_for(state="detached", timeout=4000)  # and back
    page.get_by_text("Worth the price", exact=True).wait_for(timeout=8000)  # untouched: it shows again
    drag_vote(page, "yes", 1, card_id="deck-learn")  # try it, resting on a reason
    card = page.get_by_test_id("deck-card")
    card.wait_for()
    page.wait_for_timeout(300)
    x0, wiggles, away = card.bounding_box()["x"], 0, False
    for _ in range(78):  # untouched, the first real card wiggles every 5 s, not just once
        page.wait_for_timeout(150)
        dx = abs(card.bounding_box()["x"] - x0)
        if dx > 20 and not away:
            wiggles += 1
        away = dx > 20 if dx > 20 or dx < 3 else away
    assert wiggles >= 2, f"the first real card moved {wiggles} time(s) by itself in 12 s"
    assert page.get_by_test_id("deck-learn").count() == 0
    page.evaluate("async () => { await window.__rzFlush(); await window.__rzFlush(); }")
    assert not [e for e in page.evaluate("window.__rzEvents || []") if e["n"] == "vote_cast"], "the practice card cast a vote"
    page.goto(BASE + "/")
    home_ready(page)
    if page.get_by_test_id("decide-later").count():
        page.get_by_test_id("decide-later").click()
    page.get_by_test_id("deck-card").wait_for()
    assert page.get_by_test_id("deck-learn").count() == 0, "the practice card came back"


def test_event_log_covers_the_new_steps(page):
    """4 Dec, Arpit ("log this and everything you can"): the practice card, how each vote was cast, the
    "Did you buy it?" answer, arzi page opens and tabs reach the event log."""
    page.goto(BASE + "/?learn=1")
    page.get_by_test_id("intro-go").click()
    page.locator("[data-testid=decide-card],[data-testid=deck-learn]").first.wait_for()
    if page.get_by_test_id("decide-later").count():
        page.get_by_test_id("decide-later").click()
    page.get_by_test_id("deck-learn").wait_for()
    page.get_by_test_id("deck-yes").click()  # practice card, by button
    page.get_by_test_id("deck-card").wait_for()
    page.wait_for_timeout(500)
    drag_vote(page, "no", 1)  # a real vote by dragging, with a reason
    deck_vote(page, "yes")  # and one by button
    page.get_by_test_id("deck-card").get_by_test_id("deck-open-card").click()  # open the next arzi
    page.get_by_test_id("arzi-card").wait_for()
    page.go_back()
    page.get_by_test_id("tab-mine").click()
    page.wait_for_timeout(500)
    page.evaluate("async () => { await window.__rzFlush(); await window.__rzFlush(); }")
    ev = page.evaluate("window.__rzEvents || []")
    names = [e["n"] for e in ev]
    for n in ("learn_shown", "learn_done", "decide_answer", "arzi_open", "tab_open"):
        assert n in names, (n, names)
    done = next(e["p"] for e in ev if e["n"] == "learn_done")
    assert done["how"] == "button" and done["side"] == "yes" and done["reason"] is False, done
    assert next(e["p"] for e in ev if e["n"] == "decide_answer") == {"answer": "later"}
    assert next(e["p"] for e in ev if e["n"] == "arzi_open") == {"from": "app"}
    cast = [e["p"] for e in ev if e["n"] == "vote_cast"]
    assert [(c["side"], c.get("via"), c["reason"]) for c in cast] == [("no", "drag", "wait_sale"), ("yes", "button", None)], cast
    assert {"tab": "mine"} in [e["p"] for e in ev if e["n"] == "tab_open"]


def _touch_drag(page, finger_dx, page_dx, card_id="deck-card"):
    """Drag the top card with real touch events. `finger_dx` is how far the finger moves on the screen,
    `page_dx` how far it moves on the page; they differ only when something slides the page itself, like
    Reddit's browser taking a right swipe to close (10 Dec)."""
    page.evaluate(
        """async ([id, fdx, pdx]) => {
            const el = document.querySelector(`[data-testid=${id}]`);
            const r = el.getBoundingClientRect();
            const x = r.left + r.width / 2, y = r.top + r.height / 2;
            const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
            const fire = (type, k) => {
                const t = new Touch({ identifier: 7, target: el, clientX: x + pdx * k, clientY: y, pageX: x + pdx * k, pageY: y, screenX: x + fdx * k, screenY: y });
                const on = type === 'touchend' ? [] : [t];
                el.dispatchEvent(new TouchEvent(type, { touches: on, targetTouches: on, changedTouches: [t], bubbles: true, cancelable: true }));
            };
            fire('touchstart', 0);
            for (let i = 1; i <= 20; i++) { await sleep(25); fire('touchmove', i / 20); }
            await sleep(300);
            fire('touchend', 1);
        }""",
        [card_id, finger_dx, page_dx],
    )
    page.wait_for_timeout(600)


def test_page_sliding_under_the_finger_counts_nothing(page):
    """Reddit's browser slides the whole page on a right swipe, so the card went left and voted Skip it (10 Dec).
    When the finger goes one way on the screen and the other way on the page, the card goes back, no vote."""
    open_app(page, "English")
    skip_decide(page)
    title = page.get_by_test_id("deck-card").inner_text()
    _touch_drag(page, finger_dx=240, page_dx=-170)  # finger right, page slid further right: card sees "left"
    assert page.get_by_test_id("deck-card").inner_text() == title, "the card went away"
    page.evaluate("async () => { await window.__rzFlush(); }")
    assert not [e for e in page.evaluate("window.__rzEvents || []") if e["n"] == "vote_cast"], "a vote counted"
    # The same drag with the page standing still votes as usual.
    _touch_drag(page, finger_dx=240, page_dx=240)
    page.evaluate("async () => { await window.__rzFlush(); }")
    cast = [e["p"]["side"] for e in page.evaluate("window.__rzEvents || []") if e["n"] == "vote_cast"]
    assert cast == ["yes"], cast
