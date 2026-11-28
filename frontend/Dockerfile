FROM node:20.6.1-slim AS builder

WORKDIR /app

COPY package.json  package-lock.json ./

RUN npm ci --omit=dev

COPY  . .

RUN npm run build


FROM nginx:1.25.2-alpine AS production

RUN rm -rf /usr/share/nginx/html/*

COPY --chown=nginx:nginx --from=builder /app/dist /usr/share/nginx/html

CMD ["nginx", "-g", "daemon off;"]


