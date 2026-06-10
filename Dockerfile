# Build stage: compile server (tsc) and web (vite) from source.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci
COPY . .
RUN npm run build

# Runtime stage: only the compiled output and production deps.
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/server/dist server/dist
COPY --from=build /app/web/dist web/dist
COPY server/package.json server/
RUN cd server && npm install --omit=dev --no-package-lock
EXPOSE 4000
CMD ["node", "server/dist/index.js"]
