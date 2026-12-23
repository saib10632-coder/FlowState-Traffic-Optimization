import { CircularLinkedList, DIRECTIONS, DIRECTION_GROUPS, Queue, SIGNAL_SECONDS, signalPlanFor } from "../dataStructures/algorithms.js";
import { EmergencyVehicle, Intersection, TrafficRecord, TrafficSignal } from "../models/index.js";

export const seedIntersections = [
  { code: "CTR", name: "Central Junction", location: { lat: 12.9716, lng: 77.5946 }, roads: [{ to: "NTH", name: "Central–North Ave", distanceKm: 1.2, speedLimitKph: 40 }, { to: "EST", name: "Market Road", distanceKm: 1.0, speedLimitKph: 35 }, { to: "STH", name: "Lake Road", distanceKm: 1.3, speedLimitKph: 45 }, { to: "WST", name: "Museum Road", distanceKm: 1.1, speedLimitKph: 40 }, { to: "CAMP", name: "Campus Link", distanceKm: 0.8, speedLimitKph: 30 }] },
  { code: "NTH", name: "North Gate", location: { lat: 12.9816, lng: 77.5941 }, roads: [{ to: "CTR", name: "Central–North Ave", distanceKm: 1.2, speedLimitKph: 40 }, { to: "EST", name: "North Connector", distanceKm: 1.2, speedLimitKph: 35 }, { to: "WST", name: "Ring Road North", distanceKm: 1.5, speedLimitKph: 45 }] },
  { code: "EST", name: "Market Square", location: { lat: 12.9721, lng: 77.6040 }, roads: [{ to: "CTR", name: "Market Road", distanceKm: 1.0, speedLimitKph: 35 }, { to: "NTH", name: "North Connector", distanceKm: 1.2, speedLimitKph: 35 }, { to: "STH", name: "East Bypass", distanceKm: 1.2, speedLimitKph: 45 }, { to: "WST", name: "Cross-Town Road", distanceKm: 1.7, speedLimitKph: 40 }, { to: "CAMP", name: "Campus East Link", distanceKm: 0.9, speedLimitKph: 30 }] },
  { code: "STH", name: "Lake Crossing", location: { lat: 12.9614, lng: 77.5942 }, roads: [{ to: "CTR", name: "Lake Road", distanceKm: 1.3, speedLimitKph: 45 }, { to: "EST", name: "East Bypass", distanceKm: 1.2, speedLimitKph: 45 }, { to: "WST", name: "South Ring Road", distanceKm: 1.3, speedLimitKph: 40 }] },
  { code: "WST", name: "Museum Circle", location: { lat: 12.9714, lng: 77.5835 }, roads: [{ to: "CTR", name: "Museum Road", distanceKm: 1.1, speedLimitKph: 40 }, { to: "NTH", name: "Ring Road North", distanceKm: 1.5, speedLimitKph: 45 }, { to: "STH", name: "South Ring Road", distanceKm: 1.3, speedLimitKph: 40 }, { to: "CAMP", name: "Campus West Link", distanceKm: 0.8, speedLimitKph: 30 }] },
  { code: "CAMP", name: "Campus Entrance", location: { lat: 12.9780, lng: 77.5865 }, roads: [{ to: "CTR", name: "Campus Link", distanceKm: 0.8, speedLimitKph: 30 }, { to: "EST", name: "Campus East Link", distanceKm: 0.9, speedLimitKph: 30 }, { to: "WST", name: "Campus West Link", distanceKm: 0.8, speedLimitKph: 30 }] }
];

const vehicleQueues = new Map();
const phaseWheels = new Map();
let simulatedVehicleSequence = 0;
function primePhaseWheel(intersectionCode, phase) {
  const wheel = new CircularLinkedList([phase, phase === "NS" ? "EW" : "NS"]);
  wheel.next();
  phaseWheels.set(intersectionCode, wheel);
}
export function trafficLevelFor(count) { return count < 250 ? "low" : count < 550 ? "medium" : "high"; }

export async function initializeTrafficNetwork() {
  for (const data of seedIntersections) await Intersection.updateOne({ code: data.code }, { $setOnInsert: data }, { upsert: true });
  const intersections = await Intersection.find().lean();
  for (const intersection of intersections) {
    if (!vehicleQueues.has(intersection.code)) vehicleQueues.set(intersection.code, new Queue());
    primePhaseWheel(intersection.code, "NS");
    for (const direction of DIRECTIONS) {
      const phase = DIRECTION_GROUPS[direction];
      await TrafficSignal.updateOne(
        { intersectionCode: intersection.code, direction },
        { $setOnInsert: { intersectionCode: intersection.code, direction, status: phase === "NS" ? (direction === "north" ? "green" : direction === "south" ? "green" : "red") : "red", phase: "NS", greenDurationSeconds: 30, phaseEndsAt: new Date(Date.now() + 30000) } },
        { upsert: true }
      );
    }
  }
}

export async function applySignalPhase(intersectionCode, phase, duration, emergencyDirection = null) {
  if (!["NS", "EW"].includes(phase)) throw Object.assign(new Error("Signal phase must be NS or EW."), { status: 400 });
  if (!Number.isInteger(duration) || duration < 5 || duration > 90) throw Object.assign(new Error("Green duration must be from 5 to 90 seconds."), { status: 400 });
  const intersection = await Intersection.findOne({ code: intersectionCode });
  if (!intersection) throw Object.assign(new Error("Intersection not found."), { status: 404 });
  const endsAt = new Date(Date.now() + duration * 1000);
  await TrafficSignal.updateMany({ intersectionCode, status: "green" }, { $set: { status: "red", emergencyPriority: false } });
  await TrafficSignal.updateMany({ intersectionCode, status: "yellow" }, { $set: { status: "red", emergencyPriority: false } });
  const plan = signalPlanFor(phase, emergencyDirection);
  for (const signal of plan) await TrafficSignal.updateOne(
    { intersectionCode, direction: signal.direction },
    { $set: { status: signal.status, phase, greenDurationSeconds: duration, phaseEndsAt: endsAt, emergencyPriority: signal.emergencyPriority } }
  );
  primePhaseWheel(intersectionCode, phase);
  return TrafficSignal.find({ intersectionCode }).sort({ direction: 1 }).lean();
}

