const jwt = require('jsonwebtoken');
const env = require('../config/env');

let io = null;

function init(httpServer) {
  if (!httpServer) return null;
  const { Server } = require('socket.io');
  io = new Server(httpServer, { cors: { origin: env.corsOrigins, credentials: true } });
  io.use((socket, next) => {
    try {
      const payload = jwt.verify(socket.handshake.auth && socket.handshake.auth.token, env.jwtSecret);
      socket.userId = payload.sub;
      next();
    } catch { next(new Error('unauthorized')); }
  });
  io.on('connection', socket => socket.join(`user:${socket.userId}`));
  return io;
}

const emitToUser = (userId, event, payload) => {
  if (io && userId) io.to(`user:${userId}`).emit(event, payload);
};

module.exports = { init, emitToUser };