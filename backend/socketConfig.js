const User = require('./models/User');
let io;

function normalizeRecipient(value) {
  if (!value) {
    return null;
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number') {
    return value.toString();
  }
  if (typeof value === 'object' && typeof value.toString === 'function') {
    return value.toString();
  }
  return null;
}

function initializeSocket(server) {
  const socketIo = require('socket.io');
  io = socketIo(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST']
    }
  });

  io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    const joinRoom = (room) => {
      const target = normalizeRecipient(room);
      if (target) {
        socket.join(target);
      }
    };

    socket.on('join', joinRoom);

    socket.on('authenticate', async (userId) => {
      const userRoom = normalizeRecipient(userId);
      if (!userRoom) {
        return;
      }
      socket.join(userRoom);
      try {
        const user = await User.findById(userRoom).select('role');
        if (user && user.role) {
          socket.join(`role:${user.role}`);
        }
      } catch (error) {
        console.error('Socket authentication error:', error);
      }
    });

    socket.on('disconnect', () => {
      console.log('User disconnected:', socket.id);
    });
  });

  return io;
}

function emitNotification(userId, notification) {
  if (!io || !notification) {
    return;
  }
  const recipients = Array.isArray(userId) ? userId : [userId];
  recipients.forEach((recipient) => {
    const target = normalizeRecipient(recipient);
    if (target) {
      io.to(target).emit('notification', notification);
    }
  });
}

function emitPetUpdate(event, payload, recipients) {
  if (!io || !event) {
    return;
  }
  const message = {
    event,
    payload: payload || {}
  };
  const rooms = new Set(['role:admin', 'role:staff']);
  if (Array.isArray(recipients)) {
    recipients.forEach((recipient) => {
      const target = normalizeRecipient(recipient);
      if (target) {
        rooms.add(target);
      }
    });
  } else {
    const target = normalizeRecipient(recipients);
    if (target) {
      rooms.add(target);
    }
  }
  rooms.forEach((room) => {
    io.to(room).emit('pet:update', message);
  });
}

function emitToUsers(userIds, event, payload) {
  if (!io || !Array.isArray(userIds)) {
    return;
  }
  userIds.forEach((userId) => {
    const target = normalizeRecipient(userId);
    if (target) {
      io.to(target).emit(event, payload);
    }
  });
}

module.exports = {
  initializeSocket,
  emitNotification,
  emitPetUpdate,
  emitToUsers
};
