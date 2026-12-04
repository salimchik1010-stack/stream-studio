// Stream Studio server — brauzerdan kelgan video/audio oqimini ffmpeg orqali
// YouTube Live RTMP serveriga uzatadi.
//
// Ishga tushirish:  node server.js
// Talab qilinadi:   Node.js 18+, ffmpeg (PATH ichida)

const http = require('http');
const express = require('express');
const { WebSocketServer } = require('ws');
const { spawn } = require('child_process');
const path = require('path');

const PORT = process.env.PORT || 3000;
const YT_RTMP_BASE = 'rtmp://a.rtmp.youtube.com/live2';

const app = express();
app.use(express.static(path.join(__dirname, 'public')));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ingest' });

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, 'http://localhost');
  const key = url.searchParams.get('key');

  if (!key) {
    console.log('[server] Stream key yo‘q, ulanish rad etildi.');
    ws.close();
    return;
  }

  const rtmpUrl = `${YT_RTMP_BASE}/${key}`;
  console.log('[server] Yangi stream boshlanmoqda ->', YT_RTMP_BASE + '/****');

  const ffmpeg = spawn('ffmpeg', [
    '-i', 'pipe:0',
    '-c:v', 'libx264',
    '-preset', 'veryfast',
    '-tune', 'zerolatency',
    '-b:v', '4500k',
    '-maxrate', '4500k',
    '-bufsize', '9000k',
    '-pix_fmt', 'yuv420p',
    '-g', '60',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-ar', '44100',
    '-f', 'flv',
    rtmpUrl
  ]);

  ffmpeg.stderr.on('data', (d) => process.stdout.write('[ffmpeg] ' + d));
  ffmpeg.on('close', (code) => console.log('[server] ffmpeg tugadi, kod:', code));
  ffmpeg.on('error', (err) => console.error('[server] ffmpeg ishga tushmadi:', err.message));

  ws.on('message', (data) => {
    if (ffmpeg.stdin.writable) ffmpeg.stdin.write(data);
  });

  ws.on('close', () => {
    console.log('[server] Brauzer ulanishi yopildi, ffmpeg to‘xtatilyapti.');
    try { ffmpeg.stdin.end(); } catch (e) {}
  });
});

server.listen(PORT, () => {
  console.log(`[server] Stream Studio http://localhost:${PORT} manzilida ishga tushdi.`);
});
