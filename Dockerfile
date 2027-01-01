# syntax=docker/dockerfile:1
# Panel ve işçi aynı imajdan çalışır; hangisinin açılacağını compose.yaml söyler.
FROM node:26-trixie-slim
LABEL proje=video-otomasyon
# ffmpeg ses ve görüntü için; lib* paketleri kurgu tarayıcısı için.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates ffmpeg procps python3 python3-venv \
  libasound2t64 libatk-bridge2.0-0 libatk1.0-0 libcairo2 libcups2 libdbus-1-3 libgbm1 libnss3 libpango-1.0-0 libxcomposite1 libxdamage1 libxfixes3 libxkbcommon0 libxrandr2 \
  && rm -rf /var/lib/apt/lists/* && npm install -g pnpm@10.14.0 && npm cache clean --force
WORKDIR /app
COPY python/requirements.txt python/
RUN python3 -m venv .venv && .venv/bin/pip install --no-cache-dir -r python/requirements.txt
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm pnpm install --frozen-lockfile --store-dir /pnpm --package-import-method copy \
  && node -e 'import("@remotion/renderer").then((r) => r.ensureBrowser())'
COPY . .
RUN pnpm exec next build
ENV NODE_ENV=production OTOMASYON_VERI=/veri OTOMASYON_DB=/db OTOMASYON_GIZLI=/veri/gizli/.env OTOMASYON_MAC=host.docker.internal
EXPOSE 4300
