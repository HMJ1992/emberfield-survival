#!/usr/bin/env bash
# 渲染四张参赛截图：无头 Chrome 逐张出图 -> JPEG 压到 256 KiB 以内。
set -euo pipefail
cd "$(dirname "$0")/.."
PORT="${PORT:-8098}"
SEED="${SEED:-1}"
OUT="screenshots"
mkdir -p "$OUT"
TMP="$(mktemp -d)"

shoot() {
  local shot="$1"
  rm -rf "/tmp/cp_${shot}"
  google-chrome --headless=new --disable-gpu --no-sandbox --hide-scrollbars \
    --force-device-scale-factor=1 --window-size=1280,720 --virtual-time-budget=6000 \
    --user-data-dir="/tmp/cp_${shot}" --screenshot="$TMP/$shot.png" \
    "http://127.0.0.1:${PORT}/?shot=${shot}&seed=${SEED}" >/dev/null 2>&1
}

shoot cover
shoot build
shoot night
shoot dawn

python3 - "$TMP" "$OUT" <<'PY'
import sys, os
from PIL import Image
tmp, out = sys.argv[1], sys.argv[2]
pairs = [("cover","1-cover.jpg"),("build","2-build.jpg"),("night","3-night.jpg"),("dawn","4-dawn.jpg")]
LIMIT = 256*1024
for shot, name in pairs:
    im = Image.open(os.path.join(tmp, f"{shot}.png")).convert("RGB")
    w, h = im.size
    if max(w, h) > 1280:
        s = 1280/max(w, h); im = im.resize((int(w*s), int(h*s)), Image.LANCZOS)
    for q in (92,88,84,80,76,72,68,64):
        tmpf = os.path.join(out, f".tmp-{name}")
        im.save(tmpf, "JPEG", quality=q, optimize=True, progressive=True, subsampling=1)
        if os.path.getsize(tmpf) <= LIMIT: break
    os.replace(tmpf, os.path.join(out, name))
    print(f"{name}: q={q} {os.path.getsize(os.path.join(out,name))/1024:.0f} KiB")
PY
echo "shots in $OUT"
