import { io } from 'socket.io-client';
import { getStoredAuth, clearStoredAuth } from './api.js';

let socket = null;
let socketToken = null;

export function connectSocket() {
  const { token } = getStoredAuth();
  if (!token) {
    disconnectSocket();
    return null;
  }

  if (socket && socketToken !== token) {
    socket.disconnect();
    socket = null;
    socketToken = null;
  }

  if (socket) {
    if (!socket.connected) {
      socket.connect();
    }
    return socket;
  }

  socketToken = token;
  socket = io({
    path: '/socket.io',
    autoConnect: true,
    transports: ['websocket', 'polling'],
    auth: (cb) => {
      cb({ token: getStoredAuth().token });
    },
  });

  socket.on('connect_error', (err) => {
    const msg = String(err?.message || '').toLowerCase();
    if (
      msg.includes('invalid') ||
      msg.includes('expired') ||
      msg.includes('suspended') ||
      msg.includes('unauthorized')
    ) {
      clearStoredAuth();
      window.dispatchEvent(new Event('hire-helper:auth-expired'));
      disconnectSocket();
    }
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
