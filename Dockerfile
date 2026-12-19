ARG MEWO_REGISTRY=docker.io/library
FROM ${MEWO_REGISTRY}/node:24-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8 AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package*.json ./
RUN npm ci --no-audit --no-fund && npm cache clean --force
COPY . .
RUN EDGE_API=1 NODE_OPTIONS=--max-old-space-size=640 npm run build && npm prune --omit=dev && rm -rf .next/cache node_modules/@next/swc-*

FROM ${MEWO_REGISTRY}/node:24-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=node:node /app/package.json /app/next.config.mjs ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/backend ./backend
COPY --from=build --chown=node:node /app/src/lib ./src/lib
USER node
CMD ["npm","start"]
