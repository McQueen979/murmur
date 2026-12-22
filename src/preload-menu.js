'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('murmurMenu', {
  action: (name) => ipcRenderer.send('menu:action', name),
  close: () => ipcRenderer.send('menu:close'),
});
