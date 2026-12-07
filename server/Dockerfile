FROM node:24-alpine
WORKDIR /app

COPY package.json ./
COPY db.js index.js ./

RUN mkdir -p /data
ENV PORT=3001
ENV DB_PATH=/data/tracker.db

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:3001/api/health || exit 1

CMD ["node", "index.js"]
