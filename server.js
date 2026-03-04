const WebSocket = require('ws');

const server = new WebSocket.Server({ 
  port: process.env.PORT || 8080 
});

const rooms = new Map(); // roomName -> Set of WebSocket clients

server.on('connection', (ws) => {
  console.log('New client connected');

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      const { type, roomName, ...rest } = data;

      // Клиент сообщает, в какую комнату он входит
      if (type === 'join') {
        if (!rooms.has(roomName)) {
          rooms.set(roomName, new Set());
        }
        rooms.get(roomName).add(ws);
        ws.roomName = roomName;
        console.log(`Client joined room ${roomName}`);
        return;
      }

      // Пересылаем сигнальные сообщения (offer, answer, candidate) всем в той же комнате, кроме отправителя
      if (ws.roomName && rooms.has(ws.roomName)) {
        const clients = rooms.get(ws.roomName);
        clients.forEach(client => {
          if (client !== ws && client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify({ type, ...rest }));
          }
        });
      }
    } catch (e) {
      console.error('Error processing message:', e);
    }
  });

  ws.on('close', () => {
    console.log('Client disconnected');
    if (ws.roomName && rooms.has(ws.roomName)) {
      const room = rooms.get(ws.roomName);
      room.delete(ws);
      if (room.size === 0) {
        rooms.delete(ws.roomName);
        console.log(`Room ${ws.roomName} deleted`);
      }
    }
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
});

console.log(`Signaling server running on port ${process.env.PORT || 8080}`);