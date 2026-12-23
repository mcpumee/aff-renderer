#!/usr/bin/env bash
# ติดตั้ง/อัปเดตผู้ช่วยจัดไฟล์ (mcs + jad) ลง Global volume ของ Runpod · รันซ้ำได้ ไม่ทับของเดิม
# ใช้: curl -fsSL https://raw.githubusercontent.com/mcpumee/aff-renderer/main/runpod/install.sh | bash
set -euo pipefail
VOL=${VOL:-/workspace-global}; COMFY=$VOL/comfy; TOOLS=$VOL/tools
RAW=${RAW:-https://raw.githubusercontent.com/mcpumee/aff-renderer/main/runpod}
STAMP=$(date +%Y%m%d-%H%M%S)
[ -d "$COMFY" ] || { echo "❌ ไม่พบ $COMFY · pod นี้ต่อ Global volume ไว้ที่ $VOL หรือยัง"; exit 1; }

echo '== ของเดิมบน volume (ไม่แก้อะไรในนี้ นอกจากที่บอกด้านล่าง) =='
ls -la "$VOL" | sed 's/^/  /'
echo "  comfy/: $(ls "$COMFY" | tr '\n' ' ')"
[ -d "$TOOLS" ] && echo "  tools/: $(ls -A "$TOOLS" | tr '\n' ' ')"
echo

mkdir -p "$TOOLS/bin"
get() { curl -fsSL "$RAW/$1" -o "$2.new" && mv "$2.new" "$2"; }

# 1) rclone (เชื่อม Google Drive)
if [ -s "$TOOLS/bin/rclone" ]; then echo "✓ rclone มีแล้ว"
else
  echo '⬇️  ติดตั้ง rclone…'
  T=$(mktemp -d); curl -fsSL https://downloads.rclone.org/rclone-current-linux-amd64.zip -o "$T/r.zip"
  python3 - "$T/r.zip" "$TOOLS/bin/rclone" <<'PY'
import zipfile, sys, shutil
z = zipfile.ZipFile(sys.argv[1]); n = next(x for x in z.namelist() if x.endswith('/rclone'))
with z.open(n) as s, open(sys.argv[2], 'wb') as d: shutil.copyfileobj(s, d)
PY
  rm -rf "$T"; echo '✓ rclone'
fi

# 2) mcs + jad
get mcs "$TOOLS/bin/mcs"; get jad "$TOOLS/bin/jad"; get pod-setup.sh "$TOOLS/pod-setup.sh"; get fastmodels.sh "$TOOLS/fastmodels.sh"; get boot.sh "$TOOLS/boot.sh"; get seedvr2-node.sh "$TOOLS/seedvr2-node.sh"; echo '✓ mcs, jad, fastmodels.sh, boot.sh, seedvr2-node.sh'
# Global volume ตั้งสิทธิ์รันไฟล์ไม่ได้ (chmod ใช้ไม่ได้) → ทุก pod คัดลอก rclone + สร้างคำสั่ง mcs/jad ไว้ที่ /usr/local/bin ด้วย pod-setup.sh

# 3) คู่มือของผู้ช่วย AI (CLAUDE.md ในโฟลเดอร์ comfy) — มีไฟล์ของพี่อยู่แล้วจะไม่ทับ
if [ ! -f "$COMFY/CLAUDE.md" ] || grep -q 'mcs-helper' "$COMFY/CLAUDE.md"; then get CLAUDE.md "$COMFY/CLAUDE.md"; echo '✓ comfy/CLAUDE.md'
else get CLAUDE.md "$COMFY/CLAUDE.mcs.md"; echo "⚠️  มี comfy/CLAUDE.md ของเดิม → ไม่ทับ · ติดตั้งเป็น CLAUDE.mcs.md แทน (รวมเองภายหลัง)"; fi

# 4) โฟลเดอร์ input ตามโครงร่วม (สร้างเฉพาะที่ยังไม่มี)
mkdir -p "$COMFY/input/char" "$COMFY/input/series" "$COMFY/input/loc" "$COMFY/input/prop"

# 5) ให้คำสั่ง mcs / jad ใช้ได้ทันทีทุก pod: ต่อท้าย relink.sh 1 บรรทัด (สำรองไฟล์เดิมก่อน)
LINE='bash /workspace-global/tools/pod-setup.sh  # mcs-helper'
OLDLINE='ln -sf /workspace-global/tools/bin/mcs'
if [ -f "$COMFY/relink.sh" ]; then
  if grep -q "$OLDLINE" "$COMFY/relink.sh"; then cp "$COMFY/relink.sh" "$COMFY/relink.sh.bak-$STAMP"; grep -v "$OLDLINE" "$COMFY/relink.sh.bak-$STAMP" > "$COMFY/relink.sh"; fi
  if grep -q 'mcs-helper' "$COMFY/relink.sh"; then echo '✓ relink.sh มีบรรทัด mcs อยู่แล้ว'
  else cp "$COMFY/relink.sh" "$COMFY/relink.sh.bak-$STAMP"; printf '\n%s\n' "$LINE" >> "$COMFY/relink.sh"; echo "✓ เพิ่ม 1 บรรทัดท้าย relink.sh (สำรองเดิม: relink.sh.bak-$STAMP)"; fi
else echo "⚠️  ไม่พบ comfy/relink.sh · ทุก pod ใหม่ให้รัน: $LINE"; fi
bash "$TOOLS/pod-setup.sh"

echo
if [ -s "$TOOLS/rclone.conf" ]; then echo '✅ เสร็จ · Drive เชื่อมไว้แล้ว · ลอง: mcs ls'
else echo '✅ เสร็จ · ขั้นต่อไป: mcs login (เชื่อม Google Drive ครั้งเดียว)'; fi
echo '   คำสั่งทั้งหมด: mcs help · ผู้ช่วย AI: jad'
