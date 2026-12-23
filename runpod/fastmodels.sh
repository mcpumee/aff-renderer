#!/usr/bin/env bash
# fastmodels.sh — ก๊อปโมเดลจาก Global volume (ดิสก์ผ่านเน็ต อ่านทีละส่วนช้ามาก ~3MB/วิ) ลงดิสก์ใน pod (เร็ว ~180MB/วิ)
# แล้วรีสตาร์ต ComfyUI ให้อ่านจากในเครื่อง · ต้นฉบับบน volume ไม่ถูกแตะ · ไฟล์ในเครื่องหายเมื่อปิด pod (รันใหม่ทุก pod)
# ใช้: bash /workspace-global/tools/fastmodels.sh [talk|image|action|animate|all|full]   (ค่าเริ่มต้น all = talk+image · action = all+clip_vision · full = all+animate)
#   talk  = ลิปซิงก์ InfiniteTalk (Wan 2.1)  ~33GB ~3.5 นาที
#   image = สร้างภาพ Qwen Image 2.1 Edit (ปุ่ม 🎨 ใน Mc Rich)
#   action = 🎬 ฉากแอ็คชั่น Wan 2.1 I2V (ใช้โมเดลชุดเดียวกับลิปซิงก์ + clip_vision_h) · ไม่ต้องโหลดเพิ่ม
#   animate = 🕺 คลิปเทรนด์ เต้นตาม (Wan Animate 2 รุ่นเร็ว) ~18GB
G=/workspace-global/comfy/models; L=/workspace/models-local; C=/workspace/runpod-slim/ComfyUI
TALK="diffusion_models/Wan2_1-I2V-14B-480p_fp8_e4m3fn_scaled_KJ.safetensors text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors vae/wan_2.1_vae.safetensors loras/lightx2v_I2V_14B_480p_cfg_step_distill_rank64_bf16.safetensors audio_encoders/wav2vec2-chinese-base_fp16.safetensors model_patches/wan2.1_infiniteTalk_single_fp16.safetensors model_patches/wan2.1_infiniteTalk_multi_fp16.safetensors"
IMAGE="diffusion_models/qwen_image_2.1_int8_convrot.safetensors text_encoders/qwen3vl_8b_int8_convrot.safetensors vae/qwen_image_2.1_vae_bf16.safetensors"
ANIM="diffusion_models/wan_animate_2_distill_int8_convrot.safetensors clip_vision/clip_vision_h.safetensors text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors vae/Wan2_1_VAE_bf16.safetensors"
case "${1:-all}" in talk) F=$TALK;; image) F=$IMAGE;; animate) F=$ANIM;; action) F="$TALK $IMAGE clip_vision/clip_vision_h.safetensors";; all) F="$TALK $IMAGE";; full) F="$TALK $IMAGE $ANIM";; *) echo "ใช้: fastmodels.sh [talk|image|action|animate|all|full]"; exit 1;; esac
need=0; for f in $F; do [ -f $G/$f ] && need=$((need + $(stat -c%s $G/$f))); done
free=$(df --output=avail -B1 /workspace | tail -1)
[ "$need" -lt "$free" ] || { echo "❌ ดิสก์ใน pod ไม่พอ (ต้องการ $((need/1073741824))GB ว่าง $((free/1073741824))GB) · เพิ่ม Container disk"; exit 1; }
echo "เริ่มก๊อปโมเดล $(date +%T) · รวม ~$((need/1073741824))GB"
for f in $F; do mkdir -p $L/$(dirname $f)
  [ -f $G/$f ] || { echo "  ⚠️ ไม่มีบน volume: $f"; continue; }
  if [ -s $L/$f ] && [ $(stat -c%s $L/$f) = $(stat -c%s $G/$f) ]; then echo "  มีแล้ว $f"; continue; fi
  t=$(date +%s); cp $G/$f $L/$f.part && mv $L/$f.part $L/$f && echo "  ✅ $f $(( $(stat -c%s $L/$f)/1048576 ))MB $(( $(date +%s)-t ))s"
done
if [ -f $C/extra_model_paths.yaml ] && ! grep -q models-local $C/extra_model_paths.yaml; then echo "⚠️ มี extra_model_paths.yaml ของเดิม ไม่เขียนทับ — เพิ่ม local_fast เอง"; else
cat > $C/extra_model_paths.yaml <<'Y'
local_fast:
  base_path: /workspace/models-local
  is_default: true
  diffusion_models: diffusion_models
  text_encoders: text_encoders
  vae: vae
  loras: loras
  audio_encoders: audio_encoders
  model_patches: model_patches
  clip_vision: clip_vision
Y
fi
echo "รีสตาร์ต ComfyUI"
pkill -f "main.py --enable-manager"; sleep 3
cd $C && nohup python main.py --enable-manager --listen 127.0.0.1 --port 18188 > /workspace/comfy.log 2>&1 &
for i in $(seq 1 60); do curl -s -m 2 localhost:18188/system_stats >/dev/null && { echo "✅ ComfyUI พร้อม $(date +%T) (อ่านโมเดลจากดิสก์ใน pod)"; exit 0; }; sleep 3; done
echo "⚠️ ComfyUI ยังไม่ขึ้น ดู log: tail -50 /workspace/comfy.log"
