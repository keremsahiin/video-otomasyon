#!/bin/zsh -l
# Çift tıklayınca paneli ve otomasyonu başlatır. Durdurmak için bu pencereyi kapatın.
cd "$(dirname "$0")" || exit 1
# Yeni sürüm yeni paket getirdiyse kurulur.
[ node_modules/.modules.yaml -nt pnpm-lock.yaml ] || { pnpm install --frozen-lockfile && touch node_modules/.modules.yaml; } || exit 1
# Yarım kalan kurulum bitmiş sayılmasın diye işaret dosyası en son yazılır.
[ -f .venv/hazir ] || { python3.13 -m venv .venv && .venv/bin/pip install -r python/requirements.txt && touch .venv/hazir; } || exit 1
exec pnpm -s basla --ac
