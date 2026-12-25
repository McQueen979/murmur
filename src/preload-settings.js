'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('murmurSettings', {
  get: () => ipcRenderer.invoke('settings:get'),
  save: (payload) => ipcRenderer.invoke('settings:save', payload),
  openHome: () => ipcRenderer.invoke('settings:open-home'),
  close: () => ipcRenderer.send('settings:close'),
});
