#!/bin/bash
# 下載預先編好的 k-float 輔助程式(GitHub Releases),用同資料夾的 prebuilt.txt 驗 SHA-256,放到 <目的>/target/release/。
# 用法:bash fetch.sh <目的資料夾>        例:bash fetch.sh ~/.config/herdr-app/tools/k-float
# 結束碼:0 裝好;2 這個平台沒有預編檔、或還沒發這個版本(請改用 cargo build --release);1 下載或驗證失敗
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
DEST=${1:?用法:bash fetch.sh <目的資料夾>}
REPO=${K_FLOAT_REPO:-kirinchen/herdr-essentials}
ver=$(sed -n 's/^version = "\(.*\)"/\1/p' "$HERE/Cargo.toml" | head -1)
EXE=k-float
case "$(uname -s)-$(uname -m)" in
  Linux-x86_64)                         asset=k-float-linux-x86_64 ;;
  Darwin-*)                             asset=k-float-macos-universal ;;
  MINGW*-x86_64|MSYS*-x86_64|CYGWIN*-x86_64) asset=k-float-windows-x86_64.exe; EXE=k-float.exe ;;
  *) echo "k-float: $(uname -s) $(uname -m) 沒有預編檔" >&2; exit 2 ;;
esac
want=$(awk -v v="# k-float $ver" -v a="$asset" '$0==v{on=1;next} /^# /{on=0} on && $2==a{print $1}' "$HERE/prebuilt.txt" 2>/dev/null || true)
[ -n "$want" ] || { echo "k-float: prebuilt.txt 裡沒有 $ver 的 $asset(這版還沒發)" >&2; exit 2; }
url=https://github.com/$REPO/releases/download/k-float-v$ver/$asset
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
if command -v curl >/dev/null; then curl -fsSL --retry 2 -o "$tmp/$EXE" "$url"
elif command -v wget >/dev/null; then wget -q -O "$tmp/$EXE" "$url"
else echo "k-float: 沒有 curl / wget" >&2; exit 1; fi
if command -v sha256sum >/dev/null; then got=$(sha256sum "$tmp/$EXE" | cut -d' ' -f1); else got=$(shasum -a 256 "$tmp/$EXE" | cut -d' ' -f1); fi
[ "$got" = "$want" ] || { echo "k-float: SHA-256 對不上($got),不裝" >&2; exit 1; }
chmod +x "$tmp/$EXE"
mkdir -p "$DEST/target/release"; mv -f "$tmp/$EXE" "$DEST/target/release/$EXE"
echo "k-float $ver: 預編檔 $asset → $DEST/target/release/$EXE"
