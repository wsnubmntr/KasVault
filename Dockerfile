FROM node:24-alpine AS base
ENV NEXT_TELEMETRY_DISABLED=1
# npm bawaan image diganti dengan versi yang sudah diperiksa (security/controls.md).
RUN npm install -g npm@12.2.2
WORKDIR /app

# 1. Dependensi. Diambil dari cache selama package-lock.json tidak berubah.
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# 2. Build. Tahap ini juga dipakai untuk menjalankan migrasi.
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Nilai tiruan, bukan rahasia. Hanya berlaku untuk perintah ini.
RUN DATABASE_URL="postgresql://build:build@127.0.0.1:5432/build" \
    BUILD_STANDALONE=1 \
    sh -c "npx prisma generate && npm run build"

# 3. Image akhir: hanya hasil build, tanpa kode sumber dan rahasia.
FROM base AS runner
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
USER node
EXPOSE 3000
CMD ["node", "server.js"]
