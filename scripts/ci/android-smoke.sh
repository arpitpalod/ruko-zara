#!/usr/bin/env bash
# Does the Android app open? Runs inside the emulator step of android-apk.yml (no Android phone on the team).
# Installs the APK, opens it, waits, and fails if it crashed, isn't running, or never drew its first screen.
set -u
APK="$1"
PKG=com.rukozara.app
OUT=android-smoke
mkdir -p "$OUT"

# A freshly booted Google APIs image is busy for a while (updates, indexing); let it settle.
sleep 45
adb install -r "$APK" || { echo "::error::The APK did not install on the emulator"; exit 1; }

# The first screen (since 9 Dec "What do you shop for?", no language screen; or the feed) shows one of these. Give a cold start up to 90 s.
# Two tries: the first open on a just-booted emulator can be killed for memory (30 Nov), which isn't the app's fault.
found=""
for attempt in 1 2; do
  adb logcat -c
  adb shell am force-stop "$PKG" >/dev/null 2>&1 || true
  adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null
  for _ in $(seq 1 30); do
    sleep 3
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 && adb pull /sdcard/ui.xml "$OUT/ui.xml" >/dev/null 2>&1
    if grep -qiE 'What do you shop for|Saved so far|Try it|English|Hinglish|ruko zara|Buy it|Le le' "$OUT/ui.xml" 2>/dev/null; then found=yes; break; fi
    adb shell pidof "$PKG" >/dev/null || break
  done
  [ -n "$found" ] && break
  adb logcat -d | grep -q "FATAL EXCEPTION" && break   # a real crash: don't retry
  echo "Try $attempt didn't show the first screen; trying again."
done

adb exec-out screencap -p > "$OUT/first-screen.png" || true
adb logcat -d > "$OUT/logcat.txt" || true

if grep -qE "FATAL EXCEPTION|AndroidRuntime: Process: $PKG" "$OUT/logcat.txt"; then
  echo "::error::The app crashed on opening"; grep -A30 "FATAL EXCEPTION" "$OUT/logcat.txt" | head -60; exit 1
fi
if ! adb shell pidof "$PKG" >/dev/null; then
  echo "::error::The app is not running after opening"; tail -80 "$OUT/logcat.txt"; exit 1
fi
if [ -z "$found" ]; then
  echo "::error::The app opened but its first screen never appeared"; grep -E "ReactNativeJS|ReactNative" "$OUT/logcat.txt" | tail -40; exit 1
fi
echo "The app opened and drew its first screen."

# Then look at the home screen: English → Skip → the deck, and check the floating tab bar is in the middle.
ui() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 && adb pull /sdcard/ui.xml "$OUT/ui.xml" >/dev/null 2>&1; }
tap() { ui; local xy; xy=$(python3 scripts/ci/android_ui.py "$OUT/ui.xml" tap "$1") && adb shell input tap $xy && sleep 4; }
tap 'English' || true
tap 'Skip|Show my feed|intro-go' || true
sleep 4; ui
adb exec-out screencap -p > "$OUT/home.png" || true
python3 scripts/ci/android_ui.py "$OUT/ui.xml" tabbar; rc=$?
if [ "$rc" = 1 ]; then echo "::error::The tab bar is not in the middle of the screen"; exit 1; fi
[ "$rc" = 2 ] && echo "::warning::Couldn't reach the home screen to check the tab bar"

# Dark mode (4 Dec; dark by default since 9 Dec): the sun switches to light and the moon back to dark;
# each switch restarts the app's screens.
shade() { adb exec-out screencap > "$OUT/shot.raw" 2>/dev/null && python3 scripts/ci/android_ui.py "$OUT/shot.raw" shade; }
if [ "$rc" != 2 ]; then
  first=$(shade); echo "first: $first"
  case "$first" in dark*) ;; *) echo "::error::The app didn't start dark"; exit 1;; esac
  if tap 'Switch to light mode'; then
    sleep 6; now=$(shade); echo "after the sun: $now"
    adb shell pidof "$PKG" >/dev/null || { echo "::error::The app closed after switching to light"; exit 1; }
    case "$now" in light*) ;; *) echo "::error::Light mode didn't turn the page light"; exit 1;; esac
    tap 'Switch to dark mode' || true
    sleep 6; echo "after the moon: $(shade)"
  else
    echo "::error::No dark/light button on the home screen"; exit 1
  fi
fi
grep -E "ReactNativeJS.*(Error|Exception)" "$OUT/logcat.txt" | head -20 || true
