# Real-Time Traffic Optimization System

## Project report

**Project type:** B.Tech full-stack software engineering / DSA demonstration  
**Project name:** FlowState — Real-Time Traffic Optimization System  
**Data source:** Simulated traffic observations; no physical roadside sensors are connected  
**Map source:** OpenStreetMap tiles with illustrative sample intersections

## Abstract

FlowState is a web-based traffic operations demonstrator. It combines a React dashboard, an Express REST API, MongoDB persistence and Socket.IO event delivery. A configurable simulator supplies vehicle counts, congestion labels and waiting-time estimates for a small road network. The signal controller adapts green duration to traffic density, keeps crossing axes mutually exclusive, and supports an emergency override. A route planner ranks available network paths by estimated travel time. The project also implements and tests ten groups of data structures and algorithms, including collision-handled hashing, linked lists, stacks, queues, trees, heaps, priority queues and traffic-oriented analytics. The system is an academic prototype, not a certified traffic controller.

## 1. Problem statement

Fixed schedules do not necessarily reflect changing queues at individual intersections. Operators also need a shared view of congestion, signal state and emergency approaches, while travelers benefit from seeing alternate paths. This project demonstrates how software can collect a common operational picture and react to simulated conditions without claiming to replace certified road-control equipment.

## 2. Objectives

1. Monitor vehicle estimates, density, queues and waiting-time estimates by intersection.
2. Deliver traffic and signal changes to active dashboards in real time.
3. Allocate signal time according to low, medium and high traffic.
4. Ensure that crossing traffic axes are never green simultaneously.
5. Prioritize a declared emergency vehicle at its approaching intersection.
6. Compare routes using estimated time, distance, current density and intersection wait.
7. Persist vehicle, signal, traffic, emergency and route records in MongoDB.
8. Demonstrate and test the DSA syllabus using executable implementations.

## 3. Scope and assumptions

The seeded sample network contains six intersections (CTR, NTH, EST, STH, WST and CAMP) and named, weighted road links. Coordinates are illustrative around Bengaluru for a map demonstration. A backend simulator updates counts and density every five seconds by default, adds vehicles to FIFO signal queues, and records the source as `simulated`. The UI labels this feed clearly. A real traffic sensor integration, map matching, authentication and safety certification are outside this prototype.

## 4. Architecture

```text
React + Vite + Tailwind + Leaflet + Recharts
        | REST/JSON                         | Socket.IO
        v                                   v
Express API + validation + traffic controller + route optimizer
        |
        v
Mongoose models / MongoDB
```

The REST API owns validation, persistence and state changes. Socket.IO broadcasts traffic samples, dashboard aggregates, signal changes, vehicle registrations and a status notice explaining that the feed is simulated. The frontend performs an initial API load and then applies socket updates. Mongoose schema validation and unique indexes protect registered vehicle IDs and signal-head pairs.

## 5. Data design

- **Vehicle:** unique normalized registration, category, owner/color, and timestamped movements.
- **Intersection:** unique code, name, geographic coordinate, traffic level, vehicle/queue/wait estimate and connected road weights.
- **TrafficSignal:** one record per intersection and direction; state, NS/EW phase, green duration, end timestamp and emergency-priority marker.
- **TrafficRecord:** timestamped road/intersection density, vehicle estimate, wait estimate and provenance (`simulated` or `sensor`).
- **EmergencyVehicle:** responder registration/type, approach, priority and lifecycle (`queued`, `priority-active`, `cleared`).
- **Route:** source/destination, fastest path, distance/ETA and alternative paths.

## 6. Algorithms and complexity

| Module | Technique | Typical complexity |
|---|---|---|
| 1 | Separate-chaining hash; sliding window; two-pointer merge; Kadane | Average hash lookup O(1), worst O(n); window O(k); merge O(n+m); Kadane O(n) |
| 2 | Singly, doubly and circular linked lists | Append O(n) in this simple singly list; reverse O(n); rotation step O(1) |
| 3 | Reverse, Floyd cycle detection, merge sort, record intersection | Reverse O(n); Floyd O(n)/O(1); merge sort O(n log n); intersection O(n+m) |
| 4 | Linked stack and balanced-delimiter validator | Push/pop O(1); validation O(n) |
| 5 | Monotonic next-greater/next-smaller stacks; FIFO queue; stack/queue adaptors | NGE/NSE O(n); queue enqueue/dequeue amortized O(1) |
| 6 | Binary-tree traversals of the road hierarchy | Each traversal O(n) |
| 7 | BST insert/search/delete, ordering validation and top/right views | Average O(log n), worst O(n); validation/view O(n) |
| 8 | AVL rotations and Red-Black insertion/deletion | Search/update O(log n) when balanced |
| 9 | Binary min/max heaps | Peek O(1), insert/remove O(log n), heap build O(n) |
| 10 | Emergency priority heap and history heap sort | Queue insertion/removal O(log n); heap sort O(n log n) |

