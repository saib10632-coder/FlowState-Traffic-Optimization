# FlowState — Real-Time Traffic Optimization System

A B.Tech full-stack project for monitoring a small road network, adapting signal phases, prioritizing emergency vehicles and comparing routes under changing traffic. The dashboard receives live updates over Socket.IO. Since physical road sensors are not connected, all displayed vehicle counts and congestion values are **simulated** and labelled as such; OpenStreetMap provides map tiles and the demo network uses illustrative Bengaluru-area coordinates.

The formal project write-up is available in [docs/PROJECT_REPORT.md](docs/PROJECT_REPORT.md).

## Features

- Live traffic dashboard: intersection/vehicle counts, low/medium/high density, active green signals, congested links and average wait.
- Leaflet + OpenStreetMap map with colored road segments, intersection popups and route overlays.
- Automatic NS/EW signal phases with density-based 15/30/45-second durations, countdown, yellow transition and conflict prevention.
- Manual phase control and undo of the last signal configuration.
- Vehicle registry, category/owner search and timestamped movement records.
- Congestion-weighted route alternatives, ETA/distance scoring and fastest-route recommendation.
- Ambulance, fire-engine and police priority requests that safely switch the appropriate signal phase; requests can be cleared manually or time out.
- Hourly/daily traffic analytics, peak-hour summary, fleet categories and searchable traffic history.
- MongoDB persistence for vehicles, intersections, signal heads, traffic records, emergency requests and route plans.

## Requirements and run instructions

- Node.js 20.19+ and npm 10+.
- MongoDB Community Server running locally, or a MongoDB Atlas connection string.
- VS Code (recommended).

### 1. Start MongoDB

For a local MongoDB installation, start the MongoDB service from Windows Services or use an elevated PowerShell:

```powershell
Start-Service MongoDB
```

Alternatively, create an Atlas database user and use its connection string in `backend/.env`.

### 2. Start the backend

```powershell
cd backend
Copy-Item .env.example .env
npm install
npm run dev
```

Set `MONGODB_URI` in `backend/.env` to your local or Atlas URI. On first startup, FlowState seeds six sample intersections and their four signal heads, then begins recording simulated counts. If MongoDB cannot be reached, startup fails explicitly and the API does not claim to be online.

### 3. Start the frontend

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. The API defaults to **http://localhost:4000/api** and Socket.IO connects to `http://localhost:4000`.

Configuration:

| Variable | Default | Description |
|---|---|---|
| `PORT` | `4000` | Express/Socket.IO port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/traffic_optimization` | MongoDB connection |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | CORS and Socket.IO origin |
| `SIM_INTERVAL_MS` | `5000` | Simulated traffic update interval; minimum 2000 ms |
| `VITE_API_URL` | `http://localhost:4000/api` | Frontend REST base URL |
| `VITE_SOCKET_URL` | Derived from `VITE_API_URL` | Frontend Socket.IO URL |

Open the workspace folder in VS Code, use two integrated terminals for the backend and frontend commands, and keep both running during the demonstration.

## Project structure

```text
backend/
  dataStructures/algorithms.js      DSA implementations and route algorithm
  dataStructures/algorithms.test.js Focused unit tests
  models/index.js                   Mongoose schemas and indexes
  routes/api.js                     REST resources and validation
  services/traffic.js               Simulation, signal controller and seeding
  server.js                         Express, MongoDB and Socket.IO startup
frontend/
  src/components/                   Sidebar and Leaflet map
  src/pages/AnalyticsPage.jsx       Lazy-loaded Recharts analytics
  src/services/api.js               REST client and endpoint configuration
  src/styles/main.css                Responsive Tailwind/CSS dashboard styles
  src/App.jsx                        Pages, state and Socket.IO client
  tailwind.config.js
  vite.config.js
README.md
```

## REST API

