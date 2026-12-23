import { Router } from "express";
import {
  EmergencyVehicle, Intersection, Route, TrafficRecord, TrafficSignal, Vehicle
} from "../models/index.js";
import {
  analyzeDsa, BinaryHeap, ChainedHashTable, CircularLinkedList, LinkedStack,
  optimizeRoutes, SIGNAL_SECONDS
} from "../dataStructures/algorithms.js";
import {
  applySignalPhase, dashboardSummary, setEmergencySignal
} from "../services/traffic.js";

const router = Router();
const signalUndo = new Map();
const emergencyHeap = new BinaryHeap((a, b) => b.priority - a.priority || a.requestedAt - b.requestedAt);
const vehicleIndex = new ChainedHashTable();

function fail(status, message) { return Object.assign(new Error(message), { status }); }
function undoStack(intersectionCode) {
  if (!signalUndo.has(intersectionCode)) signalUndo.set(intersectionCode, new LinkedStack());
  return signalUndo.get(intersectionCode);
}
function asPlain(value) { return value?.toObject ? value.toObject() : value; }
function validateVehicle(body) {
  const registration = String(body.registration ?? "").trim().toUpperCase();
  const category = String(body.category ?? "");
  const ownerName = String(body.ownerName ?? "").trim();
  if (!/^[A-Z0-9 -]{4,15}$/.test(registration)) throw fail(400, "Registration must be 4–15 letters, numbers, spaces or hyphens.");
  if (!["car", "motorcycle", "bus", "truck", "emergency"].includes(category)) throw fail(400, "Choose a valid vehicle category.");
  if (ownerName.length < 2 || ownerName.length > 80) throw fail(400, "Owner name must be between 2 and 80 characters.");
  return { registration, category, ownerName, color: String(body.color ?? "Unspecified").slice(0, 30) };
}
function validateDirection(direction) {
  if (!["north", "south", "east", "west"].includes(direction)) throw fail(400, "Direction must be north, south, east or west.");
}

