#!/bin/bash
# โฆษณา Mc Rich 25 วิ · ประกอบคลิป 720x1280
# ใช้: T1..T6 = คลิปพูด (ไกรทอง ริน ลุงกฤต จ่าพาก พระอินทร์ ริน-ปิด) · I1..I5 = ภาพฮีโร่ · C1..C5 = เสียง "แม็คริช!" · OUT = ไฟล์ผล
set -e
W=720; H=1280; FPS=25
FONT=$(fc-list | grep -i -E '/Garuda-Bold\.' | head -1 | cut -d: -f1)
[ -f "$FONT" ] || FONT=$(fc-list | grep -i -E '/Loma-Bold\.' | head -1 | cut -d: -f1)
echo "font: $FONT"
TMP=$(mktemp -d)
CAP=("ไม่มีใครเป็นคนจริง" "สร้างนักแสดงเอง" "AI ช่วยเขียนบท" "พากย์ไทย ปากตรงเสียง" "ทำละครเป็นซีรีส์")
txt() { # $1 ข้อความ $2 ขนาด $3 y $4 สี
  printf "drawtext=fontfile='%s':text='%s':fontsize=%s:fontcolor=%s:borderw=6:bordercolor=black:x=(w-text_w)/2:y=%s" "$FONT" "$1" "$2" "${4:-white}" "$3"
}
AE="-c:a aac -ar 44100 -ac 2 -b:a 160k"
VE="-c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p -r $FPS"
# 1–5 คลิปพูด: ขยายเต็มจอ + แฟลชขาวตอนเข้า + ข้อความใหญ่ด้านบน (เด้งเข้า 0.25 วิ)
for i in 1 2 3 4 5; do
  eval SRC=\$T$i; C=${CAP[$((i-1))]}
  ffmpeg -v error -y -i "$SRC" -filter_complex "[0:v]scale=$W:$H:force_original_aspect_ratio=increase:flags=lanczos,crop=$W:$H,setsar=1,fps=$FPS,fade=t=in:st=0:d=0.18:color=white,$(txt "$C" 'if(lt(t\,0.25)\,34+t*128\,66)' 'h*0.10')[v];[0:a]aresample=44100,apad=pad_dur=0.1[a]" -map "[v]" -map "[a]" -shortest $VE $AE "$TMP/s$i.mp4"
done
# 6 เรียงแถว: ภาพฮีโร่ 5 ตัวเป็นแถบตั้ง ค่อยๆ เผยทีละคน (ซ้าย→ขวา) + เสียงทุกคน "แม็คริช!"
SW=$((W/5)); D6=3.2
IN=""; F=""; for i in 1 2 3 4 5; do eval IMG=\$I$i; IN="$IN -loop 1 -t $D6 -i $IMG"; F="$F[$((i-1)):v]scale=-2:$H,crop=$SW:$H,setsar=1,fps=$FPS,fade=t=in:st=$(awk "BEGIN{printf \"%.2f\", 0.25*($i-1)}"):d=0.25[p$i];"; done
eval CA1=\$C1; eval CA2=\$C2; eval CA3=\$C3; eval CA4=\$C4; eval CA5=\$C5
ffmpeg -v error -y $IN -i "$CA1" -i "$CA2" -i "$CA3" -i "$CA4" -i "$CA5" -filter_complex "${F}[p1][p2][p3][p4][p5]hstack=inputs=5,zoompan=z='min(1.0+0.0015*on\,1.12)':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=${W}x${H}:fps=$FPS,$(txt 'ไม่ต้องมีกล้อง ไม่ต้องมีนักแสดง' 44 'h*0.08'),$(txt 'Mc Rich' 'if(lt(t\,1.6)\,0\,130)' 'h*0.72' '#FFD54A')[v];[5:a]adelay=1500|1500[a1];[6:a]adelay=1520|1520[a2];[7:a]adelay=1540|1540[a3];[8:a]adelay=1500|1500[a4];[9:a]adelay=1560|1560[a5];[a1][a2][a3][a4][a5]amix=inputs=5:normalize=0,volume=0.9,aresample=44100,apad,atrim=0:$D6[a]" -map "[v]" -map "[a]" -t $D6 $VE $AE "$TMP/s6.mp4"
# 7 ปิดท้าย: รินชวน + โลโก้
ffmpeg -v error -y -i "$T6" -filter_complex "[0:v]scale=$W:$H:force_original_aspect_ratio=increase:flags=lanczos,crop=$W:$H,setsar=1,fps=$FPS,fade=t=in:st=0:d=0.18:color=white,$(txt 'Mc Rich' 120 'h*0.10' '#FFD54A'),$(txt 'ทำละครเรื่องแรกของคุณ' 46 'h*0.20')[v];[0:a]aresample=44100,apad=pad_dur=0.6[a]" -map "[v]" -map "[a]" -shortest $VE $AE "$TMP/s7.mp4"
# 8 การ์ดจบ 1.5 วิ
ffmpeg -v error -y -f lavfi -i "color=c=black:s=${W}x${H}:r=$FPS:d=1.5" -f lavfi -i "anullsrc=r=44100:cl=stereo" -filter_complex "[0:v]$(txt 'Mc Rich' 140 '(h-text_h)/2-60' '#FFD54A'),$(txt 'ทักมาลองฟรี' 54 '(h)/2+80'),fade=t=in:st=0:d=0.3[v]" -map "[v]" -map 1:a -t 1.5 $VE $AE "$TMP/s8.mp4"
for i in 1 2 3 4 5 6 7 8; do echo "file '$TMP/s$i.mp4'"; done > "$TMP/list.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$TMP/list.txt" $VE $AE -movflags +faststart "$OUT"
ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT"
rm -rf "$TMP"
