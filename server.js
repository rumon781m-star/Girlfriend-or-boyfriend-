const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static('public'));
let waiting = null;
function findPartner(socket) {
  if (waiting && waiting.id !== socket.id && waiting.connected) {
    const partner = waiting;
    waiting = null;
    socket.partner = partner;
    partner.partner = socket;
    socket.emit('matched');
    partner.emit('matched');
  } else {
    waiting = socket;
    socket.emit('waiting');
  }
}
io.on('connection', (socket) => {
  findPartner(socket);
  socket.on('message', (text) => {
    if (!socket.partner) return;
    text = String(text).slice(0, 500)
      .replace(/(\+?880|0)1[3-9]\d{8}/g, '[hidden]')
      .replace(/https?:\/\/\S+/g, '[hidden]');
    socket.partner.emit('message', text);
  });
  socket.on('typing', () => socket.partner?.emit('typing'));
  socket.on('next', () => {
    if (socket.partner) {
      socket.partner.emit('partner-left');
      socket.partner.partner = null;
    }
    socket.partner = null;
    if (waiting === socket) waiting = null;
    findPartner(socket);
  });
  socket.on('disconnect', () => {
    if (waiting === socket) waiting = null;
    if (socket.partner) socket.partner.emit('partner-left');
  });
});
server.listen(process.env.PORT || 3000);
