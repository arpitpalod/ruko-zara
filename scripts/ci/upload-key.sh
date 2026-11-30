#!/usr/bin/env bash
# Our own Android signing key (also the Play upload key): fetched from branch play-key, made on the very first run.
# Needs UPLOAD_STORE_PASSWORD (repository secret ANDROID_UPLOAD_PASSWORD), GH_TOKEN and GITHUB_REPOSITORY.
# Writes UPLOAD_STORE_FILE to $GITHUB_ENV and prints the certificate's SHA-1 (public; Google Cloud's Android client needs it).
set -euo pipefail
KEY_DIR="$RUNNER_TEMP/play-key"
REMOTE="https://x-access-token:${GH_TOKEN}@github.com/${GITHUB_REPOSITORY}.git"
if git ls-remote --exit-code --heads "$REMOTE" play-key >/dev/null; then
  git clone -q --depth 1 -b play-key "$REMOTE" "$KEY_DIR"
else
  mkdir -p "$KEY_DIR" && cd "$KEY_DIR"
  keytool -genkeypair -noprompt -storetype PKCS12 -keystore upload.p12 -alias upload \
    -keyalg RSA -keysize 4096 -validity 10000 \
    -storepass "$UPLOAD_STORE_PASSWORD" -keypass "$UPLOAD_STORE_PASSWORD" \
    -dname "CN=Ruko Zara, O=Ruko Zara, C=IN"
  keytool -exportcert -rfc -keystore upload.p12 -alias upload -storepass "$UPLOAD_STORE_PASSWORD" > upload-certificate.pem
  printf 'Signing key for com.rukozara.app (APK + Play upload). Locked with the secret ANDROID_UPLOAD_PASSWORD.\nupload-certificate.pem is public.\n' > README.txt
  git init -q -b play-key && git add -A
  git -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" commit -qm "Signing key"
  git push -q "$REMOTE" play-key
  cd - >/dev/null
fi
# A wrong password stops here.
keytool -list -keystore "$KEY_DIR/upload.p12" -storepass "$UPLOAD_STORE_PASSWORD" >/dev/null
echo "UPLOAD_STORE_FILE=$KEY_DIR/upload.p12" >> "$GITHUB_ENV"
echo "Signing key fingerprint (for Google Cloud's Android client):"
keytool -list -v -keystore "$KEY_DIR/upload.p12" -alias upload -storepass "$UPLOAD_STORE_PASSWORD" | grep -E "SHA1:|SHA256:"
