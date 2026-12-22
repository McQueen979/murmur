'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const IN_CHANNELS = new Set(['cmd', 'config', 'playlist']);
const OUT_CHANNELS = new Set([
  'state', 'drag:start', 'drag:end', 'show-menu', 'playlist-changed', 'request-playlist', 'diag',
]);

contextBridge.exposeInMainWorld('murmur', {
  on(channel, callback) {
    if (!IN_CHANNELS.has(channel) || typeof callback !== 'function') return;
    ipcRenderer.on(channel, (_event, ...args) => callback(...args));
  },
  send(channel, ...args) {
    if (!OUT_CHANNELS.has(channel)) return;
    ipcRenderer.send(channel, ...args);
  },
});
