const express = require('express');
const http = require('http');
const socketIo = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

const PORT = process.env.PORT || 3000;

let players = {};
let itPlayerId = null;

io.on('connection', (socket) => {
  console.log(`Player connected: ${socket.id}`);

  // Add new player with random position and color
  players[socket.id] = {
    x: Math.floor(Math.random() * 580) + 10,
    y: Math.floor(Math.random() * 580) + 10,
    color: getRandomColor(),
  };

  // Assign "It" if no one is It
  if (!itPlayerId) {
    itPlayerId = socket.id;
  }

  // Send current state to the new player
  socket.emit('currentState', { players, itPlayerId });

  // Notify others about the new player
  socket.broadcast.emit('newPlayer', { id: socket.id, player: players[socket.id] });

  // Listen for movement
  socket.on('playerMovement', (data) => {
    if (players[socket.id]) {
      players[socket.id].x = data.x;
      players[socket.id].y = data.y;

      // Check if this player is It and tagged someone
      if (socket.id === itPlayerId) {
        for (const [id, p] of Object.entries(players)) {
          if (id !== socket.id && isColliding(players[socket.id], p)) {
            itPlayerId = id;
            io.emit('itChanged', itPlayerId);
            break;
          }
        }
      }

      // Broadcast movement update
      io.emit('playerMoved', { id: socket.id, x: data.x, y: data.y });
    }
  });

  socket.on('disconnect', () => {
    console.log(`Player disconnected: ${socket.id}`);
    delete players[socket.id];
    io.emit('playerDisconnected', socket.id);

    if (itPlayerId === socket.id) {
      // If the "It" player disconnected, assign a new one randomly
      const ids = Object.keys(players);
      itPlayerId = ids.length > 0 ? ids[0] : null;
      io.emit('itChanged', itPlayerId);
    }
  });
});

function isColliding(p1, p2) {
  const distance = Math.hypot(p1.x - p2.x, p1.y - p2.y);
  return distance < 30; // collision radius threshold
}

function getRandomColor() {
  return '#' + Math.floor(Math.random() * 16777215).toString(16);
}

app.use(express.static('public'));

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
