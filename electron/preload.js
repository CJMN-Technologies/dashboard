const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('electron', {
  // Expose IPC rendering or OS level APIs here if needed in the future
});
