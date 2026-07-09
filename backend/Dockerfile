# ---- Builder ----
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY prisma ./prisma
RUN npx prisma generate

COPY . .
RUN npm run build

# ---- Runtime ----
FROM node:20-alpine AS runtime

WORKDIR /app
ENV NODE_ENV=production

# Prisma requires OpenSSL at runtime on Alpine.
RUN apk add --no-cache openssl

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY prisma ./prisma
RUN npx prisma generate

COPY --from=builder /app/dist ./dist
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x docker-entrypoint.sh

EXPOSE 3000

# Runs `prisma migrate deploy` before starting the API (portable across
# Railway, ECS/Fargate, Kubernetes, etc.).
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "dist/main.js"]
