import { io } from 'socket.io-client';
import { getStoredAuth } from './api.js';

let socket = null;

export function connectSocket() {
  const { token } = getStoredAuth();
  if (!token) {
    disconnectSocket();
    return null;
  }

  if (socket && socket.connected) {
    return socket;
  }

  socket = io({
    path: '/socket.io',
    autoConnect: true,
    transports: ['websocket', 'polling'],
    auth: { token },
  });

  socket.on('connect_error', () => {
    // quiet reconnect handling; the app refreshes on valid events from the backend
  });

  return socket;
}

export function disconnectSocket() {
  if (!socket) return;
  socket.removeAllListeners();
  socket.disconnect();
  socket = null;
}

export function getSocket() {
  return socket;
}
