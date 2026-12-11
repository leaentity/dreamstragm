#!/bin/sh
# Copies the formal web app (Direction B) into ios/web, which the iPhone app bundles.
# Same files the server serves at / (see server/dev.cjs). Run by Xcode before each build; OUT overrides the folder.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/.." && pwd)
out=${OUT:-"$here/web"}   # Xcode passes the app bundle; ios/web (git-ignored) is for a quick look
b="$repo/explore/b"
mkdir -p "$out/icons" "$out/shared/1114"
for f in index.html petals.html b.css i18n.zh.js i18n.app.js i18n.js voice.js imprint.js sound.js ai.js guide-ai.js avatars.js petal-library.js store.js b.js manifest.webmanifest; do
  cp "$b/$f" "$out/$f"
done
cp "$b"/icons/icon.svg "$b"/icons/icon-180.png "$b"/icons/icon-192.png "$b"/icons/icon-512.png "$out/icons/"
for f in demo.js 1114/ids.js 1114/storage.js 1114/tidy.js; do
  cp "$repo/explore/shared/$f" "$out/shared/$f"
done
echo "Copied the web app into $out"
