# Stage 1: Build React/Vite frontend
FROM node:20-alpine AS client-builder
WORKDIR /app/client

COPY client/package*.json ./
RUN npm ci

COPY client/ ./
RUN npm run build

# Stage 2: Production Node server + ffmpeg
FROM node:20-alpine AS runner
RUN apk add --no-cache ffmpeg

WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev

COPY server/src ./src
COPY --from=client-builder /app/client/dist /app/client/dist

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
ENV FFMPEG_PATH=ffmpeg

EXPOSE 3001
CMD ["node", "server/src/index.js"]
