FROM node:24-bookworm-slim AS build

WORKDIR /app
RUN chown node:node /app
USER node

COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY --chown=node:node scripts ./scripts
COPY --chown=node:node public ./public
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim

ENV NODE_ENV=production \
    PORT=3000 \
    MIC_DATA_DIR=/app/data
WORKDIR /app
RUN install -d -o node -g node -m 0700 /app/data

COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/public ./public
COPY --chown=node:node package.json application.js server.js seed.js directory-csv.js studio-agent.js ./

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=4s --start-period=15s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(res=>{if(!res.ok)process.exit(1)}).catch(()=>process.exit(1))"]

CMD ["node", "--no-warnings=ExperimentalWarning", "server.js"]
