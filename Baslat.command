#!/bin/zsh -l
# Çift tıklayınca otomasyonu Docker'da derler, başlatır ve paneli açar. Yalnız ilk kurulumda ve yeni sürümde gerekir;
# sonrasında Docker Desktop'taki "video-otomasyon" grubu kendiliğinden çalışır.
cd "$(dirname "$0")" || exit 1
dur() { print "\n$1\n"; exit 1; }
command -v docker >/dev/null || dur "Docker Desktop kurulu değil. https://www.docker.com/products/docker-desktop adresinden kurup yeniden açın."
# Eski sürümün Terminal'de çalışan hâli aynı veriye yazar; ikisi birlikte açılmaz.
if [[ -f data/isci.pid ]] && ps -p "$(<data/isci.pid)" -o command= 2>/dev/null | grep -q worker/index; then
  dur "Otomasyon eski Terminal penceresinde çalışıyor. O pencereyi kapatıp bu dosyayı yeniden açın."
fi
if ! docker info >/dev/null 2>&1; then
  print "Docker açılıyor…"; open -ga Docker
  for i in {1..90}; do docker info >/dev/null 2>&1 && break; sleep 2; done
  docker info >/dev/null 2>&1 || dur "Docker açılamadı. Docker Desktop'ı açıp yeniden deneyin."
fi
mkdir -p data/gizli && chmod 700 data/gizli
[[ -f .env && ! -f data/gizli/.env ]] && mv .env data/gizli/.env
dilim="$(readlink /etc/localtime)"; export TZ="${${dilim#*zoneinfo/}:-Europe/Istanbul}"
print "Hazırlanıyor… İlk seferde 5-10 dakika sürebilir."
docker compose up -d --build --wait || dur "Başlatılamadı. Ayrıntı için: docker compose logs"
docker image prune -f --filter label=proje=video-otomasyon >/dev/null
mac/kur.sh
open http://127.0.0.1:4300
print "Otomasyon Docker'da çalışıyor. Bu pencere kapanabilir."
[[ $TERM_PROGRAM == Apple_Terminal ]] && { nohup zsh -fc 'sleep 1; osascript -e "tell application \"Terminal\" to close (every window whose name contains \"Baslat.command\") saving no"' >/dev/null 2>&1 &! }
exit 0
