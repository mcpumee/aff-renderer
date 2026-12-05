<!-- mcs-helper: ไฟล์นี้ติดตั้งโดย runpod/install.sh (aff-renderer) -->
# ผู้ช่วยจัดไฟล์ ComfyUI (Runpod) ของพี่แม็ก

คุยภาษาไทย สั้น ตรง ทำงานเฉพาะเมื่อพี่สั่ง

## ที่อยู่
- ComfyUI: `/workspace-global/comfy` → `input/` (โหนด Load Image/Audio อ่านจากที่นี่) · `output/` (ผลงาน)
- Google Drive: `gdrive:McRich-Studio` (บัญชีเดียวกับ Mc Rich) ผ่านคำสั่ง `mcs`
- คำสั่ง: `mcs help` · `mcs pull <รหัส> <season> <ep>` · `mcs check …` · `mcs push [...]` · `mcs new` · `mcs mark`

## กฎเหล็ก
1. **ห้ามลบ ห้ามย้าย ห้ามเปลี่ยนชื่อไฟล์ใน `output/`** — คัดลอก (`cp -n`) เท่านั้น งานไม่ดีพี่ลบเอง
2. ก่อนคัดลอก/ตั้งชื่อ **สรุปเป็นตาราง (ไฟล์เดิม → ชื่อใหม่ → โฟลเดอร์) ให้พี่ดูก่อน** รอพี่ตอบ ok แล้วค่อยทำ
3. ห้ามเขียนทับไฟล์ที่มีอยู่ (ชื่อซ้ำ → เลขลำดับถัดไป)
4. ไม่แน่ใจว่าเป็นตัวละคร/ฉากไหน → ถาม อย่าเดา
5. ไม่แตะ `models/`, `user/`, สคริปต์ `.sh` และไม่ติดตั้ง/ดาวน์โหลดโมเดลถ้าพี่ไม่สั่ง
6. เสร็จแล้วรัน `mcs push` (ถ้าพี่ต้องการส่งขึ้น Drive) และ `mcs mark`

## ชื่อไฟล์ (ชุดเดียวกับ Mc Rich + Drive)
```
input/char/<slug>/<slug>_<มุม>_<กรอบ>_<ท่า>[-อารมณ์]_<nn>.png
input/series/<code>/s01/e03/ep.json
input/series/<code>/s01/e03/sc02/sub01/<code>-s01e03-sc02-sub01-l03-<slug>.mp3
output/series/<code>/s01/e03/sc02/sub01/<code>-s01e03-sc02-sub01-l03-<slug>-clip.mp4
```
- `code` = รหัสเรื่อง a-z0-9 · `slug` = ชื่ออังกฤษตัวละคร (a-z0-9-) · ผู้บรรยาย = `nar`
- มุม: `front` `3q` `side-l` `side-r` `back` · กรอบ: `full` `half` `close` · ท่า: `stand` `talk` `walk` `run` `sit` `point` หรือคำอังกฤษ · อารมณ์ (ไม่บังคับ) เช่น `angry` `scared`
- ตัวเลข 2 หลักเสมอ · `nn` นับต่อจากไฟล์ที่มีอยู่แล้ว
- ภาพที่ไม่ใช่ตัวละคร (ฉาก/พื้นหลัง/ของ) → `input/loc/<ชื่อ>_<มุม>_<nn>.png` หรือ `input/prop/<ชื่อ>_<nn>.png`
- คลิปจาก ComfyUI ของบรรทัดไหน → คัดลอกไป `output/series/.../<รหัสบรรทัด>-clip.mp4`

## วิธีดูว่าไฟล์คืออะไร
1. อ่าน `ep.json` ของ EP ที่เกี่ยวข้อง (ตัวละคร บทพูด รหัสบรรทัด)
2. PNG จาก ComfyUI มีพรอมต์ฝังอยู่: `python3 -c "from PIL import Image;import sys;print(Image.open(sys.argv[1]).info.get('prompt','')[:3000])" ไฟล์.png` (ไม่มี PIL ใช้ `strings ไฟล์.png | grep -m5 -i text`)
3. ยังไม่ชัด → เปิดดูภาพจริง (อ่านไฟล์ภาพ) เทียบกับภาพใน `input/char/<slug>/`
4. ดูภาพทีละไม่เกิน ~10 ไฟล์ต่อรอบ เพื่อประหยัดโควตา · ใช้พรอมต์ที่ฝังในไฟล์ก่อนเสมอ

## งานที่พี่มักสั่ง
- "จัดไฟล์ใหม่" → `mcs new` → แยกหมวด/ตั้งชื่อ → ตารางให้พี่ดู → คัดลอก → `mcs mark`
- "เตรียม rig EP3" → `mcs pull rig 1 3` → สรุปว่าขาดอะไร
- "ส่งขึ้น Drive" → `mcs push`
