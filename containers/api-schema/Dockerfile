FROM node:26

WORKDIR /app

# node_modules
COPY volumes/api-schema/package.json .
COPY volumes/api-schema/package-lock.json .
RUN npm ci

CMD ["npm", "run", "build"]
