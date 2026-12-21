# syntax=docker/dockerfile:1
# Image de développement : Node + OpenSSL (requis par le moteur Prisma). Le dépôt est monté en volume par docker-compose.yml.
FROM node:22.23-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
