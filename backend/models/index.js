import mongoose from "mongoose";

const { Schema, model } = mongoose;

const RoadSchema = new Schema({
  to: { type: String, required: true },
  name: { type: String, required: true },
  distanceKm: { type: Number, required: true, min: 0.05 },
  speedLimitKph: { type: Number, required: true, min: 5, default: 40 },
  capacity: { type: Number, required: true, min: 1, default: 800 }
}, { _id: false });

const IntersectionSchema = new Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  location: {
    lat: { type: Number, required: true, min: -90, max: 90 },
    lng: { type: Number, required: true, min: -180, max: 180 }
  },
  trafficLevel: { type: String, enum: ["low", "medium", "high"], default: "low" },
  vehicleCount: { type: Number, min: 0, default: 0 },
  queuedVehicles: { type: Number, min: 0, default: 0 },
  averageWaitSeconds: { type: Number, min: 0, default: 0 },
  roads: { type: [RoadSchema], default: [] },
  lastUpdated: { type: Date, default: Date.now }
}, { timestamps: true });

const VehicleSchema = new Schema({
  registration: { type: String, required: true, unique: true, uppercase: true, trim: true, minlength: 4, maxlength: 15 },
  category: { type: String, required: true, enum: ["car", "motorcycle", "bus", "truck", "emergency"] },
  ownerName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  color: { type: String, trim: true, maxlength: 30, default: "Unspecified" },
  movements: [{
    intersectionCode: { type: String, required: true },
    direction: { type: String, enum: ["north", "south", "east", "west"] },
    timestamp: { type: Date, default: Date.now },
    source: { type: String, enum: ["simulated", "manual", "emergency"], default: "simulated" }
  }]
}, { timestamps: true });

const SignalSchema = new Schema({
  intersectionCode: { type: String, required: true, index: true },
  direction: { type: String, required: true, enum: ["north", "south", "east", "west"] },
  status: { type: String, enum: ["red", "yellow", "green"], default: "red" },
  phase: { type: String, enum: ["NS", "EW"], default: "NS" },
  greenDurationSeconds: { type: Number, min: 5, max: 90, default: 30 },
  phaseEndsAt: { type: Date, default: null },
  emergencyPriority: { type: Boolean, default: false }
}, { timestamps: true });
SignalSchema.index({ intersectionCode: 1, direction: 1 }, { unique: true });

const TrafficRecordSchema = new Schema({
  intersectionCode: { type: String, required: true, index: true },
  roadName: { type: String, required: true },
  direction: { type: String, enum: ["north", "south", "east", "west"], default: "north" },
  density: { type: String, enum: ["low", "medium", "high"], required: true },
  vehicleCount: { type: Number, min: 0, required: true },
  waitingTimeSeconds: { type: Number, min: 0, required: true },
  source: { type: String, enum: ["simulated", "sensor"], default: "simulated" },
  recordedAt: { type: Date, default: Date.now, index: true }
}, { timestamps: true });

const EmergencySchema = new Schema({
  vehicle: { type: Schema.Types.ObjectId, ref: "Vehicle", default: null },
  registration: { type: String, required: true, uppercase: true, trim: true },
  type: { type: String, required: true, enum: ["ambulance", "fire-engine", "police"] },
  intersectionCode: { type: String, required: true },
  direction: { type: String, required: true, enum: ["north", "south", "east", "west"] },
  status: { type: String, enum: ["queued", "priority-active", "cleared"], default: "queued" },
  priority: { type: Number, default: 100 },
  requestedAt: { type: Date, default: Date.now },
  clearedAt: { type: Date, default: null }
}, { timestamps: true });

const RouteSchema = new Schema({
  source: { type: String, required: true },
  destination: { type: String, required: true },
  recommendedPath: { type: [String], required: true },
  estimatedMinutes: { type: Number, required: true },
  distanceKm: { type: Number, required: true },
  alternatives: [{
    path: [String],
    estimatedMinutes: Number,
    distanceKm: Number,
    congestion: String
  }],
  createdAt: { type: Date, default: Date.now }
});

export const Vehicle = model("Vehicle", VehicleSchema);
export const Intersection = model("Intersection", IntersectionSchema);
export const TrafficSignal = model("TrafficSignal", SignalSchema);
export const TrafficRecord = model("TrafficRecord", TrafficRecordSchema);
export const EmergencyVehicle = model("EmergencyVehicle", EmergencySchema);
export const Route = model("Route", RouteSchema);
