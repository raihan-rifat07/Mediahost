FROM node:22-slim

ENV NODE_ENV=production

WORKDIR /app

# Install dependencies
COPY package.json package-lock.json ./

RUN npm ci --include=dev --no-audit --no-fund

# Copy project files
COPY server.js ./
COPY scripts ./scripts
COPY src ./src
COPY api ./api
COPY public ./public

# Build frontend
RUN npm run build

# Remove development dependencies
RUN npm prune --omit=dev --no-audit --no-fund \
    && npm cache clean --force

# Run as non-root user
USER node

EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
