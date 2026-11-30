# API du portfolio : contenu (JSON) + authentification admin + fichiers envoyés.
# Construite depuis la racine du dépôt :  docker build -f server/Dockerfile .
FROM node:20-alpine

ENV NODE_ENV=production \
    PORT=3001 \
    DATA_DIR=/data \
    SEED_FILE=/app/seed/portfolio.json

WORKDIR /app
COPY server/ ./server/
# Contenu initial, copié dans le volume au tout premier démarrage seulement
COPY src/data/portfolio.json ./seed/portfolio.json

RUN mkdir -p /data && chown node:node /data
USER node
VOLUME ["/data"]

EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://localhost:3001/api/health >/dev/null || exit 1

CMD ["node", "server/index.js"]
