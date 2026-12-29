FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends fonts-dejavu-core fonts-thai-tlwg fonts-noto-color-emoji fonts-noto-cjk ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.mjs pay.mjs create.mjs extras.mjs video.mjs schedule.mjs postplan.mjs growth.mjs chat.mjs auto.mjs backoffice.mjs privacy.mjs viral.mjs samples.mjs linkread.mjs social.mjs film.mjs promptlib.mjs scriptvoice.mjs comfy.mjs drama.mjs assemble.mjs storyclip.mjs trendstory.mjs funfx.mjs teaser.mjs trend.mjs promo.mjs hd.mjs deploy.mjs works.mjs avatar.mjs flow.mjs costs.mjs costreport.mjs remix.mjs leonardo.mjs or-smoke.mjs or-face.mjs or-i2v-test.mjs or-avatar-test.mjs voice-test.mjs zip.mjs link-test.mjs admin.mjs schema.sql ./
COPY public ./public
COPY seed ./seed
ENV PORT=3200 DATA_DIR=/data/mcrich NODE_ENV=production
EXPOSE 3200
CMD ["node", "server.mjs"]
