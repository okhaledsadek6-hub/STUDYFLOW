FROM node:20-alpine
WORKDIR /app
COPY STUDYFLOW/backend/package*.json ./backend/
RUN cd backend && npm install --omit=dev
COPY STUDYFLOW/backend ./backend
COPY STUDYFLOW/frontend ./frontend
ENV PORT=3000
EXPOSE 3000
WORKDIR /app/backend
CMD ["node", "server.js"]
