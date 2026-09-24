const { app, BrowserWindow, shell } = require('electron')
const path = require('path')
const fs = require('fs')
const http = require('http')
const { spawn } = require('child_process')

const API_PORT = 5001
const DEV_UI_URL = 'http://127.0.0.1:5200'

/** @type {import('child_process').ChildProcess | null} */
let apiProcess = null

const isDevUi = () => !app.isPackaged && process.env.ELECTRON_DEV === '1'

const projectRoot = () => path.join(__dirname, '..')

const backendDir = () => {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'backend')
  }
  return path.join(projectRoot(), 'Backend')
}

const distDir = () => path.join(app.isPackaged ? path.join(__dirname, '..') : projectRoot(), 'dist')

const licenseDir = () => {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'licencia')
  }
  return path.join(projectRoot(), 'licencia')
}

const loadLicense = () => {
  const filePath = path.join(licenseDir(), 'licencia.json')
  const fallback = {
    expiresAt: '2026-09-25T23:59:59-06:00',
    label: '25 de septiembre de 2026',
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    return { ...fallback, ...parsed }
  } catch {
    return fallback
  }
}

const isLicenseExpired = (license, now = new Date()) => {
  const expires = Date.parse(license.expiresAt)
  if (!Number.isFinite(expires)) return true
  return now.getTime() >= expires
}

const dataDir = () => {
  if (app.isPackaged) {
    return path.join(app.getPath('userData'), 'data')
  }
  return path.join(backendDir(), 'data')
}

const pythonCommand = () => {
  if (process.platform === 'win32') {
    return process.env.ALMACEN_PYTHON || 'python'
  }
  return process.env.ALMACEN_PYTHON || 'python3'
}

const waitForPort = (port, timeoutMs = 20000) =>
  new Promise((resolve, reject) => {
    const started = Date.now()

    const probe = () => {
      const request = http.get(`http://127.0.0.1:${port}/api/componentes`, (response) => {
        response.resume()
        resolve()
      })

      request.on('error', () => {
        if (Date.now() - started > timeoutMs) {
          reject(new Error(`La API no respondio en el puerto ${port}`))
          return
        }
        setTimeout(probe, 350)
      })

      request.setTimeout(1200, () => {
        request.destroy()
      })
    }

    probe()
  })

const startBackend = () => {
  const cwd = backendDir()
  const serverPath = path.join(cwd, 'server.py')

  if (!fs.existsSync(serverPath)) {
    throw new Error(`No se encontro server.py en ${cwd}`)
  }

  fs.mkdirSync(dataDir(), { recursive: true })

  apiProcess = spawn(pythonCommand(), [serverPath], {
    cwd,
    env: {
      ...process.env,
      ALMACEN_DATA_DIR: dataDir(),
    },
    stdio: 'inherit',
    windowsHide: true,
  })

  apiProcess.on('exit', (code, signal) => {
    if (signal) {
      console.log(`[api] terminada por ${signal}`)
      return
    }
    if (code && code !== 0) {
      console.error(`[api] salio con codigo ${code}`)
    }
  })
}

const stopBackend = () => {
  if (!apiProcess || apiProcess.killed) return
  apiProcess.kill()
  apiProcess = null
}

const createWindow = async () => {
  const window = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1100,
    minHeight: 700,
    title: 'AviaMint',
    autoHideMenuBar: true,
    icon: path.join(projectRoot(), 'public', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  window.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (isDevUi()) {
    await window.loadURL(DEV_UI_URL)
    window.webContents.openDevTools({ mode: 'detach' })
    return
  }

  const license = loadLicense()
  if (isLicenseExpired(license)) {
    const expiredPath = path.join(licenseDir(), 'vencida.html')
    if (fs.existsSync(expiredPath)) {
      await window.loadFile(expiredPath)
    } else {
      await window.loadURL(
        'data:text/html;charset=utf-8,' +
          encodeURIComponent(
            '<html><body style="margin:0;background:#671223;color:#fff4d7;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100%"><h1>Licencia demo vencida el 25 de septiembre de 2026</h1></body></html>'
          )
      )
    }
    return
  }

  const indexPath = path.join(distDir(), 'index.html')
  if (!fs.existsSync(indexPath)) {
    throw new Error('Falta dist/index.html. Ejecuta npm run build antes de abrir Electron.')
  }

  await window.loadFile(indexPath)
}

const bootstrap = async () => {
  const license = loadLicense()
  if (isLicenseExpired(license) && !isDevUi()) {
    await createWindow()
    return
  }
  startBackend()
  await waitForPort(API_PORT)
  await createWindow()
}

app.whenReady().then(bootstrap).catch((error) => {
  console.error(error)
  app.exit(1)
})

app.on('window-all-closed', () => {
  stopBackend()
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  stopBackend()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    void bootstrap()
  }
})
