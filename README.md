# ALMACEN2.0

Fuente vino + EMS. Mapa del repo: `../README.md`. Los `.exe` salen en `../AVIAMINT/`.

Sistema de gestion de almacen (React + Vite + Python + Electron).

## Estructura del proyecto

```
ALMACEN2.0/
├── Backend/              # API Python (SQLite + CSV en data/)
│   ├── server.py         # Servidor HTTP puerto 5001
│   ├── catalogo.py       # Tablas: componentes, consumibles, stock, entradas_salidas
│   ├── clear_db.py       # Limpia toda la base de datos
│   └── data/             # Datos locales (.gitkeep; DB y CSV en runtime)
├── electron/             # Shell de escritorio
│   ├── main.cjs          # Arranca API + ventana
│   └── preload.cjs
├── src/                  # Frontend React
├── public/               # Assets estaticos de Vite
├── dist/                 # Build web (generado)
├── release/              # Instalador Electron (generado)
└── scripts/              # Utilidades (clean-db, share, etc.)
```

## Requisitos

- **Node.js** LTS + npm
- **Python 3.10+** en PATH (`python --version`)
- Windows 10/11 (instalador NSIS)

## Desarrollo web

```bash
cd ALMACEN2.0
npm install
npm run api      # terminal 1 — API en http://127.0.0.1:5001
npm run dev      # terminal 2 — UI en http://localhost:5200
```

## Limpiar base de datos

Borra tablas, CSV y `componentes.db`; deja `Backend/data` vacio (solo `.gitkeep`):

```bash
npm run clean:db
```

PowerShell:

```powershell
.\scripts\clean-db.ps1
```

## Produccion con Electron

### Probar escritorio (build local)

```bash
npm install
npm run build
npm run electron
```

Electron arranca la API Python y abre `dist/index.html`. Los datos en desarrollo van a `Backend/data/`.

### Modo dev con Vite + Electron

```bash
npm run api          # terminal 1
npm run dev          # terminal 2
npm run electron:dev # terminal 3 — carga http://127.0.0.1:5200
```

### Generar instalador Windows

```bash
npm run electron:build
```

Salida: `release/Almacen2-1.0.0-Setup.exe`

En la app instalada:

- La API Python vive en `resources/backend/`
- Los datos del usuario se guardan en `%APPDATA%/Almacen 2.0/data/` (no se pierden al actualizar)

**Importante:** el equipo destino debe tener **Python 3** instalado y disponible como `python` en PATH.

## Credenciales

| Usuario  | Contrasena | Panel        |
|----------|------------|--------------|
| admin1   | 1234       | Piezas       |
| admin2   | 1234       | Compras      |
| user     | 1234       | Consulta     |
| user1    | 1234       | Consulta     |

## API

| Recurso            | URL                                      |
|--------------------|------------------------------------------|
| Componentes        | `http://127.0.0.1:5001/api/componentes`  |
| Consumibles        | `http://127.0.0.1:5001/api/consumibles`  |
| Stock              | `http://127.0.0.1:5001/api/stock`          |
| Entradas y salidas | `http://127.0.0.1:5001/api/entradas_salidas` |

Variables opcionales en `Backend/.env` (copiar desde `.env.example`): WhatsApp Meta API.
