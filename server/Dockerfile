# syntax=docker/dockerfile:1

FROM node:22-alpine AS build
WORKDIR /app

# Copy package manifests first for dependency caching
COPY server/package*.json ./server/
RUN cd server && npm ci

# Copy server source and frontend pure code needed by the bundle
COPY server/ ./server/
COPY src/ ./src/

WORKDIR /app/server
RUN npm run build

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
ENV TZ=Europe/Rome

WORKDIR /app/server

COPY --from=build /app/server/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/server/dist ./dist

USER node

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8787/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/index.js"]
