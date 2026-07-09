# ---- Builder ----
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Vite inlines VITE_* variables at build time, so they must be present here.
ARG VITE_API_URL
ARG VITE_INSTAGRAM_CLIENT_ID
ARG VITE_INSTAGRAM_REDIRECT_URI
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_INSTAGRAM_CLIENT_ID=$VITE_INSTAGRAM_CLIENT_ID
ENV VITE_INSTAGRAM_REDIRECT_URI=$VITE_INSTAGRAM_REDIRECT_URI

RUN npm run build

# ---- Runtime ----
FROM nginx:alpine AS runtime

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
