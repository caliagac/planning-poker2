# planning-poker2

Aplicación para votación scrum en tiempo real usando React, TypeScript, Express y Socket.io

## Instalación

```bash
# Instalar dependencias del backend y frontend
npm install
cd backend && npm install
cd ../frontend && npm install
cd ..
```

## Ejecutar el proyecto

### Modo desarrollo (Ambos servidores)

```bash
npm run dev
```

Esto inicia:
- **Backend**: http://localhost:3000
- **Frontend**: http://localhost:5175 (o el puerto disponible siguiente)

### Modo desarrollo individual

**Solo backend:**
```bash
npm run dev:backend
```

**Solo frontend:**
```bash
npm run dev:frontend
```

## Build para producción

```bash
npm run build
```

Genera los archivos compilados en `frontend/dist/`

## Características

- ✨ Votación en tiempo real con Socket.io
- 👥 Múltiples participantes en una sesión
- 🎴 Cartas de planning poker (0-21, ?, ☕)
- 📊 Revelación de votos en tiempo real
- 🔄 Reinicio de rondas

## Estructura del proyecto

```
planning-poker2/
├── backend/           # Servidor Express + Socket.io
│   ├── server.js
│   └── package.json
├── frontend/          # App React + TypeScript + Vite
│   ├── src/
│   │   ├── App.tsx
│   │   ├── socket.ts
│   │   ├── components/
│   │   │   ├── Cards.tsx
│   │   │   ├── Players.tsx
│   │   │   └── Controls.tsx
│   │   └── main.tsx
│   └── package.json
└── package.json       # Scripts para ejecutar ambos servidores
```

## Tecnologías

- **Backend**: Node.js, Express, Socket.io, CORS
- **Frontend**: React 19, TypeScript, Vite, Socket.io Client