All endpoints are prefixed with `/api`. Requests and responses use JSON.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | API and MongoDB status |
| `GET` | `/dashboard` | Summary KPIs, intersections and latest observations |
| `GET` | `/intersections` | Network, current density and signal heads |
| `GET` | `/signals` | All signal heads |
| `GET` | `/signals/:code` | One intersection and its signals |
| `POST` | `/signals/:code/phase` | Set `{"phase":"NS"}` or `{"phase":"EW"}`; optional `durationSeconds` |
| `POST` | `/signals/:code/advance` | Advance to the opposing phase |
| `POST` | `/signals/:code/undo` | Restore the previous signal phase |
| `GET` | `/vehicles?q=...` | Search registration, category or owner |
| `POST` | `/vehicles` | Register a vehicle |
| `GET` | `/vehicles/:id-or-registration` | Get a vehicle and its movement history |
| `POST` | `/vehicles/:id/movements` | Add an intersection/direction movement record |
| `GET` | `/records?limit=250&intersection=CTR&level=high` | Traffic samples and optional filters |
| `GET` | `/analytics?days=7` | Hourly/daily volume, peak hour, waits and categories |
| `POST` | `/routes/optimize` | Find and persist route alternatives |
| `GET` | `/routes` | Recent saved route plans |
| `GET` | `/emergencies` | Emergency priority requests |
| `POST` | `/emergencies` | Grant priority to an approaching responder |
| `POST` | `/emergencies/:id/clear` | Clear the request and resume the normal cycle |
| `GET` | `/dsa` | Live DSA metrics computed from MongoDB data |

Sample requests:

```powershell
# Register a vehicle
Invoke-RestMethod -Method Post http://localhost:4000/api/vehicles `
  -ContentType 'application/json' `
  -Body '{"registration":"KA 01 AB 1234","category":"car","ownerName":"Asha Rao","color":"Blue"}'

# Optimize from Central Junction to Campus Entrance
Invoke-RestMethod -Method Post http://localhost:4000/api/routes/optimize `
  -ContentType 'application/json' `
  -Body '{"source":"CTR","destination":"CAMP"}'

# Grant an ambulance priority at Central Junction
Invoke-RestMethod -Method Post http://localhost:4000/api/emergencies `
  -ContentType 'application/json' `
  -Body '{"registration":"EMR 01 5555","type":"ambulance","intersectionCode":"CTR","direction":"north"}'
```

Socket.IO events:

- `traffic:update`: updated intersection traffic/density records from the simulator.
- `dashboard:update`: aggregate KPIs and recent records.
- `signals:update`: changed signal heads, phase transitions or emergency priority.
- `vehicles:update`: newly registered fleet entry.
- `system:status`: identifies the feed as simulated and warns that sensors are not connected.

## Data model

| Collection | Main fields |
|---|---|
| `vehicles` | unique registration, category, owner, color, movement history |
| `intersections` | unique code, name, coordinates, density, vehicle/wait/queue counts, connected roads |
| `trafficsignals` | intersection + direction unique pair, red/yellow/green status, phase, duration, emergency flag |
| `trafficrecords` | intersection/road/direction, density, count, wait, source, timestamp |
| `emergencyvehicles` | responder type, registration, intersection, approach, priority and lifecycle |
| `routes` | source/destination, recommended path, ETA, distance and alternatives |

## Traffic and routing logic

- The simulator creates a changing count for each demonstration intersection, classifies it as low (<250), medium (<550) or high, updates estimated queues and waiting time, and stores each sample. Samples older than seven days are trimmed.
- Green duration is 15, 30 or 45 seconds for low, medium or high traffic. On expiry, the current axis turns yellow for two seconds before the opposing axis becomes green.
- Signal changes first make active green/yellow heads red, then activate the chosen opposing pair. North/South can be green together; East/West can be green together; crossing axes are never green together.
- Route alternatives enumerate simple paths through the seeded road graph. Each link cost is distance divided by density-adjusted speed plus the destination junction's average wait. The lowest estimated ETA is recommended. This is appropriate for the small academic demo graph; production routing should use a bounded shortest-path algorithm for large networks.
- Emergency requests activate the compatible approach axis, mark the requested approach, persist their lifecycle and automatically clear when the priority phase expires.

## DSA syllabus mapping

