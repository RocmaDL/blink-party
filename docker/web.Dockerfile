# syntax=docker/dockerfile:1
# Image du site (Next.js compilé). Contexte de construction : la racine du dépôt.
FROM node:22.23-bookworm-slim AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/server/package.json apps/server/
COPY packages/shared/package.json packages/shared/
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

FROM deps AS build
COPY tsconfig.base.json ./
COPY packages packages
COPY apps/web apps/web
# Le site importe le code pur des mini-jeux du serveur (alias @serveur/*, voir apps/web/tsconfig.json).
COPY apps/server/src apps/server/src
COPY apps/server/tsconfig.json apps/server/
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build -w @blink/web

FROM node:22.23-bookworm-slim
WORKDIR /repo
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=node:node /repo /repo
USER node
EXPOSE 3000
CMD ["npm", "run", "start", "-w", "@blink/web"]
