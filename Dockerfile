# ===== Stage 1: Build Frontend (Vite + React + Tailwind) =====
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src
RUN npm run build

# ===== Stage 2: Production Single-Container Runtime (ARM64/x64, node:sqlite + Socket.IO + dist/) =====
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist
COPY public/vocab ./public/vocab
COPY server/index.mjs ./server/index.mjs

RUN mkdir -p /app/server/data

EXPOSE 3001
CMD ["node", "server/index.mjs"]