export async function setEmergencySignal(emergency) {
  const phase = DIRECTION_GROUPS[emergency.direction];
  return applySignalPhase(emergency.intersectionCode, phase, Math.max(45, SIGNAL_SECONDS.high), emergency.direction);
}

export async function simulateTraffic(io) {
  const intersections = await Intersection.find();
  const records = [];
  for (const intersection of intersections) {
    const count = Math.floor(45 + Math.random() * 750);
    const trafficLevel = trafficLevelFor(count);
    const queue = vehicleQueues.get(intersection.code) ?? new Queue();
    vehicleQueues.set(intersection.code, queue);
    const arrivals = Math.ceil(Math.random() * 5);
    for (let index = 0; index < arrivals; index += 1) queue.enqueue(`SIM-${++simulatedVehicleSequence}`);
    const activeSignal = await TrafficSignal.findOne({ intersectionCode: intersection.code, status: "green" }).lean();
    const served = activeSignal ? Math.min(queue.size, Math.max(1, Math.floor(count / 140))) : 0;
    for (let index = 0; index < served; index += 1) queue.dequeue();
    const averageWaitSeconds = Math.round(queue.size * 2 + Math.random() * 18);
    intersection.vehicleCount = count;
    intersection.queuedVehicles = queue.size;
    intersection.trafficLevel = trafficLevel;
    intersection.averageWaitSeconds = averageWaitSeconds;
    intersection.lastUpdated = new Date();
    await intersection.save();
    records.push({ intersectionCode: intersection.code, roadName: intersection.name, direction: DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)], density: trafficLevel, vehicleCount: count, waitingTimeSeconds: averageWaitSeconds, source: "simulated", recordedAt: new Date() });
  }
  await TrafficRecord.insertMany(records);
  await TrafficRecord.deleteMany({ recordedAt: { $lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } });
  const current = await Intersection.find().lean();
  io.emit("traffic:update", { intersections: current, source: "simulated", timestamp: new Date().toISOString() });
  io.emit("dashboard:update", await dashboardSummary());
  return current;
}

export async function dashboardSummary() {
  const [intersections, signals, activeEmergencies, recentRecords] = await Promise.all([
    Intersection.find().lean(),
    TrafficSignal.find().lean(),
    EmergencyVehicle.countDocuments({ status: "priority-active" }),
    TrafficRecord.find().sort({ recordedAt: -1 }).limit(12).lean()
  ]);
  const density = { low: 0, medium: 0, high: 0 };
  intersections.forEach((item) => { density[item.trafficLevel] += 1; });
  const activeSignals = signals.filter((signal) => signal.status === "green").length;
  const congestedRoads = intersections.reduce((total, item) => total + item.roads.filter((road) => (intersections.find((next) => next.code === road.to)?.trafficLevel) === "high").length, 0);
  const averageWaitSeconds = intersections.length ? Math.round(intersections.reduce((sum, item) => sum + item.averageWaitSeconds, 0) / intersections.length) : 0;
  return { totalIntersections: intersections.length, totalVehicles: intersections.reduce((sum, item) => sum + item.vehicleCount, 0), vehiclesWaiting: intersections.reduce((sum, item) => sum + (item.queuedVehicles || 0), 0), density, activeSignals, congestedRoads, averageWaitSeconds, activeEmergencies, intersections, recentRecords };
}

export async function advanceExpiredSignals() {
  const expired = await TrafficSignal.findOne({ status: { $in: ["green", "yellow"] }, phaseEndsAt: { $lte: new Date() } }).lean();
  if (!expired) return null;
  const current = await TrafficSignal.find({ intersectionCode: expired.intersectionCode }).lean();
  if (current.some((signal) => signal.emergencyPriority)) {
    await TrafficSignal.updateMany({ intersectionCode: expired.intersectionCode }, { $set: { emergencyPriority: false } });
    await EmergencyVehicle.updateMany({ intersectionCode: expired.intersectionCode, status: "priority-active" }, { $set: { status: "cleared", clearedAt: new Date() } });
  }
  const nextPhase = expired.status === "yellow" ? (phaseWheels.get(expired.intersectionCode)?.next() ?? (expired.phase === "NS" ? "EW" : "NS")) : expired.phase;
  if (expired.status === "green") {
    await TrafficSignal.updateMany({ intersectionCode: expired.intersectionCode, phase: expired.phase, status: "green" }, { $set: { status: "yellow", phaseEndsAt: new Date(Date.now() + 2000) } });
    await TrafficSignal.updateMany({ intersectionCode: expired.intersectionCode, phase: expired.phase === "NS" ? "EW" : "NS" }, { $set: { status: "red" } });
    const signals = await TrafficSignal.find({ intersectionCode: expired.intersectionCode }).lean();
    return { intersectionCode: expired.intersectionCode, phase: expired.phase, status: "yellow", signals };
  }
  const intersection = await Intersection.findOne({ code: expired.intersectionCode }).lean();
  const signals = await applySignalPhase(expired.intersectionCode, nextPhase, SIGNAL_SECONDS[intersection?.trafficLevel] ?? 30);
  return { intersectionCode: expired.intersectionCode, phase: nextPhase, status: "green", signals };
}
