FROM node:26

WORKDIR /app

# node_modules
COPY volumes/frontend/package.json .
COPY volumes/frontend/package-lock.json .
RUN npm ci

CMD ["npm", "run", "dev"]
EXPOSE 3000