### Signal control

Directions are divided into two compatible axes:

- NS phase: North and South green; East and West red.
- EW phase: East and West green; North and South red.

On a phase change, current green/yellow heads are made red before activating the next pair. Traffic level selects 15 seconds (low), 30 seconds (medium) or 45 seconds (high). The automatic controller inserts a two-second yellow transition. A circular linked list rotates the phase order. Emergency priority selects the compatible axis, highlights the approaching direction and returns to a normal phase when cleared or expired.

### Route scoring

For each simple source-to-destination path, each link contributes:

`link ETA = distanceKm / densityAdjustedSpeedKph × 60 + destinationWaitSeconds / 60`

Density lowers effective speed. The service sorts path candidates by estimated minutes and returns up to four alternatives. Exhaustive simple-path enumeration is intentionally bounded to the six-node academic graph; a larger graph should use a production shortest-path implementation (such as Dijkstra with a priority queue) and route limits.

## 7. User workflows

1. **Dashboard / map:** observe live simulated counts and density-colored roads.
2. **Signal control:** choose a junction, set NS/EW, advance, or undo a manual phase change.
3. **Vehicles:** register a unique vehicle, search the fleet and add an intersection movement record.
4. **Route optimizer:** select origin and destination, compare ETAs, click an option and view its map overlay.
5. **Emergency response:** specify responder type, registration, intersection and approach; verify the safe phase; clear when it has passed.
6. **Analytics/history:** inspect hourly/daily summaries, peak hour, waits, density and sample provenance.
7. **DSA laboratory:** inspect computed metrics derived from current MongoDB data.

## 8. Validation and error handling

The API validates registration format, vehicle category, owner, direction, signal phase/duration, source/destination and referenced intersection. Duplicate registrations return HTTP 409. Unknown resources return 404, malformed fields return 400, and unexpected server errors are logged and returned as explicit 500 responses. Database startup failure is surfaced; the server does not report itself healthy while MongoDB is disconnected.

## 9. Test cases

Automated tests are in `backend/dataStructures/algorithms.test.js` and run with `npm test`.

| Case | Expected result |
|---|---|
| Hash keys collide in a one-bucket table | Both values remain searchable; removing one preserves the other |
| Reverse linked list / cyclic list | Values reverse; Floyd reports a constructed cycle |
| Priority queue | Higher-priority emergency item dequeues first |
| Min/max heaps | Min/max extraction order is correct |
| BST, AVL and Red-Black operations | Search/delete/ordering invariants remain valid |
| Signal planner NS/EW | Only the chosen opposing pair is green |
| Density timing | Low/medium/high maps to 15/30/45 seconds |
| Congestion-aware route | Lower estimated ETA path is ranked first |
| Traffic analytics | Merge, intersection, window, Kadane, NGE/NSE and heap sort match expected results |
| DSA demonstration | Metrics reflect provided vehicle/intersection/sample data |

For MongoDB-backed endpoint verification and Socket.IO behavior, use the manual smoke-test sequence in the root [README](../README.md) with a local or Atlas database configured.

## 10. Limitations and future development

- Replace random simulation with authenticated sensor/edge-device adapters and provenance checks.
- Replace illustrative geometry with a verified road graph and map-matched route data.
- Use a bounded shortest-path algorithm for large city networks.
- Add user authentication, roles, access logging, rate limits and data-retention controls.
- Add sensor calibration, fail-safe controller integration and field safety review before any real signal use.
- Improve traffic forecasting with historical/time-of-day models and validate against measured outcomes.

## 11. Conclusion

FlowState provides an end-to-end academic demonstration of traffic monitoring, adaptive signal timing, conflict-safe emergency priority, route comparison, persistent operations data and all ten requested DSA areas. Its simulated-data boundary is explicit so that a classroom demonstration is not confused with live traffic intelligence or a production road-safety system.
