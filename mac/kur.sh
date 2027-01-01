#!/bin/zsh -f
# Mac yardımcısını kurar ve başlatır; "kaldir" ile siler. Yardımcı masaüstü klasörünün dışına kopyalanır,
# çünkü arka plan programları oraya erişmek için izin ister.
ad=local.video-otomasyon.yardimci
yer="$HOME/Library/Application Support/Video Otomasyon" kayit="$HOME/Library/LaunchAgents/$ad.plist"
launchctl bootout "gui/$UID/$ad" 2>/dev/null
if [[ $1 == kaldir ]]; then rm -rf "$yer" "$kayit"; echo "Mac yardımcısı kaldırıldı."; exit 0; fi
# 1.4'ün Terminal penceresi açan otomatik başlatması; yerini bu yardımcı aldı.
rm -f "$HOME/Library/LaunchAgents/local.video-otomasyon.plist"
mkdir -p "$yer" "${kayit:h}" && cp "${0:A:h}/yardimci.sh" "$yer/yardimci.sh" || exit 1
cat > "$kayit" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$ad</string>
  <key>ProgramArguments</key><array><string>/bin/zsh</string><string>-f</string><string>$yer/yardimci.sh</string></array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ProcessType</key><string>Background</string>
</dict></plist>
P
# Yeni kaldırılan kayıt hemen geri alınmayabilir; birkaç kez denenir.
for i in 1 2 3 4 5; do launchctl bootstrap "gui/$UID" "$kayit" 2>/dev/null && exit 0; sleep 1; done
echo "Mac yardımcısı başlatılamadı; bildirim ve uyanık tutma çalışmaz."; exit 1
