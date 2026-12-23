import "dotenv/config";
import cors from "cors";
import express from "express";
import mongoose from "mongoose";
import { createServer } from "node:http";
import { Server as SocketServer } from "socket.io";
import api from "./routes/api.js";
import { advanceExpiredSignals, dashboardSummary, initializeTrafficNetwork, simulateTraffic } from "./services/traffic.js";

const app = express();
const httpServer = createServer(app);
const io = new SocketServer(httpServer, {
  cors: { origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173", methods: ["GET", "POST"] }
});
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173" }));
app.use(express.json({ limit: "64kb" }));
app.use((req, _res, next) => { req.io = io; next(); });
app.get("/api/health", (_req, res) => res.json({ status: "ok", database: mongoose.connection.readyState === 1 ? "mongodb" : "disconnected" }));
app.use("/api", api);
app.use((req, res) => res.status(404).json({ error: `No API route for ${req.method} ${req.path}` }));
app.use((error, _req, res, _next) => {
  if (error?.code === 11000) return res.status(409).json({ error: "That registration or resource already exists." });
  if (error?.name === "ValidationError" || error?.name === "CastError") return res.status(400).json({ error: error.message });
  console.error(error);
  res.status(error.status || 500).json({ error: error.status ? error.message : "Internal server error." });
});

io.on("connection", async (socket) => {
  try { socket.emit("dashboard:update", await dashboardSummary()); }
  catch (error) { console.error("Could not send initial socket dashboard:", error.message); }
  socket.emit("system:status", { mode: "simulated", message: "Traffic values are simulated; no physical sensors are connected." });
});

let simulationTimer, signalTimer;
const port = Number(process.env.PORT) || 4000;
const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/traffic_optimization";

async function start() {
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
  await initializeTrafficNetwork();
  httpServer.listen(port, async () => {
    console.log(`Traffic Optimization API: http://localhost:${port}/api`);
    console.log("Traffic source: SIMULATED (no road sensors configured)");
    await simulateTraffic(io).catch((error) => console.error("Initial traffic simulation failed:", error.message));
  });
  simulationTimer = setInterval(() => simulateTraffic(io).catch((error) => console.error("Traffic simulation failed:", error.message)), Math.max(2000, Number(process.env.SIM_INTERVAL_MS) || 5000));
  signalTimer = setInterval(async () => {
    try {
      const changed = await advanceExpiredSignals();
      if (changed) io.emit("signals:update", changed);
    } catch (error) { console.error("Signal cycle update failed:", error.message); }
  }, 1000);
}

for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, async () => {
  clearInterval(simulationTimer); clearInterval(signalTimer);
  await mongoose.disconnect();
  httpServer.close(() => process.exit(0));
});

start().catch((error) => {
  console.error(`Startup failed: ${error.message}`);
  console.error("Start MongoDB and verify MONGODB_URI in backend/.env.");
  process.exitCode = 1;
});
