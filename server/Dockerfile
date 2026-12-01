# API Express du portfolio. Construite depuis la racine du dépôt :
#   docker build -f server/Dockerfile .
FROM node:20-alpine

ENV NODE_ENV=production \
    PORT=3001 \
    UPLOADS_DIR=/data/uploads \
    SEED_FILE=/app/seed/portfolio.json

WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY server/src ./src
COPY server/scripts ./scripts
# Contenu importé dans la base au tout premier démarrage seulement
COPY src/data/portfolio.json /app/seed/portfolio.json

RUN mkdir -p /data/uploads && chown -R node:node /data
USER node
VOLUME ["/data"]

EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s \
  CMD wget -qO- http://localhost:3001/api/health >/dev/null || exit 1

CMD ["node", "src/index.js"]
