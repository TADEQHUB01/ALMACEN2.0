const { contextBridge } = require('electron')

contextBridge.exposeInMainWorld('almacenDesktop', {
  isDesktop: true,
  apiBase: 'http://127.0.0.1:5001',
})
