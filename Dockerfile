# syntax=docker/dockerfile:1.7

# --- Stage 1: build the Vite frontend in full mode (all routes, including /login) ---
FROM node:22-alpine AS frontend
WORKDIR /build
COPY package.json package-lock.json ./
# Match the npm version that wrote the lockfile (v12 writes lockfileVersion 4).
RUN npm install -g npm@12 && npm ci --no-audit --no-fund
COPY index.html vite.config.js postcss.config.js tailwind.config.js eslint.config.js ./
COPY public ./public
COPY src ./src
RUN npm run build

# --- Stage 2: install server deps (includes @prisma/client + generated engines) ---
FROM node:22-alpine AS server-deps
WORKDIR /app/server
RUN apk add --no-cache openssl
COPY server/package.json server/package-lock.json ./
COPY server/prisma ./prisma
RUN npm install -g npm@12 \
 && npm ci --no-audit --no-fund --ignore-scripts \
 && npx prisma generate

# --- Stage 3: runtime image ---
FROM node:22-alpine AS runtime
RUN apk add --no-cache openssl tini
WORKDIR /app

# Server code + installed deps
COPY --from=server-deps /app/server/node_modules ./server/node_modules
COPY server/package.json server/package-lock.json ./server/
COPY server/prisma ./server/prisma
COPY server/src ./server/src
COPY server/scripts ./server/scripts

# Built frontend
COPY --from=frontend /build/dist ./dist

ENV NODE_ENV=production \
    PORT=8080 \
    STATIC_DIR=/app/dist

EXPOSE 8080

# node --env-file in server/package.json is a no-op when the file is absent, and App Runner
# injects env vars into process.env directly, so we invoke src/index.js without --env-file.
WORKDIR /app/server
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "src/index.js"]
