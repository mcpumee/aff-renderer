#!/usr/bin/env bash
# boot.sh — ตั้งค่า pod ครบในคำสั่งเดียว (แทนการพิมพ์ relink → seedvr2-node → fastmodels ทีละคำสั่ง)
# ใช้เอง:   bash /workspace-global/tools/boot.sh [all|talk|image|action|full]   (ค่าเริ่ม action = ลิปซิงก์ + สร้างภาพ + clip_vision)
# ให้รันเองตอน pod เปิด: ตั้ง Start command / hook ของ template ให้เรียกไฟล์นี้ (ทดสอบคืน 23 ธ.ค.)
# เสร็จแล้วสร้างไฟล์ ComfyUI/temp/mcrich_ready.txt → Mc Rich เห็นแล้วเริ่มส่งงาน (ComfyUI ล้างโฟลเดอร์ temp ทุกครั้งที่เริ่มใหม่ → ไฟล์เก่าไม่ค้าง)
# ไม่แตะไฟล์บน Global volume (relink แค่สร้างลิงก์ · fastmodels ก๊อปโมเดลลงดิสก์ใน pod)
V=/workspace-global; C=/workspace/runpod-slim/ComfyUI; M=${1:-${MCRICH_MODELS:-action}}
LOG=/workspace/boot.log; exec > >(tee -a $LOG) 2>&1
echo "== boot.sh เริ่ม $(date '+%F %T') · โมเดล: $M =="
# 1) รอ template ติดตั้ง/เปิด ComfyUI เสร็จ (pod ใหม่อาจใช้หลายนาที)
for i in $(seq 1 180); do [ -f $C/main.py ] && curl -s -m 2 localhost:18188/system_stats >/dev/null && break; sleep 5; done
curl -s -m 2 localhost:18188/system_stats >/dev/null || { echo "❌ ComfyUI ไม่ขึ้นใน 15 นาที · ดู log ของ template"; exit 1; }
echo "✓ ComfyUI ของ template พร้อม $(date +%T)"
# 2) ลิงก์ models/input/output/user ไป Global volume (+ คำสั่ง mcs/jad)
bash $V/comfy/relink.sh || echo "⚠️ relink.sh มีข้อผิดพลาด"
# 3) node ขยาย HD
bash $V/tools/seedvr2-node.sh || echo "⚠️ seedvr2-node.sh ไม่สำเร็จ (ปุ่ม HD จะใช้ไม่ได้)"
# 4) ก๊อปโมเดลลงดิสก์ pod + รีสตาร์ต ComfyUI
bash $V/tools/fastmodels.sh "$M" || { echo "❌ fastmodels.sh ไม่สำเร็จ"; exit 1; }
curl -s -m 5 localhost:18188/system_stats >/dev/null || { echo "❌ ComfyUI ไม่ขึ้นหลังรีสตาร์ต"; exit 1; }
# 5) บอก Mc Rich ว่าพร้อม
mkdir -p $C/temp && date '+%F %T' > $C/temp/mcrich_ready.txt
echo "✅ pod พร้อมใช้ $(date +%T) · Mc Rich จะเริ่มส่งงานเองภายใน ~1 นาที"
# 6) โมเดลที่ใช้ไม่บ่อย (แทนคนในคลิป SCAIL · เต้นตาม Wan Animate) ก๊อปต่อเบื้องหลังหลังพร้อมแล้ว (ไม่ทำให้ pod พร้อมช้าลง)
#    ถ้าไม่ก๊อป ComfyUI อ่านจาก Global volume ทีละน้อย ช่วงแรกค้างได้ ~30 นาที (เจอ 24 ธ.ค.) · ComfyUI หาไฟล์ในเครื่องก่อนเองเมื่อก๊อปเสร็จ (ไม่ต้องรีสตาร์ต)
L=/workspace/models-local; G=$V/comfy/models
for f in diffusion_models/wan2.1_14B_SCAIL_2_int8_convrot.safetensors diffusion_models/wan_animate_2_distill_int8_convrot.safetensors; do
  [ -f $G/$f ] || continue; [ -s $L/$f ] && [ $(stat -c%s $L/$f) = $(stat -c%s $G/$f) ] && continue
  mkdir -p $L/$(dirname $f); t=$(date +%s); cp $G/$f $L/$f.part && mv $L/$f.part $L/$f && echo "  ✅ (เบื้องหลัง) $f $(( $(date +%s)-t ))s"
done
echo "== boot.sh จบ $(date +%T) =="
