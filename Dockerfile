# Stage 1: Dependencies & Build
FROM node:26.15.1-slim AS builder

WORKDIR /app

RUN apt-get update && apt-get upgrade -y --no-install-recommends && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci

COPY . .

ENV NODE_ENV=production
RUN npm run build
RUN npm prune --omit=dev

# Stage 2: Production Runner
FROM node:26.15.1-slim AS runner

WORKDIR /app

RUN apt-get update && apt-get upgrade -y --no-install-recommends && rm -rf /var/lib/apt/lists/* \
  && mkdir -p /app/storage/apel-audio /app/storage/whisper-cache \
  && chown -R node:node /app/storage

ENV NODE_ENV=production
ENV PORT=3000

COPY --from=builder --chown=node:node /app/package*.json ./
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/build ./build
COPY --from=builder --chown=node:node /app/server.mjs ./server.mjs

USER node

EXPOSE 3000

CMD ["node", "./server.mjs"]
