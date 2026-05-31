import express from "express";
import http from "http";
import { Server } from "socket.io";
import cors from "cors";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" },
  path: "/planning-poker/socket.io",
  transports: ["websocket", "polling"],
  pingInterval: 60000,        // 60 seconds
  pingTimeout: 120000,        // 120 seconds
  connectTimeout: 45000,      // 45 seconds for initial connection
  maxHttpBufferSize: 1e6,     // 1MB
  allowEIO3: true             // Allow Engine.IO v3 clients
});

const sessions = {};
const userSessions = {}; // Mapea socketId -> { sessionId, role }

function votesUpdatedPayload(session) {
  const votedUsers = Object.keys(session.votes);
  return {
    count: votedUsers.length,
    total: session.participants.length,
    votes: session.revealed ? session.votes : {},
    votedUsers
  };
}

// Generar un ID único para la sesión (6 dígitos)
function generateSessionId() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

io.on("connection", (socket) => {
  console.log("Cliente conectado:", socket.id);

  // Keep-alive ping
  socket.on("ping", (callback) => {
    callback({ pong: true, timestamp: Date.now() });
  });

  // Anfitrión crea una nueva sesión
  socket.on("createSession", ({ hostName, sessionName, password }, callback) => {
    let sessionId = generateSessionId();

    // Evitar IDs duplicados
    while (sessions[sessionId]) {
      sessionId = generateSessionId();
    }

    socket.join(sessionId);
    
    sessions[sessionId] = {
      name: sessionName,
      host: hostName,
      hostSocketId: socket.id,
      password: password,
      votes: {},
      participants: [],
      revealed: false,
      userSocketMap: {} // Mapea usuario -> socketId para rastrear votantes
    };

    userSessions[socket.id] = { sessionId, role: "host" };

    console.log(`Sesión creada: ${sessionId} (${sessionName}) por ${hostName}`);

    // Retorna el ID de la sesión al anfitrión
    callback({ success: true, sessionId });

    io.to(sessionId).emit("sessionUpdated", {
      sessionName: sessions[sessionId].name,
      host: sessions[sessionId].host,
      participants: sessions[sessionId].participants
    });
  });

  // Participante se une a una sesión existente
  socket.on("join", ({ sessionId, user, password }, callback) => {
    if (!sessions[sessionId]) {
      return callback({ success: false, error: "Sesión no encontrada" });
    }

    if (sessions[sessionId].password !== password) {
      return callback({ success: false, error: "Contraseña incorrecta" });
    }

    socket.join(sessionId);

    sessions[sessionId].participants.push(user);
    sessions[sessionId].userSocketMap[user] = socket.id;
    userSessions[socket.id] = { sessionId, role: "participant", userName: user };

    console.log(`${user} se unió a sesión ${sessionId}`);

    io.to(sessionId).emit("sessionUpdated", {
      sessionName: sessions[sessionId].name,
      host: sessions[sessionId].host,
      participants: sessions[sessionId].participants
    });
    io.to(sessionId).emit("votesUpdated", votesUpdatedPayload(sessions[sessionId]));
    callback({ success: true, sessionId });
  });

  // Enviar voto (solo participantes)
  socket.on("vote", ({ sessionId, user, value }) => {
    if (!sessions[sessionId]) return;
    
    // Verificar que el que vota es un participante
    const userSession = userSessions[socket.id];
    if (!userSession || userSession.role !== "participant") return;
    
    sessions[sessionId].votes[user] = value;

    io.to(sessionId).emit("votesUpdated", votesUpdatedPayload(sessions[sessionId]));
  });

  // Solo el anfitrión puede revelar
  socket.on("reveal", (sessionId, callback) => {
    if (!sessions[sessionId]) {
      return callback({ success: false, error: "Sesión no encontrada" });
    }

    const userSession = userSessions[socket.id];
    if (!userSession || userSession.role !== "host") {
      return callback({ success: false, error: "Solo el anfitrión puede revelar" });
    }

    sessions[sessionId].revealed = true;
    
    // Enviar solo los valores, sin nombres
    const voteValues = Object.values(sessions[sessionId].votes);
    io.to(sessionId).emit("revealVotes", voteValues);
    callback({ success: true });
  });

  // Reiniciar ronda
  socket.on("reset", (sessionId, callback) => {
    if (!sessions[sessionId]) {
      return callback({ success: false, error: "Sesión no encontrada" });
    }

    const userSession = userSessions[socket.id];
    if (!userSession || userSession.role !== "host") {
      return callback({ success: false, error: "Solo el anfitrión puede reiniciar" });
    }

    sessions[sessionId].votes = {};
    sessions[sessionId].revealed = false;
    io.to(sessionId).emit("votesUpdated", votesUpdatedPayload(sessions[sessionId]));
    io.to(sessionId).emit("sessionReset");
    callback({ success: true });
  });

  // Manejador de desconexión
  socket.on("disconnect", () => {
    const userSession = userSessions[socket.id];
    if (userSession) {
      const { sessionId, role } = userSession;
      
      if (sessions[sessionId]) {
        if (role === "host") {
          // Si el anfitrión se desconecta, eliminar toda la sesión
          io.to(sessionId).emit("hostDisconnected");
          delete sessions[sessionId];
          console.log(`Sesión ${sessionId} eliminada (anfitrión desconectado)`);
        } else {
          // Si un participante se desconecta, removerlo de la lista
          const userName = userSession.userName;
          sessions[sessionId].participants = sessions[sessionId].participants.filter(p => p !== userName);
          
          // Remover su voto si existe
          if (sessions[sessionId].votes[userName]) {
            delete sessions[sessionId].votes[userName];
          }
          
          // Remover del mapa de usuarios
          if (sessions[sessionId].userSocketMap[userName]) {
            delete sessions[sessionId].userSocketMap[userName];
          }
          
          console.log(`${userName} se desconectó de sesión ${sessionId}`);
          
          // Notificar a todos los participantes restantes
          io.to(sessionId).emit("sessionUpdated", {
            sessionName: sessions[sessionId].name,
            host: sessions[sessionId].host,
            participants: sessions[sessionId].participants
          });
          io.to(sessionId).emit("votesUpdated", votesUpdatedPayload(sessions[sessionId]));
        }
      }
      
      delete userSessions[socket.id];
    }
    
    console.log("Cliente desconectado:", socket.id);
  });
});

