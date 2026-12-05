#!/usr/bin/env bash
# รันทุก pod (เรียกจาก relink.sh): Global volume ตั้งสิทธิ์รันไฟล์ไม่ได้ จึงคัดลอก rclone และสร้างคำสั่ง mcs / jad ไว้บนดิสก์ของ pod
T=/workspace-global/tools
[ -s "$T/bin/rclone" ] && install -m 755 "$T/bin/rclone" /usr/local/bin/rclone
for c in mcs jad; do printf '#!/bin/sh\nexec bash %s/bin/%s "$@"\n' "$T" "$c" > /usr/local/bin/$c; chmod 755 /usr/local/bin/$c; done
