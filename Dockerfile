
FROM node:22-slim

ENV NODE_ENV=production

WORKDIR /app

# Copy package files
COPY package.json ./

# Install all dependencies required for building
RUN npm install --no-audit --no-fund

# Copy application source
COPY server.js ./
COPY scripts ./scripts
COPY src ./src
COPY api ./api
COPY public ./public

# Build production CSS and JavaScript bundles
RUN npm run build

# Remove development dependencies after build
RUN npm prune --omit=dev --no-audit --no-fund \
    && npm cache clean --force

# Run as non-root user
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
