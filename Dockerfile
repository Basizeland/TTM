# Build frontend
FROM node:22-alpine AS frontend-build

WORKDIR /app

# Copy frontend package files
COPY package*.json ./

# Install frontend dependencies
RUN npm ci

# Copy frontend source code
COPY . .

# Build the frontend
RUN npm run build

# Production stage
FROM node:22-alpine

# Install nginx
RUN apk add --no-cache nginx

WORKDIR /app

# Copy server files
COPY server/package*.json ./server/
RUN apk add --no-cache --virtual .server-build-deps python3 make g++ && \
    cd server && npm ci --omit=dev && \
    apk del .server-build-deps

COPY server/ ./server/

# Copy nginx config
COPY nginx.conf /etc/nginx/http.d/default.conf

# Copy built frontend
COPY --from=frontend-build /app/dist /usr/share/nginx/html

# Create data directory
RUN mkdir -p /app/data

# Create startup script
RUN echo '#!/bin/sh' > /app/start.sh && \
    echo 'nginx' >> /app/start.sh && \
    echo 'cd /app/server && node index.js' >> /app/start.sh && \
    chmod +x /app/start.sh

# Expose port 80
EXPOSE 80

# Set runtime environment
ENV DATA_DIR=/app/data
ENV NODE_ENV=production

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1/api/health >/dev/null || exit 1

# Start both nginx and node server
CMD ["/app/start.sh"]
