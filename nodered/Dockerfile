FROM nodered/node-red:3.1.15

USER root
WORKDIR /opt/pdf-firma

COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src

RUN chown -R node-red:node-red /opt/pdf-firma
WORKDIR /usr/src/node-red
USER node-red
