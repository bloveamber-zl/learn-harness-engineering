const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

const {
  buildAnswer,
  ensureDataDirectory,
  readDocumentSummaries,
  saveDocument
} = require('./kb');

function getUserDataRoot() {
  return app.getPath('userData');
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 1100,
    minHeight: 720,
    backgroundColor: '#efe6d8',
    title: 'Local Knowledge Base',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

ipcMain.handle('app:get-data-info', async () => ensureDataDirectory(getUserDataRoot()));

ipcMain.handle('docs:list', async () => readDocumentSummaries(getUserDataRoot()));

ipcMain.handle('docs:save', async (_event, payload) => saveDocument(getUserDataRoot(), payload));

ipcMain.handle('qa:ask', async (_event, question) => {
  const documents = await readDocumentSummaries(getUserDataRoot());
  return buildAnswer(question, documents);
});

app.whenReady().then(async () => {
  await ensureDataDirectory(getUserDataRoot());
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
