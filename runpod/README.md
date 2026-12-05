# ผู้ช่วยจัดไฟล์ ComfyUI บน Runpod (mcs + jad)

ใช้ชื่อไฟล์ชุดเดียวกับ Mc Rich และ Google Drive (`McRich-Studio/`) · ติดตั้งลง Global volume ครั้งเดียว ใช้ได้ทุก pod

## ติดตั้ง (ครั้งเดียว ~2 นาที)
เปิด pod → JupyterLab → Terminal:
```
bash /workspace-global/comfy/relink.sh
curl -fsSL https://raw.githubusercontent.com/mcpumee/aff-renderer/main/runpod/install.sh | bash
mcs login
```
`mcs login` ถาม Client ID / secret ของ Google Cloud project `rclone-runpod` (ใช้ได้ถาวร) แล้วใช้คอม Windows 1 ครั้ง: `rclone.exe authorize "drive" "<client id>" "<client secret>"` → ล็อกอิน → คัดลอก token มาวาง

สิ่งที่ตัวติดตั้งแก้: เพิ่ม `tools/` (rclone, mcs, jad) · `comfy/CLAUDE.md` (ไม่ทับถ้ามีของเดิม) · โฟลเดอร์ `input/char|series|loc|prop` · ต่อท้าย `relink.sh` 1 บรรทัด (สำรองไฟล์เดิมเป็น `relink.sh.bak-วันเวลา`)

## ใช้งาน
| คำสั่ง | ทำอะไร |
|---|---|
| `mcs pull rig 1 3` | ดึง EP3 Season1 เรื่อง rig (เสียง + ep.json + ภาพตัวละครที่ใช้) ลง `input/` |
| `mcs check rig 1 3` | เช็กทุกบรรทัด: มีเสียง / ภาพท่า / คลิป ครบไหม |
| `mcs push` | ส่ง `output/series/...` และท่าใหม่ใน `input/char` ขึ้น Drive |
| `mcs new` · `mcs mark` | ดูไฟล์ใหม่ใน output ที่ยังไม่จัด · จำว่าจัดถึงตรงนี้แล้ว |
| `jad` | ผู้ช่วย AI (Claude) ดูภาพแล้วตั้งชื่อ/จัดหมวดให้ · สรุปให้ดูก่อนทุกครั้ง · ไม่ลบ/ย้ายไฟล์ใน output |

ทุกคำสั่งรันเฉพาะตอนพี่สั่ง ไม่มีอะไรรันเองตามเวลา · `mcs` ไม่ใช้ GPU และไม่ใช้โควตา Claude
