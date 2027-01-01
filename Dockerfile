FROM node:24-trixie-slim AS build

WORKDIR /app

ENV FFMPEG_BIN=/bin/true

COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

COPY . .
RUN npm run build \
  && npm prune --omit=dev \
  && rm -rf node_modules/ffmpeg-static node_modules/ffprobe-static

FROM node:24-trixie-slim

ARG INSTALL_FFMPEG=false

WORKDIR /app

RUN apt-get update \
  && apt-get install --no-install-recommends -y curl \
  && if [ "$INSTALL_FFMPEG" = "true" ]; then apt-get install --no-install-recommends -y ffmpeg; fi \
  && apt-get clean \
  && rm -rf /var/lib/apt/lists/*

COPY --from=build /app /app
RUN mkdir -p /data && chown node:node /data

USER node

EXPOSE 3030

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD curl --fail --silent --show-error "http://127.0.0.1:${PORT:-3030}${BASE_PATH%/}/api/health/"

CMD ["node", "server.js"]
