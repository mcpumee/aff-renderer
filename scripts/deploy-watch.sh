#!/usr/bin/env bash
# deploy-watch.sh — อัปเดต Mc Rich/aff-renderer โดยพี่ไม่ต้องเปิดคอม (cron บน VPS รันทุก 1 นาที · ติดตั้งโดย install.sh)
# อัปเดตเฉพาะเมื่อมี "คำสั่ง" เท่านั้น (ไม่อัปเดตเองตามโค้ดใหม่):
#   A) พี่กด 🚀 อัปเดตระบบ ในแอป → Mc Rich เขียน /data/mcrich/deploy/request.json
#   B) Claude ส่งสัญญาณผ่าน GitHub (ย้าย branch `deploy` ไปที่ commit ล่าสุด) หลังพี่พิมพ์ "deploy"
# ผล → /data/mcrich/deploy/status.json (Mc Rich แจ้ง LINE แอดมินเมื่อเริ่มใหม่) · log เต็ม /var/log/mcrich-deploy.log
set -uo pipefail
DIR=/docker/aff-renderer; ST=/var/lib/mcrich-deploy; LOG=/var/log/mcrich-deploy.log; CT=mcrich-app
mkdir -p "$ST"
exec 9>"$ST/lock"; flock -n 9 || exit 0                      # รอบก่อนยังทำอยู่
pgrep -f "bash install.sh" >/dev/null && exit 0              # มีคนติดตั้งเองอยู่ (Terminal)

BY=""
# A) ปุ่มในแอป
REQ=$(docker exec "$CT" sh -c 'cat /data/mcrich/deploy/request.json 2>/dev/null && rm -f /data/mcrich/deploy/request.json' 2>/dev/null || true)
[ -n "$REQ" ] && BY="app"
# B) branch deploy บน GitHub (เปลี่ยน = มีคำสั่ง · ครั้งแรกจำค่าไว้เฉยๆ ไม่อัปเดต)
REF=$(timeout 20 git -C "$DIR" ls-remote origin refs/heads/deploy 2>/dev/null | cut -f1)
if [ -n "$REF" ]; then
  OLD=$(cat "$ST/deploy_ref" 2>/dev/null || true)
  if [ -z "$OLD" ]; then echo "$REF" > "$ST/deploy_ref"
  elif [ "$REF" != "$OLD" ]; then echo "$REF" > "$ST/deploy_ref"; BY="${BY:-github}"; fi
fi
[ -z "$BY" ] && exit 0

FROM=$(git -C "$DIR" rev-parse --short HEAD 2>/dev/null || echo "?"); AT=$(date +%s)
{ echo "===== $(date '+%F %T') เริ่มอัปเดต (สั่งจาก: $BY · จาก $FROM)"; } >> "$LOG"
( cd "$DIR" && timeout 1800 bash install.sh ) > "$ST/last.log" 2>&1; RC=$?
cat "$ST/last.log" >> "$LOG"
TO=$(git -C "$DIR" rev-parse --short HEAD 2>/dev/null || echo "?"); MSG=$(git -C "$DIR" log -1 --format=%s 2>/dev/null | head -c 200)
UP=$(docker ps --filter name="$CT" --format '{{.Status}}' | head -1)
OK=false; [ "$RC" = "0" ] && OK=true
TAIL=$(tail -n 12 "$ST/last.log" | sed 's/\x1b\[[0-9;]*m//g')
STATUS=$(python3 - "$AT" "$(date +%s)" "$BY" "$FROM" "$TO" "$OK" "$RC" "$MSG" "$UP" "$TAIL" <<'PY'
import json,sys
a=sys.argv
print(json.dumps({"at":int(a[1])*1000,"done":int(a[2])*1000,"by":a[3],"from":a[4],"to":a[5],"ok":a[6]=="true","code":int(a[7]),"msg":a[8],"up":a[9],"tail":a[10][-1500:],"notified":False},ensure_ascii=False))
PY
)
# รอ Mc Rich ขึ้นแล้วค่อยเขียนผล (ให้แอปอ่าน + แจ้ง LINE)
for i in $(seq 1 60); do docker exec "$CT" true 2>/dev/null && break; sleep 5; done
echo "$STATUS" | docker exec -i "$CT" sh -c 'mkdir -p /data/mcrich/deploy && cat > /data/mcrich/deploy/status.json' 2>/dev/null || echo "$STATUS" > "$ST/status.json"
echo "===== $(date '+%F %T') จบ (rc=$RC · $FROM → $TO)" >> "$LOG"
