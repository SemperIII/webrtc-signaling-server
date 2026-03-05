// server.ts
const port = Number(Deno.env.get("PORT")) || 8080;

const rooms = new Map<string, Set<WebSocket>>();

Deno.serve({ port }, (req) => {
  // Проверяем, что запрос на обновление до WebSocket
  if (req.headers.get("upgrade") !== "websocket") {
    return new Response("Expected WebSocket", { status: 400 });
  }

  const { socket, response } = Deno.upgradeWebSocket(req);

  socket.onopen = () => {
    console.log("Client connected");
  };

  socket.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      const { type, roomName, ...rest } = data;

      // Присоединение к комнате
      if (type === "join") {
        if (!rooms.has(roomName)) {
          rooms.set(roomName, new Set());
        }
        rooms.get(roomName)!.add(socket);
        // Сохраняем имя комнаты на сокете для последующего использования
        (socket as any).roomName = roomName;
        console.log(`Client joined room ${roomName}`);
        return;
      }

      // Пересылка сообщений всем в комнате, кроме отправителя
      const room = (socket as any).roomName;
      if (room && rooms.has(room)) {
        const clients = rooms.get(room)!;
        clients.forEach(client => {
          if (client !== socket && client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify({ type, ...rest }));
          }
        });
      }
    } catch (e) {
      console.error("Error processing message:", e);
    }
  };

  socket.onclose = () => {
    console.log("Client disconnected");
    const room = (socket as any).roomName;
    if (room && rooms.has(room)) {
      const clients = rooms.get(room)!;
      clients.delete(socket);
      if (clients.size === 0) {
        rooms.delete(room);
        console.log(`Room ${room} deleted`);
      }
    }
  };

  socket.onerror = (error) => {
    console.error("WebSocket error:", error);
  };

  return response;
});

console.log(`Signaling server running on port ${port}`);