const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('knowledgeBase', {
  getDataInfo: () => ipcRenderer.invoke('app:get-data-info'),
  listDocuments: () => ipcRenderer.invoke('docs:list'),
  saveDocument: (payload) => ipcRenderer.invoke('docs:save', payload),
  askQuestion: (question) => ipcRenderer.invoke('qa:ask', question)
});
