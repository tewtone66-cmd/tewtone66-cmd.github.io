const express = require('express');
const http = require('http');
const path = require('path');
const { ExpressPeerServer } = require('peer');

const app = express();
const siteRoot = __dirname;

// Provide TURN ICE servers from Render environment variables; never store credentials in GitHub.
app.get('/ice-config', (req, res) => {
  const username = process.env.METERED_TURN_USERNAME;
  const credential = process.env.METERED_TURN_CREDENTIAL;

  if (!username || !credential) {
    return res.status(503).json({ error: 'TURN is not configured on the server.' });
  }

  res.set('Cache-Control', 'no-store');
  res.json({ iceServers: [
    { urls: 'stun:stun.relay.metered.ca:80' },
    { urls: 'turn:standard.relay.metered.ca:80', username, credential },
    { urls: 'turn:standard.relay.metered.ca:80?transport=tcp', username, credential },
    { urls: 'turn:standard.relay.metered.ca:443', username, credential },
    { urls: 'turns:standard.relay.metered.ca:443?transport=tcp', username, credential }
  ] });
});

// Serve the Render-specific site files from this service root directory.
app.disable('x-powered-by');
app.use(express.static(siteRoot, { index: 'index.html' }));

// Keep the existing PeerJS endpoint on this same host and port.
const server = http.createServer(app);
const peerServer = ExpressPeerServer(server, {
  path: '/',
  proxied: true,
  allow_discovery: false,
  alive_timeout: 120000,
  expire_timeout: 15000,
  debug: true
});
peerServer.on('connection', client => console.log('[PeerServer] connected:', client.getId()));
peerServer.on('disconnect', client => console.log('[PeerServer] disconnected:', client.getId()));
app.use('/', peerServer);

const port = process.env.PORT || 9000;
server.listen(port, '0.0.0.0', () => {
  console.log(`Transfer website and PeerJS server listening on port ${port}`);
});
