FROM node:22-alpine
WORKDIR /app
COPY database/package*.json ./
RUN npm install
COPY database/prisma ./prisma
COPY database/seed.ts ./seed.ts
RUN npm run generate
CMD ["sh", "-c", "npx prisma migrate deploy --schema prisma/schema.prisma && npx tsx seed.ts"]
