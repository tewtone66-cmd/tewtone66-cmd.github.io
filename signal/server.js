const express = require('express');
const http = require('http');
const path = require('path');
const { ExpressPeerServer } = require('peer');

const app = express();
const siteRoot = path.resolve(__dirname, '..');

// Serve index.html and the service worker from the same Render domain.
app.disable('x-powered-by');
app.use(express.static(siteRoot, { index: 'index.html' }));

// Keep the existing PeerJS endpoint on this same host and port.
const server = http.createServer(app);
const peerServer = ExpressPeerServer(server, {
  path: '/',
  proxied: true,
  allow_discovery: false
});
app.use('/', peerServer);

const port = process.env.PORT || 9000;
server.listen(port, '0.0.0.0', () => {
  console.log(`Transfer website and PeerJS server listening on port ${port}`);
});
