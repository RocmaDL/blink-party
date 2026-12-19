# syntax=docker/dockerfile:1
# Image du serveur de jeu (Colyseus, lancé avec tsx sans surveillance). Contexte : la racine du dépôt.
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/server/package.json apps/server/
COPY packages/shared/package.json packages/shared/
COPY packages/plateau3d/package.json packages/plateau3d/
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/server apps/server
COPY contenu contenu
RUN cd apps/server && npx prisma generate
RUN chown -R node:node /repo/apps/server

ENV NODE_ENV=production
USER node
WORKDIR /repo/apps/server
EXPOSE 2567
# preparer-base.sh applique les migrations Prisma (avec réessais), puis tsx lance le serveur.
CMD ["bash", "-c", "bash scripts/preparer-base.sh && exec npx tsx src/index.ts"]
