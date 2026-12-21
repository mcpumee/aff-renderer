#!/usr/bin/env bash
# seedvr2-node.sh — ติดตั้ง node ComfyUI-SeedVR2_VideoUpscaler (ปุ่ม ⬆️ ขยาย 1080p ใน Mc Rich) ลง ComfyUI ของ pod นี้
# node อยู่บนดิสก์ pod (หายเมื่อลบ pod → รันใหม่ทุก pod) · โมเดลอยู่บน volume แล้ว: comfy/models/SEEDVR2/
# ติดตั้งแค่แพ็กเกจที่ยังไม่มี · ไม่แตะ torch/torchvision ของ ComfyUI
# ลำดับตอนเปิด pod: relink.sh → seedvr2-node.sh → fastmodels.sh (fastmodels รีสตาร์ต ComfyUI ให้โหลด node ใหม่)
C=/workspace/runpod-slim/ComfyUI; N=$C/custom_nodes/ComfyUI-SeedVR2_VideoUpscaler
if [ ! -d $N ]; then git clone --depth 1 https://github.com/numz/ComfyUI-SeedVR2_VideoUpscaler $N || { echo "❌ clone SeedVR2 ไม่สำเร็จ"; exit 1; }; fi
python -m pip install -q "omegaconf>=2.3.0" "diffusers>=0.33.1" "peft>=0.17.0" "rotary_embedding_torch>=0.5.3" gguf && echo "✅ SeedVR2 node พร้อม (โหลดหลังรีสตาร์ต ComfyUI)"
ls /workspace-global/comfy/models/SEEDVR2/ 2>/dev/null | grep -q seedvr2_ema_3b || echo "⚠️ ไม่พบโมเดล SeedVR2 บน volume (comfy/models/SEEDVR2)"
