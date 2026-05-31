import { io } from "socket.io-client";

export const socket = io({
  path: "/planning-poker/socket.io",
  transports: ["websocket", "polling"],
  timeout: 20000,
  reconnection: true,
  reconnectionAttempts: -1,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  randomizationFactor: 0.5
});
