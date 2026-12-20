import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { createAnonymousSupabase } from './lib/supabase.js';

export function attachSockets(httpServer: HttpServer) {
  const clientUrl = process.env.CLIENT_URL ?? 'http://localhost:5173';
  const io = new Server(httpServer, { cors: { origin: clientUrl, credentials: true } });

  io.use(async (socket, next) => {
    const token = typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : null;
    if (!token) return next(new Error('Authentication required'));
    try {
      const supabase = createAnonymousSupabase();
      const { data, error } = await supabase.auth.getUser(token);
      if (error || !data.user) return next(new Error('Invalid session'));
      socket.data.userId = data.user.id;
      socket.data.accessToken = token;
      next();
    } catch (error) {
      next(error instanceof Error ? error : new Error('Unable to authenticate socket'));
    }
  });

  io.on('connection', (socket) => {
    const userId = String(socket.data.userId);
    socket.join(`user:${userId}`);
    socket.on('room:join', (room: { type: 'workspace' | 'project'; id: string }) => {
      if (!room?.id || !['workspace', 'project'].includes(room.type)) return;
      socket.join(`${room.type}:${room.id}`);
    });
    socket.on('room:leave', (room: { type: 'workspace' | 'project'; id: string }) => {
      if (!room?.id || !['workspace', 'project'].includes(room.type)) return;
      socket.leave(`${room.type}:${room.id}`);
    });
  });

  return io;
}
