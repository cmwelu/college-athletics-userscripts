#!/usr/bin/env bash
# Builds the Chrome Web Store upload: dist/college-athletics-quick-search-<version>.zip
# Usage (from the repo root): node build.js && tools/package-extension.sh
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(node -p 'require("./extension/manifest.json").version')
out="dist/college-athletics-quick-search-${version}.zip"
mkdir -p dist
rm -f "$out"
(cd extension && zip -qrX "../$out" . -x '.*' -x '__MACOSX/*' -x '*.DS_Store')
echo "Built $out ($(du -h "$out" | cut -f1)). Upload it in the Chrome Web Store developer dashboard."
