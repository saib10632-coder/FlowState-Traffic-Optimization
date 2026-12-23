import "dotenv/config";
import cors from "cors";
import express from "express";
import mongoose from "mongoose";
import api from "./routes/api.js";
import { initializeTrafficNetwork } from "./services/traffic.js";

const app = express();

app.use(cors({ origin: process.env.FRONTEND_ORIGIN || true }));
app.use(express.json({ limit: "64kb" }));
app.use((req, _res, next) => {
  req.io = { emit() {} };
  next();
});
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    database: mongoose.connection.readyState === 1 ? "mongodb" : "disconnected"
  });
});
app.use("/api", api);
app.use((req, res) => res.status(404).json({ error: `No API route for ${req.method} ${req.path}` }));
app.use((error, _req, res, _next) => {
  if (error?.code === 11000) return res.status(409).json({ error: "That registration or resource already exists." });
  if (error?.name === "ValidationError" || error?.name === "CastError") {
    return res.status(400).json({ error: error.message });
  }
  console.error(error);
  res.status(error.status || 500).json({ error: error.status ? error.message : "Internal server error." });
});

export async function ensureDatabase() {
  if (mongoose.connection.readyState !== 1) {
    const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/traffic_optimization";
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
  }
  await initializeTrafficNetwork();
}

export default app;
