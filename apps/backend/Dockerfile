FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
# __dirname-relative paths in app.ts/uploads.routes.ts/aiClient.ts resolve to dist/uploads
# once compiled (they resolve to <root>/uploads under tsx in dev, where __dirname is src/) -
# mount a volume here in production so uploads survive container restarts.
RUN mkdir -p dist/uploads
EXPOSE 4000
CMD ["node", "dist/src/app.js"]
