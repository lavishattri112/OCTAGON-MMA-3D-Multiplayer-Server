
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "https://lavishattri112.github.io",
    methods: ["GET", "POST"]
  },
  transports: ["websocket", "polling"]
});

const rooms = new Map();

app.get("/", (req, res) => {
  res.send("OCTAGON MMA 3D Multiplayer Server is ONLINE!");
});

function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

io.on("connection", (socket) => {
  console.log("Player connected:", socket.id);

  socket.on("create-room", () => {
    if (socket.data.room) return;

    let code;
    do {
      code = makeCode();
    } while (rooms.has(code));

    const room = {
      players: [socket.id],
      status: "waiting"
    };

    rooms.set(code, room);
    socket.join(code);
    socket.data.room = code;

    socket.emit("room-created", {
      code,
      player: 1
    });
  });

  socket.on("join-room", (rawCode) => {
    if (socket.data.room) return;

    const code = String(rawCode || "")
      .trim()
      .toUpperCase();

    const room = rooms.get(code);

    if (!room) {
      socket.emit("room-error", "Room not found.");
      return;
    }

    if (room.players.length >= 2) {
      socket.emit("room-error", "Room is full.");
      return;
    }

    room.players.push(socket.id);
    room.status = "playing";
    socket.join(code);
    socket.data.room = code;

    socket.emit("room-joined", {
      code,
      player: 2
    });

    io.to(code).emit("match-start", {
      players: room.players.length
    });
  });

  socket.on("fighter-action", (action) => {
    const code = socket.data.room;
    if (!code || !rooms.has(code)) return;

    if (!action || typeof action !== "object") return;

    const allowed = [
      "move",
      "punch",
      "kick",
      "block",
      "dodge",
      "stop"
    ];

    if (!allowed.includes(action.type)) return;

    const data = {
      player: socket.id,
      type: action.type,
      direction: ["left", "right", "forward", "back"]
        .includes(action.direction) ? action.direction : null
    };

    socket.to(code).emit("opponent-action", data);
  });

  socket.on("disconnect", () => {
    const code = socket.data.room;
    if (!code) return;

    const room = rooms.get(code);
    if (!room) return;

    room.players = room.players.filter(
      id => id !== socket.id
    );

    socket.to(code).emit("opponent-left");

    if (room.players.length === 0) {
      rooms.delete(code);
    } else {
      room.status = "waiting";
    }

    console.log("Player disconnected:", socket.id);
  });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
  console.log("OCTAGON server running on port", PORT);
});
