# Utiliser l'image officielle Node.js
FROM node:18-alpine

# Définir le répertoire de travail
WORKDIR /app

# Copier les fichiers package.json et package-lock.json
COPY package*.json ./

# Installer les dépendances
# sqlite3 est un module natif : sur arm64 (musl) il n'a pas de binaire pré-compilé et doit être
# compilé depuis les sources. On ajoute les outils de build le temps du `npm ci`, on garde libstdc++
# (nécessaire au runtime du .node compilé), puis on retire les outils pour garder l'image légère.
RUN apk add --no-cache libstdc++ \
 && apk add --no-cache --virtual .build-deps python3 make g++ \
 && npm ci --only=production \
 && apk del .build-deps

# Copier le code source
COPY . .

# Créer les répertoires nécessaires
RUN mkdir -p export archives

# Exposer le port 8800
EXPOSE 8800

# Créer un utilisateur non-root pour la sécurité
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nodejs -u 1001

# Changer la propriété des fichiers
RUN chown -R nodejs:nodejs /app
USER nodejs

# Commande de démarrage
CMD ["node", "server.js"]

