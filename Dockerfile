# syntax=docker/dockerfile:1

FROM node:24-bookworm-slim AS frontend
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM rust:1-bookworm AS gateway-build
WORKDIR /build
COPY rust/Cargo.toml rust/Cargo.lock ./
COPY rust/src ./src
RUN cargo build --release --locked

FROM debian:bookworm-slim AS gateway
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*
COPY --from=frontend /app/dist ./dist
COPY --from=gateway-build /build/target/release/skills-toolkit-gateway /usr/local/bin/skills-toolkit-gateway
ENV HOST=0.0.0.0 PORT=4310 DIST_DIR=/app/dist LOCAL_FEATURES=false
USER 65534:65534
EXPOSE 4310
ENTRYPOINT ["skills-toolkit-gateway"]

FROM node:24-bookworm-slim AS worker
WORKDIR /app
ENV NODE_ENV=production WORKER_HOST=0.0.0.0 WORKER_PORT=4311
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY server ./server
COPY shared ./shared
USER node
EXPOSE 4311
CMD ["node", "server/worker.ts"]
