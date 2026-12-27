const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }
});

const PORT = process.env.PORT || 3000;

// 提供靜態檔案（HTML / CSS / JS / 遊戲子頁面）
app.use(express.static(path.join(__dirname)));

// 全站聊天室紀錄（最多保留最近 50 則）
const chatHistory = [];
const MAX_CHAT_HISTORY = 50;

// 通用對戰房間管理：rooms[roomId] = { id, game, players: [{ id, name }], createdAt }
const rooms = {};

io.on("connection", (socket) => {
  // 1. 回傳目前線上人數
  io.emit("online_count", io.engine.clientsCount);

  // 2. 傳送歷史聊天紀錄給剛連線的玩家
  socket.emit("chat_history", chatHistory);

  // 3. 處理全站即時聊天訊息
  socket.on("chat_message", (data) => {
    const msg = {
      id: Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      name: String(data?.name || "訪客").slice(0, 16),
      text: String(data?.text || "").trim().slice(0, 200),
      time: new Date().toLocaleTimeString("zh-TW", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      })
    };
    if (!msg.text) return;

    chatHistory.push(msg);
    if (chatHistory.length > MAX_CHAT_HISTORY) {
      chatHistory.shift();
    }
    io.emit("chat_message", msg);
  });

  // 4. 通用房間：建立房間
  socket.on("create_room", ({ game, name }) => {
    const roomId = Math.random().toString(36).substring(2, 6).toUpperCase();
    rooms[roomId] = {
      id: roomId,
      game: game || "一般遊戲",
      players: [{ id: socket.id, name: name || "房主" }],
      createdAt: Date.now()
    };
    socket.join(roomId);
    socket.emit("room_joined", rooms[roomId]);
  });

  // 5. 通用房間：加入房間
  socket.on("join_room", ({ roomId, name }) => {
    const code = String(roomId || "").trim().toUpperCase();
    const room = rooms[code];
    if (!room) {
      socket.emit("room_error", "找不到這個房間號碼，請確認是否輸入正確。");
      return;
    }
    socket.join(code);
    room.players.push({ id: socket.id, name: name || "玩家" });
    io.to(code).emit("room_updated", room);
    socket.emit("room_joined", room);
  });

  // 6. 通用房間：遊戲動作同步（未來台灣 16 張、棋類、撲克可直接用）
  socket.on("game_action", ({ roomId, action, payload }) => {
    if (!roomId) return;
    socket.to(roomId).emit("game_action", {
      from: socket.id,
      action,
      payload
    });
  });

  // 7. 斷線處理：更新線上人數並清理空房間
  socket.on("disconnect", () => {
    io.emit("online_count", io.engine.clientsCount);
    for (const [roomId, room] of Object.entries(rooms)) {
      const idx = room.players.findIndex((p) => p.id === socket.id);
      if (idx !== -1) {
        room.players.splice(idx, 1);
        if (room.players.length === 0) {
          delete rooms[roomId];
        } else {
          io.to(roomId).emit("room_updated", room);
        }
      }
    }
  });
});

server.listen(PORT, () => {
  console.log(`GameHub server with Socket.IO running on port ${PORT}`);
});
