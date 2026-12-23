# ฉากทดสอบแอ็คชั่น 15 วิ · ไกรทองปะทะชาละวัน (9:16)
ทุกช็อต: สร้างภาพ (Qwen + ภาพอ้างอิงไกรทอง) → Wan 2.1 I2V 5 วิ (wf wan21-i2v-action) → เลือกช่วงดีสุด 1.5–2.5 วิ → action-cut.mjs
ภาพ: แสงเย็นสีทอง-ม่วง ภาพยนตร์ เลนส์กว้าง ไม่มีตัวหนังสือ

| # | วิ | ภาพตั้งต้น (EN prompt) | การเคลื่อนไหว (EN prompt ใส่ 5.text) | เสียง |
|---|---|---|---|---|
| 1 | 2.0 | Aerial wide shot of a wide tropical river at golden dusk, jungle banks, a small wooden boat in the middle, a huge dark shadow under the water near the boat | Drone flies forward fast over the river toward the boat, the dark shadow moves under the water, ripples spread | river-amb, boom-riser |
| 2 | 2.0 | Low-angle shot of Kraithong standing on the bow of a wooden boat holding a long spear, cloth sash blowing, river and sunset behind | Camera pushes in fast from low angle, wind whips his sash and hair, he grips the spear and shifts into a fighting stance | wind-whoosh |
| 3 | 2.0 | Close shot of the river surface erupting as a gigantic crocodile with gold-green scales bursts out, jaws open, water spray | The crocodile explodes out of the water toward the camera, huge spray, water droplets fly, slow motion | water-burst, croc-roar |
| 4 | 1.8 | Kraithong mid-leap from the boat, spear raised over his head, crocodile jaws below, dramatic sky | He leaps toward the camera with the spear raised, camera tracks with him, motion blur, fast action | jump-whoosh |
| 5 | 1.5 | Extreme close-up of a spear tip striking hard crocodile scales, sparks and water spray | The spear strikes the scales, sparks and spray burst, camera shakes on impact | spear-clang, impact-hit (hit: แฟลช) |
| 6 | 2.0 | Underwater murky green shot, silhouette of a man wrestling a huge crocodile, light rays from above, bubbles | They spin and struggle underwater, bubbles rush upward, light rays flicker | underwater |
| 7 | 1.7 | Close-up of Kraithong bursting out of the water, face wet, determined eyes, water splashing | He bursts up out of the water gasping, water streams off his face and hair, camera handheld | surface-gasp |
| 8 | 2.0 | Wide shot of Kraithong standing on the back of the defeated giant crocodile in shallow river water at sunset, spear planted | Camera orbits slowly around him, water drips, sunset glow, heroic | drums ท้าย + boom |

เพลง: drums (vol 0.45) ตลอด · บรรยากาศ: river-amb (vol 0.3)
ช็อต 3 ใส่ speed 0.6 (สโลว์) · ช็อต 5 hit:true
