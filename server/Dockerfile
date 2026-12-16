FROM node:24-bookworm-slim
WORKDIR /app
COPY --chown=node:node server.js studio.js payments.js secrets.js otp.js push.js people-feed.js shop-orders.js branding-icon.cjs ./
COPY --chown=node:node public ./public
COPY --chown=node:node seed ./seed
RUN mkdir /data && chown node:node /data
USER node
ENV HOST=0.0.0.0 PORT=4317 DATA_DIR=/data
VOLUME ["/data"]
EXPOSE 4317
CMD ["node","server.js"]