const frontendDistPath = path.resolve(__dirname, "../frontend/dist");

// Verificar que frontend/dist existe
const frontendExists = fs.existsSync(frontendDistPath);

if (!frontendExists) {
  console.error(`❌ ERROR: No se encuentra frontend/dist en ${frontendDistPath}`);
  console.error("Asegúrate de subir frontend/dist/ al servidor junto a backend/");
}

// Servir archivos estáticos del frontend compilado
if (frontendExists) {
  app.use("/planning-poker", express.static(frontendDistPath));
  app.use(express.static(frontendDistPath));
}

// Fallback para SPA - redirigir todas las rutas no encontradas a index.html
app.get(["/planning-poker/*", "*"], (req, res) => {
  if (!frontendExists) {
    return res.status(500).json({
      error: "Frontend no encontrado",
      message: "frontend/dist/ no existe. Sube los archivos compilados del frontend."
    });
  }

  const indexPath = path.join(frontendDistPath, "index.html");
  if (!fs.existsSync(indexPath)) {
    return res.status(500).json({
      error: "index.html no encontrado",
      message: "frontend/dist/index.html no existe. Compila el frontend primero."
    });
  }

  res.sendFile(indexPath);
});

// Puerto dinámico (cPanel lo asigna automáticamente via process.env.PORT)
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Backend en puerto ${PORT}`);
  console.log(`📁 Sirviendo archivos estáticos desde ${frontendDistPath}`);
  console.log(`✅ Frontend disponible: ${frontendExists ? 'SÍ' : 'NO - ERROR 500'}`);
});