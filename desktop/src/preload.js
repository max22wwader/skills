'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const ouvir = canal => f => { ipcRenderer.on(canal, (e, v) => f(v)); };
contextBridge.exposeInMainWorld('desktop', {
  estado: () => ipcRenderer.sendSync('estado'),
  definir: p => ipcRenderer.invoke('definir', p),
  lerSave: () => ipcRenderer.sendSync('save:ler'),
  gravarSave: t => ipcRenderer.send('save:gravar', t),
  importarSave: atual => ipcRenderer.invoke('save:importar', atual),
  recarregar: () => ipcRenderer.send('recarregar'),
  encerrado: () => ipcRenderer.send('encerrado'),
  sair: () => ipcRenderer.send('sair'),
  pasta: () => ipcRenderer.send('pasta'),
  aoFoco: ouvir('foco'), aoEncerrar: ouvir('encerrar'),
});
