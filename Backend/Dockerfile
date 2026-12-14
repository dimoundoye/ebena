FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

# Dossier des vidéos envoyées depuis le back-office (monté sur un volume par docker-compose)
RUN mkdir -p /app/uploads/videos && chown -R node:node /app/uploads

USER node
EXPOSE 4000
CMD ["node", "server.js"]
