#!/bin/zsh -f
# Video Otomasyon Mac yardımcısı. Docker'ın yapamadığı üç işi yapar: bildirim gösterir, üretim sürerken Mac'i
# uyanık tutar, seçildiyse oturum açılınca Docker'ı başlatır. Panelden kapatılır: Sistem sayfası.
panel="${OTOMASYON_PANEL:-http://127.0.0.1:4300}"
flag="${0:A:h}/baslangic"
bildir="${OTOMASYON_OSASCRIPT:-osascript}" uyanik="${OTOMASYON_CAFFEINATE:-caffeinate}" ac="${OTOMASYON_OPEN:-open}"
nobet=0
birak() { (( nobet )) && kill $nobet 2>/dev/null; nobet=0; }
trap 'birak; exit 0' TERM INT HUP

[[ -f $flag ]] && $ac -ga Docker

while :; do
  istek=0
  # Başlık, tarayıcıdaki başka bir sitenin aynı isteği yapmasını engeller.
  if rapor="$(curl -sf -m 4 -X POST -H 'x-mac-yardimcisi: 1' "$panel/api/mac")"; then
    while IFS=$'\t' read -r tur a b; do
      case $tur in
        uyanik) istek=$a ;;
        baslangic) if [[ $a == 1 ]]; then touch "$flag"; else rm -f "$flag"; fi ;;
        # Metin komuta yazılmaz, parametre olarak verilir; tırnaklar komut sayılmaz.
        bildirim) $bildir -e 'on run argv' -e 'display notification (item 2 of argv) with title (item 1 of argv)' -e 'end run' "$a" "$b" >/dev/null 2>&1 ;;
      esac
    done <<< "$rapor"
  fi
  if [[ $istek == 1 ]]; then
    (( nobet )) && kill -0 $nobet 2>/dev/null || { $uyanik -i -w $$ >/dev/null 2>&1 & nobet=$!; }
  else birak; fi
  sleep "${OTOMASYON_ARA:-5}" & wait $!
done
