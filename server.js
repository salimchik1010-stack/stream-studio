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

const crypto = require('crypto');

// --- Google / YouTube OAuth sozlamalari (env orqali) ---
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
const PUBLIC_URL = (process.env.PUBLIC_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const REDIRECT_URI = `${PUBLIC_URL}/auth/callback`;
const SCOPES = [
  'https://www.googleapis.com/auth/youtube',
  'https://www.googleapis.com/auth/youtube.force-ssl'
].join(' ');
const oauthConfigured = () => !!(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);

// Oddiy xotiradagi sessiyalar (server qayta ishga tushsa, qayta kirish kerak).
const sessions = new Map(); // sid -> { tokens, expiresAt, channel, oauthState }

function getSid(req, res, create) {
  const m = /(?:^|;\s*)sid=([a-f0-9]+)/.exec(req.headers.cookie || '');
  let sid = m && m[1];
  if (!sid || !sessions.has(sid)) {
    if (!create) return null;
    sid = crypto.randomBytes(24).toString('hex');
    sessions.set(sid, {});
    res.setHeader('Set-Cookie', `sid=${sid}; HttpOnly; SameSite=Lax; Path=/`);
  }
  return sid;
}

async function tokenRequest(params) {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET, ...params })
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description || j.error || 'token xatosi');
  return j;
}

async function accessToken(sess) {
  if (!sess.tokens) throw new Error('Google hisob ulanmagan');
  if (Date.now() > sess.expiresAt - 60000) {
    if (!sess.tokens.refresh_token) throw new Error('Sessiya tugadi, qayta kiring');
    const j = await tokenRequest({ grant_type: 'refresh_token', refresh_token: sess.tokens.refresh_token });
    sess.tokens = { ...sess.tokens, ...j };
    sess.expiresAt = Date.now() + j.expires_in * 1000;
  }
  return sess.tokens.access_token;
}

async function yt(sess, method, endpoint, query, body) {
  const token = await accessToken(sess);
  const url = `https://www.googleapis.com/youtube/v3/${endpoint}?` + new URLSearchParams(query);
  const r = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = (j.error && j.error.message) || `YouTube API xatosi ${r.status}`;
    const reason = j.error && j.error.errors && j.error.errors[0] && j.error.errors[0].reason;
    const e = new Error(reason === 'liveStreamingNotEnabled'
      ? 'Kanalingizda Live yoqilmagan: YouTube Studio → Go Live orqali yoqing (24 soatgacha kutish mumkin).'
      : msg);
    throw e;
  }
  return j;
}

const app = express();
app.use(express.json());

app.get('/auth/google', (req, res) => {
  if (!oauthConfigured()) return res.status(500).send('GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET sozlanmagan. README ga qarang.');
  const sid = getSid(req, res, true);
  const state = crypto.randomBytes(16).toString('hex');
  sessions.get(sid).oauthState = state;
  res.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID, redirect_uri: REDIRECT_URI, response_type: 'code',
    scope: SCOPES, access_type: 'offline', prompt: 'consent', state
  }));
});

app.get('/auth/callback', async (req, res) => {
  try {
    const sid = getSid(req, res, false);
    const sess = sid && sessions.get(sid);
    if (!sess || !req.query.state || req.query.state !== sess.oauthState) throw new Error('Noto‘g‘ri state');
    if (req.query.error) throw new Error(String(req.query.error));
    const j = await tokenRequest({ grant_type: 'authorization_code', code: String(req.query.code), redirect_uri: REDIRECT_URI });
    sess.tokens = j;
    sess.expiresAt = Date.now() + j.expires_in * 1000;
    sess.oauthState = null;
    const ch = await yt(sess, 'GET', 'channels', { part: 'snippet', mine: 'true' });
    sess.channel = ch.items && ch.items[0] ? ch.items[0].snippet.title : null;
    res.redirect('/');
  } catch (e) {
    console.error('[oauth]', e.message);
    res.status(400).send('Kirishda xatolik: ' + e.message + ' — <a href="/">orqaga</a>');
  }
});

app.get('/api/yt/status', (req, res) => {
  const sid = getSid(req, res, false);
  const sess = sid && sessions.get(sid);
  res.json({ configured: oauthConfigured(), loggedIn: !!(sess && sess.tokens), channel: sess && sess.channel || null });
});

app.post('/api/yt/logout', (req, res) => {
  const sid = getSid(req, res, false);
  if (sid) sessions.delete(sid);
  res.json({ ok: true });
});

// Yangi efir (broadcast + stream) yaratadi va stream key qaytaradi.
app.post('/api/yt/prepare', async (req, res) => {
  try {
    const sid = getSid(req, res, false);
    const sess = sid && sessions.get(sid);
    if (!sess || !sess.tokens) return res.status(401).json({ error: 'Avval Google bilan kiring' });
    const title = String((req.body && req.body.title) || 'Stream Studio efiri').slice(0, 100);
    const privacy = ['public', 'unlisted', 'private'].includes(req.body && req.body.privacy) ? req.body.privacy : 'unlisted';

    const stream = await yt(sess, 'POST', 'liveStreams', { part: 'snippet,cdn,contentDetails' }, {
      snippet: { title: title + ' (stream)' },
      cdn: { frameRate: 'variable', ingestionType: 'rtmp', resolution: 'variable' },
      contentDetails: { isReusable: false }
    });
    const broadcast = await yt(sess, 'POST', 'liveBroadcasts', { part: 'snippet,status,contentDetails' }, {
      snippet: { title, scheduledStartTime: new Date().toISOString() },
      status: { privacyStatus: privacy, selfDeclaredMadeForKids: false },
      contentDetails: { enableAutoStart: true, enableAutoStop: true, enableDvr: true }
    });
    await yt(sess, 'POST', 'liveBroadcasts/bind', { id: broadcast.id, part: 'id,contentDetails', streamId: stream.id });

    sess.lastBroadcast = broadcast.id;
    res.json({ key: stream.cdn.ingestionInfo.streamName, broadcastId: broadcast.id,
               watchUrl: `https://www.youtube.com/watch?v=${broadcast.id}` });
  } catch (e) {
    console.error('[prepare]', e.message);
    res.status(500).json({ error: e.message });
  }
});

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
