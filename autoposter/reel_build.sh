#!/usr/bin/env bash
# Web build of the app for recording daily Reels (arzi_record.py). Never commit the patch to the app.
#   autoposter/reel_build.sh <app_repo_dir> <build_dir>
# The build uses the app's built-in sample backend (no .env). The patch makes its deck show only the arzi the
# recorder puts in localStorage "rz.reelDeck" (a JSON list of {id, item, price_inr, category, reason, alternative}),
# so one build serves every Reel, and hides the card's opinions block. The app file is restored right after the export.
set -euo pipefail
APP="$1"; OUT="$2"; F="$APP/src/lib/mockApi.ts"; A="$APP/src/components/ArziView.tsx"
cd "$APP"
[ -d node_modules ] || npm ci --no-audit --no-fund --loglevel=error
cp "$F" "$F.reelbak"; cp "$A" "$A.reelbak"
trap 'mv "$F.reelbak" "$F"; mv "$A.reelbak" "$A"' EXIT
python3 - "$F" "$A" <<'PY'
import sys
p = sys.argv[1]; s = open(p).read()
patch = """// REEL-ONLY patch (autoposter/reel_build.sh): never commit.
try {
  const d = typeof localStorage !== 'undefined' ? localStorage.getItem('rz.reelDeck') : null;
  if (d) {
    rows.length = 0; votes.clear(); reasons.clear(); comments.length = 0;
    for (const r of JSON.parse(d)) rows.push({ user_id: 'u9', outcome: null, link: null, photo: null, created_at: at(-1), closes_at: at(20), ...r });
  }
} catch {}
"""
assert "let seq = 100;" in s
open(p, "w").write(s.replace("let seq = 100;", patch + "let seq = 100;", 1))
# No opinions block on a Reel's card: real opinions aren't the asker's to feature, and "(0)" would be wrong.
a = sys.argv[2]; s = open(a).read(); old = "{onOpinions ? ("
assert s.count(old) >= 1
open(a, "w").write(s.replace(old, "{onOpinions && !(typeof localStorage !== 'undefined' && localStorage.getItem('rz.reelDeck')) ? ("))  # deck card and arzi page
PY
npx expo export --platform web --output-dir "$OUT"