router.get("/health", (_req, res) => res.json({ status: "ok", database: "mongodb", simulator: "active" }));
router.get("/dashboard", async (_req, res) => res.json(await dashboardSummary()));
router.get("/intersections", async (_req, res) => {
  const [intersections, signals] = await Promise.all([Intersection.find().lean(), TrafficSignal.find().lean()]);
  res.json({ intersections: intersections.map((item) => ({ ...item, signals: signals.filter((signal) => signal.intersectionCode === item.code) })) });
});
router.get("/signals", async (_req, res) => res.json({ signals: await TrafficSignal.find().sort({ intersectionCode: 1, direction: 1 }).lean() }));
router.get("/signals/:code", async (req, res) => {
  const intersectionCode = req.params.code.toUpperCase();
  const intersection = await Intersection.findOne({ code: intersectionCode }).lean();
  if (!intersection) throw fail(404, "Intersection not found.");
  res.json({ intersection, signals: await TrafficSignal.find({ intersectionCode }).sort({ direction: 1 }).lean() });
});
router.post("/signals/:code/phase", async (req, res) => {
  const intersectionCode = req.params.code.toUpperCase();
  const phase = String(req.body.phase ?? "").toUpperCase();
  if (!["NS", "EW"].includes(phase)) throw fail(400, "Phase must be NS or EW.");
  const previous = await TrafficSignal.findOne({ intersectionCode, status: "green" }).lean();
  const intersection = await Intersection.findOne({ code: intersectionCode }).lean();
  if (!intersection) throw fail(404, "Intersection not found.");
  const duration = req.body.durationSeconds === undefined ? SIGNAL_SECONDS[intersection.trafficLevel] || 30 : Number(req.body.durationSeconds);
  if (!Number.isInteger(duration) || duration < 5 || duration > 90) throw fail(400, "Green duration must be from 5 to 90 seconds.");
  if (previous) undoStack(intersectionCode).push({ intersectionCode, phase: previous.phase, duration: previous.greenDurationSeconds });
  const signals = await applySignalPhase(intersectionCode, phase, duration);
  req.io.emit("signals:update", { intersectionCode, signals, phase });
  res.json({ signals, message: `Phase ${phase} activated for ${duration} seconds.` });
});
router.post("/signals/:code/advance", async (req, res) => {
  const intersectionCode = req.params.code.toUpperCase();
  const current = await TrafficSignal.findOne({ intersectionCode, status: "green" }).lean();
  if (!current) throw fail(404, "No active green phase at this intersection.");
  const intersection = await Intersection.findOne({ code: intersectionCode }).lean();
  if (!intersection) throw fail(404, "Intersection not found.");
  undoStack(intersectionCode).push({ intersectionCode, phase: current.phase, duration: current.greenDurationSeconds });
  const nextPhase = current.phase === "NS" ? "EW" : "NS";
  const duration = SIGNAL_SECONDS[intersection.trafficLevel];
  const signals = await applySignalPhase(intersectionCode, nextPhase, duration);
  req.io.emit("signals:update", { intersectionCode, signals, phase: nextPhase });
  res.json({ signals, message: `Advanced to ${nextPhase} for ${duration} seconds.` });
});
router.post("/signals/:code/undo", async (req, res) => {
  const previous = undoStack(req.params.code.toUpperCase()).pop();
  if (!previous) throw fail(404, "There is no signal configuration to undo.");
  const signals = await applySignalPhase(previous.intersectionCode, previous.phase, previous.duration);
  req.io.emit("signals:update", { intersectionCode: previous.intersectionCode, signals, phase: previous.phase });
  res.json({ signals, message: "Previous signal configuration restored." });
});
router.get("/vehicles", async (req, res) => {
  const q = String(req.query.q ?? "").trim();
  const filter = q ? { $or: [{ registration: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }, { ownerName: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }, { category: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }] } : {};
  const vehicles = await Vehicle.find(filter).sort({ updatedAt: -1 }).limit(100).lean();
  vehicles.forEach((vehicle) => vehicleIndex.set(vehicle.registration, vehicle));
  res.json({ vehicles, count: vehicles.length });
});
router.post("/vehicles", async (req, res) => {
  const vehicle = await Vehicle.create(validateVehicle(req.body));
  vehicleIndex.set(vehicle.registration, asPlain(vehicle));
  req.io.emit("vehicles:update", { vehicle: asPlain(vehicle) });
  res.status(201).json({ vehicle, message: "Vehicle registered." });
});
router.post("/vehicles/:id/movements", async (req, res) => {
  const direction = String(req.body.direction ?? "north").toLowerCase();
  validateDirection(direction);
  const intersectionCode = String(req.body.intersectionCode ?? "").toUpperCase();
  if (!await Intersection.exists({ code: intersectionCode })) throw fail(400, "Choose a known intersection.");
  const vehicle = await Vehicle.findByIdAndUpdate(req.params.id, { $push: { movements: { intersectionCode, direction, timestamp: new Date(), source: "manual" } } }, { new: true, runValidators: true });
  if (!vehicle) throw fail(404, "Vehicle not found.");
  vehicleIndex.set(vehicle.registration, asPlain(vehicle));
  res.json({ vehicle, message: "Movement added to vehicle history." });
});
router.get("/vehicles/:id", async (req, res) => {
  const isObjectId = /^[0-9a-f]{24}$/i.test(req.params.id);
  let vehicle = isObjectId ? null : vehicleIndex.get(req.params.id.toUpperCase());
  if (!vehicle) vehicle = await Vehicle.findOne(isObjectId ? { _id: req.params.id } : { registration: req.params.id.toUpperCase() }).lean();
  if (!vehicle) throw fail(404, "Vehicle not found.");
  vehicleIndex.set(vehicle.registration, vehicle);
  res.json({ vehicle });
});
router.get("/records", async (req, res) => {
  const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 100));
  const filter = {};
  if (req.query.intersection) filter.intersectionCode = String(req.query.intersection).toUpperCase();
  if (req.query.level) filter.density = req.query.level;
  res.json({ records: await TrafficRecord.find(filter).sort({ recordedAt: -1 }).limit(limit).lean() });
});
router.get("/analytics", async (req, res) => {
  const days = Math.min(30, Math.max(1, Number(req.query.days) || 7));
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const records = await TrafficRecord.find({ recordedAt: { $gte: since } }).sort({ recordedAt: 1 }).lean();
  const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour: `${String(hour).padStart(2, "0")}:00`, vehicles: 0, samples: 0, waitSeconds: 0 }));
  const dailyMap = new Map(), categories = await Vehicle.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }]);
  const congestion = { low: 0, medium: 0, high: 0 };
  for (const record of records) {
    const date = new Date(record.recordedAt);
    const hour = hourly[date.getHours()];
    hour.vehicles += record.vehicleCount; hour.samples += 1; hour.waitSeconds += record.waitingTimeSeconds;
    const day = date.toISOString().slice(0, 10), daily = dailyMap.get(day) ?? { date: day, vehicles: 0, samples: 0 };
    daily.vehicles += record.vehicleCount; daily.samples += 1; dailyMap.set(day, daily);
    congestion[record.density] += 1;
  }
  const daily = [...dailyMap.values()].map((item) => ({ ...item, averageVehicles: Math.round(item.vehicles / item.samples) }));
  const hourlyReport = hourly.map((item) => ({ ...item, averageVehicles: item.samples ? Math.round(item.vehicles / item.samples) : 0, averageWaitSeconds: item.samples ? Math.round(item.waitSeconds / item.samples) : 0 }));
  const busiestHour = [...hourlyReport].sort((a, b) => b.averageVehicles - a.averageVehicles)[0];
  res.json({ hourly: hourlyReport, daily, congestion, categories: categories.map((item) => ({ name: item._id, value: item.count })), averageWaitSeconds: records.length ? Math.round(records.reduce((sum, item) => sum + item.waitingTimeSeconds, 0) / records.length) : 0, peakHour: busiestHour?.hour ?? "—", samples: records.length });
});
router.get("/routes", async (_req, res) => res.json({ routes: await Route.find().sort({ createdAt: -1 }).limit(20).lean() }));
router.post("/routes/optimize", async (req, res) => {
  const source = String(req.body.source ?? "").toUpperCase(), destination = String(req.body.destination ?? "").toUpperCase();
  if (!source || !destination || source === destination) throw fail(400, "Choose different source and destination intersections.");
  const intersections = await Intersection.find().lean();
  const alternatives = optimizeRoutes(intersections, source, destination, 4);
  if (!alternatives.length) throw fail(404, "No route connects the selected intersections.");
  const [recommended, ...other] = alternatives;
  const stored = await Route.create({ source, destination, recommendedPath: recommended.path, estimatedMinutes: recommended.estimatedMinutes, distanceKm: recommended.distanceKm, alternatives: other.map((item) => ({ path: item.path, estimatedMinutes: item.estimatedMinutes, distanceKm: item.distanceKm, congestion: item.congestion > 2 ? "high" : item.congestion > 1.4 ? "medium" : "low" })) });
  res.json({ route: stored, alternatives });
});
router.get("/emergencies", async (_req, res) => res.json({ emergencies: await EmergencyVehicle.find().sort({ status: 1, requestedAt: -1 }).limit(100).lean(), pending: emergencyHeap.size }));
router.post("/emergencies", async (req, res) => {
  const registration = String(req.body.registration ?? "").trim().toUpperCase();
  const type = String(req.body.type ?? "");
  const intersectionCode = String(req.body.intersectionCode ?? "").toUpperCase();
  const direction = String(req.body.direction ?? "").toLowerCase();
  validateDirection(direction);
  if (!/^[A-Z0-9 -]{4,15}$/.test(registration)) throw fail(400, "Enter a valid emergency vehicle registration.");
  if (!["ambulance", "fire-engine", "police"].includes(type)) throw fail(400, "Emergency type must be ambulance, fire-engine or police.");
  if (!await Intersection.exists({ code: intersectionCode })) throw fail(400, "Choose a known approaching intersection.");
  let vehicle = await Vehicle.findOne({ registration });
  if (!vehicle) vehicle = await Vehicle.create({ registration, category: "emergency", ownerName: `${type.replace("-", " ")} unit` });
  vehicleIndex.set(vehicle.registration, asPlain(vehicle));
  const emergency = await EmergencyVehicle.create({ registration, type, intersectionCode, direction, vehicle: vehicle?._id, priority: 100, status: "queued" });
  emergencyHeap.push({ ...asPlain(emergency), requestedAt: Date.now() });
  const priorityRequest = emergencyHeap.pop();
  const selectedEmergency = priorityRequest?._id === String(emergency._id) ? emergency : await EmergencyVehicle.findById(priorityRequest?._id);
  if (!selectedEmergency) throw fail(500, "Emergency priority queue could not select the request.");
  const signals = await setEmergencySignal(selectedEmergency);
  req.io.emit("signals:update", { intersectionCode, signals, emergency: registration });
  req.io.emit("vehicles:update", { vehicle: asPlain(vehicle) });
  selectedEmergency.status = "priority-active";
  await selectedEmergency.save();
  res.status(201).json({ emergency: selectedEmergency, signals, message: `Emergency priority granted at ${selectedEmergency.intersectionCode}.` });
});
router.post("/emergencies/:id/clear", async (req, res) => {
  const emergency = await EmergencyVehicle.findById(req.params.id);
  if (!emergency) throw fail(404, "Emergency request not found.");
  emergency.status = "cleared"; emergency.clearedAt = new Date(); await emergency.save();
  const intersection = await Intersection.findOne({ code: emergency.intersectionCode }).lean();
  const phase = emergency.direction === "north" || emergency.direction === "south" ? "EW" : "NS";
  const signals = await applySignalPhase(emergency.intersectionCode, phase, SIGNAL_SECONDS[intersection?.trafficLevel] ?? 30);
  req.io.emit("signals:update", { intersectionCode: emergency.intersectionCode, signals });
  res.json({ emergency, signals, message: "Emergency priority cleared and normal signal cycle resumed." });
});
router.get("/dsa", async (_req, res) => {
  const [intersections, records, vehicles, emergencies] = await Promise.all([Intersection.find().lean(), TrafficRecord.find().sort({ recordedAt: 1 }).limit(500).lean(), Vehicle.find().select("registration").lean(), EmergencyVehicle.find({ status: { $ne: "cleared" } }).lean()]);
  const rotation = new CircularLinkedList(["NS", "EW"]);
  const signalRotation = [rotation.next(), rotation.next(), rotation.next()];
  res.json({ modules: analyzeDsa(intersections, records, vehicles, emergencies), sampleHashTable: "Registration keys use separate chaining", signalRotation });
});

export default router;
