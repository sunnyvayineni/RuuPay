FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN IN_DOCKER=yes npm run build

FROM node:22-slim
WORKDIR /app
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=9000
EXPOSE 9000
CMD ["node", "server.js"]
