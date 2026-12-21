FROM node:24-bookworm-slim

ENV NODE_ENV=production

WORKDIR /app

COPY backend/package*.json ./

RUN npm ci --omit=dev \
    && npm cache clean --force

COPY --chown=node:node backend/src ./src

RUN mkdir -p /app/uploads \
    && chown -R node:node /app

USER node

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:5000/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["npm", "start"]
