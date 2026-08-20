# ALMACEN2.0

Sistema de gestión de almacén (frontend). Login básico y dos paneles: admin y usuario.

## Requisitos

- [Node.js](https://nodejs.org/) (LTS) e **npm**
- Navegador (Chrome, Edge, Firefox)

Comprueba que están instalados:

```bash
node -v
npm -v
```

## Arrancar el proyecto

En PowerShell o CMD:

```bash
cd C:\Users\htade\Desktop\Almacen2\ALMACEN2.0
npm install
npm run dev
```

Abre **http://localhost:5173/**

***Para parar el servidor: `Ctrl + C` en la terminal.

### Otros comandos npm

```bash
npm run build    # genera la carpeta dist para producción
npm run preview  # sirve el build localmente
npm run lint     # revisa el código con ESLint
```

## Credenciales de prueba

| Usuario  | Contraseña | Destino        |
|----------|------------|----------------|
| `admin1` | `1234`     | Panel admin    |
| `user`   | `1234`     | Panel usuario  |

**El login está en el cliente (`src/Login.jsx`). No hay autenticación de servidor.

## Dependencias

### Runtime (`dependencies`)

- `react` ^19.2.8
- `react-dom` ^19.2.8

### Desarrollo (`devDependencies`)

- `vite` ^8.2.0 — servidor y build
- `@vitejs/plugin-react`
- Babel + React Compiler
- ESLint (`eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`)

### Extra (sin instalar)

- Google Fonts: Playfair Display
- Assets: `src/assets/GOBIERNO.jpg`, `login.svg`, `Lupasvg.svg`

## Estructura

```
ALMACEN2.0/
├── src/
│   ├── App.jsx          # enrutado login → main1 / main2
│   ├── Login.jsx        # pantalla de acceso
│   ├── main1.jsx        # dashboard admin (piezas)
│   └── main2.jsx        # dashboard usuario
├── package.json
└── vite.config.js
```

## Notas

- Las piezas del admin se guardan en memoria del navegador. Se pierden al recargar.
- El botón **Editar pieza** aún no hace nada.
- El panel usuario (`main2`) es un placeholder.
- Este repo es solo frontend. El backend Flask (API `/api/piezas`, SQLite) está en la carpeta hermana `Almacen2`.