| Module | Implementation in `backend/dataStructures/algorithms.js` | Used for/demo |
|---|---|---|
| 1. Hashing, sliding window, two pointers, Kadane | Separate chaining, recent-window slice, sorted merge, max subarray | Vehicle registration lookup, recent samples, merged traffic history and maximum load streak |
| 2. Linked lists | Singly, doubly and circular lists | Vehicle/history snapshots and circular NS/EW signal rotation |
| 3. List algorithms | Reverse, Floyd cycle detection, merge sort and intersection | Traffic record/history processing |
| 4. Stacks | Linked stack with push/pop/peek | Undo signal configuration; balanced-expression validation |
| 5. Monotonic stack and queues | Next Greater/Smaller Element, FIFO queue, stack via queues, queue via stacks | Density comparisons and simulated vehicles waiting at signals |
| 6. Binary trees | Road hierarchy with inorder/preorder/postorder/level-order traversal | Intersection network hierarchy |
| 7. BST | Insert/search/delete and ordering validation; top/right view | Intersection-code search and tree demonstration |
| 8. AVL and Red-Black | AVL rotations/search; Red-Black insert/rotate/delete | Balanced intersection search and height comparison |
| 9. Heaps | Min-heap and max-heap insert/remove | Minimum waiting time and maximum traffic density |
| 10. Priority queues | Priority heap and heap sort | Emergency response ordering and time-sorted traffic records |

## Tests

```powershell
cd backend
npm test
```

The unit suite covers collisions, list reversal/cycle detection, stack/queue adaptors, heaps, BST/AVL/Red-Black behavior, safe signal phase planning, route selection and traffic analytics algorithms.

For a live integration smoke test, start MongoDB and both services, then verify:

1. `GET /api/health` reports `"database":"mongodb"`.
2. `GET /api/intersections` returns six seeded intersections and 24 signal heads.
3. `POST /api/signals/CTR/phase` with `{"phase":"EW"}` returns only East/West green heads; undo restores North/South.
4. Register a vehicle and add a movement. Verify the movement is retained after refreshing the vehicle.
5. Optimize `CTR` → `CAMP`; inspect alternative paths and selected route overlay.
6. Submit an ambulance priority request; verify the matching axis turns green and crossing directions remain red; clear it.
7. Leave the app running for two simulation intervals and verify map/KPI changes arrive over Socket.IO.

## Project report summary

**Problem:** Fixed-time traffic lights and uncoordinated route choices can increase queues and waiting time.  
**Objective:** Demonstrate a centralized traffic dashboard that reacts to changing traffic load, prevents conflicting signal phases, surfaces alternate routes and prioritizes emergency response.  
**Method:** A React dashboard consumes Express REST resources and Socket.IO events. Mongoose persists the network and operational history. A configurable simulator supplies reproducible traffic conditions when sensors are unavailable.  
**Outcome:** Operators can view changing traffic, control signal phases, register vehicles, compare routes, manage emergency priorities and inspect analytics and DSA demonstrations.  
**Limitations / future work:** Demo traffic is synthetic, coordinates/roads are illustrative, the route graph is small, and emergency priority is a software simulation. A deployment needs authenticated sensor adapters, calibrated signal timing, map-matched road data, role-based access, audit controls and field safety approval.

## Viva questions

1. **Why use Socket.IO?** It pushes changing traffic and signal state to connected dashboards without repeated polling.
2. **How do you prevent conflicting greens?** The controller clears the active phase before writing the new NS or EW pair; only one opposing axis is activated.
3. **How is a green duration selected?** Current density maps to 15/30/45 seconds, with a two-second yellow transition between axes.
4. **How does route optimization work?** It evaluates simple paths using distance, density-adjusted speed and destination wait, then ranks estimated travel time.
5. **How are route choices affected by congestion?** Higher density raises the road travel-time multiplier and lowers effective speed.
6. **What is separate chaining?** Hash collisions are stored in a list per bucket; lookup is average O(1), worst-case O(n).
7. **What is Floyd cycle detection?** Two pointers moving at different speeds detect a cycle in O(n) time and O(1) auxiliary space.
8. **Where is Kadane's algorithm used?** It finds the maximum consecutive traffic-load streak in linear time.
9. **Why use AVL and Red-Black trees?** Both keep search operations O(log n) in the worst case through rotations/recoloring.
10. **Are traffic values real?** No. Counts and congestion are explicitly marked simulated; only OpenStreetMap tiles are external map data.
