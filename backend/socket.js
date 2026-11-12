import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import User from './models/User.js';

let io;

export function initSocket(server) {
  if (io) return io;

  io = new Server(server, {
    cors: {
      origin: true,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    const authHeader = socket.handshake.headers.authorization;
    const token = socket.handshake.auth?.token || (typeof authHeader === 'string' ? authHeader.replace(/^Bearer\s+/i, '') : null);

    if (!token) {
      return next(new Error('Authentication required for socket connection.'));
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id);
      if (!user) {
        return next(new Error('User not found for socket connection.'));
      }
      socket.userId = user._id.toString();
      socket.userRole = user.role;
      next();
    } catch (error) {
      return next(new Error('Invalid or expired socket token.'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);

    socket.on('disconnect', () => {
      socket.leave(`user:${socket.userId}`);
    });
  });

  return io;
}

export function emitToUser(userId, eventName, payload) {
  if (!io || !userId) return;
  io.to(`user:${userId}`).emit(eventName, payload || {});
}

export function getSocketServer() {
  return io;
}
