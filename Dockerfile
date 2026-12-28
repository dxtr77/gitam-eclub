FROM node:24-bookworm-slim
WORKDIR /app
COPY . .
RUN mkdir /app/data && chown node:node /app/data
USER node
EXPOSE 3080
CMD ["node", "server.mjs"]
