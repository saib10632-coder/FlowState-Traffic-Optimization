import app, { ensureDatabase } from "../backend/app.js";

export default async function handler(req, res) {
  try {
    await ensureDatabase();
  } catch (error) {
    console.error(error);
    return res.status(503).json({ error: "Database unavailable", detail: error.message });
  }
  return app(req, res);
}
