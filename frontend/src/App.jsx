import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import {
  Activity, ArrowDown, ArrowRight, ArrowUpRight, Ambulance, CarFront,
  Check, Clock3, GitBranch, ListFilter, MapPin, Menu,
  Plus, RadioTower, RefreshCw, Search, ShieldAlert, Siren, Timer, TrafficCone, X
} from "lucide-react";
import Sidebar from "./components/Sidebar.jsx";
import TrafficMap from "./components/TrafficMap.jsx";
import { api, compactNumber, formatDate, formatTime, SOCKET_URL } from "./services/api.js";

const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage.jsx"));
const pageMeta = {
  dashboard: ["CONTROL CENTRE", "Traffic overview", "A live snapshot of your connected intersections."],
  map: ["NETWORK MONITOR", "Live traffic map", "Track simulated vehicle density across the road network."],
  signals: ["SIGNAL OPERATIONS", "Signal control", "Manage phases and keep crossing directions conflict-free."],
  vehicles: ["FLEET DIRECTORY", "Vehicle management", "Register vehicles and keep movement records."],
  routes: ["SMART NAVIGATION", "Route optimizer", "Compare routes and avoid the most congested roads."],
  emergencies: ["PRIORITY RESPONSE", "Emergency vehicles", "Grant safe signal priority to approaching responders."],
  analytics: ["PERFORMANCE INSIGHTS", "Traffic analytics", "Understand volume, peak periods and network delays."],
  history: ["SYSTEM ACTIVITY", "Traffic history", "Review timestamped density and waiting-time samples."],
  dsa: ["ACADEMIC LAB", "DSA demonstration", "Explore the algorithms powering real traffic operations."]
};
const densityColor = { low: "#20a879", medium: "#e1a12f", high: "#e26560" };
const emptyDashboard = { density: { low: 0, medium: 0, high: 0 }, intersections: [], recentRecords: [] };

function Toast({ item, close }) {
  if (!item) return null;
  return <div className={`toast ${item.type === "error" ? "toast-error" : ""}`} role="status"><span className="toast-icon">{item.type === "error" ? <ShieldAlert size={16} /> : <Check size={16} />}</span><span>{item.message}</span><button onClick={close} aria-label="Dismiss message"><X size={15} /></button></div>;
}

function PageHeading({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

function Stat({ icon: Icon, label, value, note, tone }) {
  return <article className="stat-card"><span className={`stat-icon stat-${tone}`}><Icon size={18} /></span><div className="stat-text"><span>{label}</span><strong>{value}</strong><small>{note}</small></div></article>;
}

function Panel({ title, subtitle, action, children, className = "" }) {
  return <section className={`panel ${className}`}><div className="panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>{children}</section>;
}

function Empty({ title, detail }) {
  return <div className="empty"><span><Activity size={19} /></span><strong>{title}</strong><small>{detail}</small></div>;
}

function DashboardPage({ dashboard, signals, intersections, navigate, source }) {
  const activeIntersection = intersections[0];
  const activeSignals = signals.filter((signal) => signal.status === "green").length;
  return <>
    <PageHeading eyebrow={`${new Date().toLocaleDateString([], { weekday: "long" }).toUpperCase()} · LIVE OPERATIONS`} title="Traffic overview" description="A real-time view of your road network. Sensor values are simulated for this demonstration." action={<span className="simulation-badge"><span className="pulse-dot" />SIMULATED FEED</span>} />
    <section className="stats-grid">
      <Stat icon={MapPin} label="Intersections" value={dashboard.totalIntersections ?? intersections.length} note="Across the demo road network" tone="blue" />
      <Stat icon={CarFront} label="Vehicles in network" value={compactNumber(dashboard.totalVehicles)} note="Estimated live vehicle count" tone="green" />
      <Stat icon={RadioTower} label="Active green signals" value={activeSignals || dashboard.activeSignals || 0} note="Non-conflicting signal heads" tone="violet" />
      <Stat icon={TrafficCone} label="Congested road links" value={dashboard.congestedRoads ?? 0} note="Roads approaching heavy traffic" tone="red" />
    </section>
    <section className="dashboard-grid">
      <Panel title="Network live view" subtitle="Traffic levels update every few seconds" action={<button className="text-link" onClick={() => navigate("map")}>Open map <ArrowRight size={14} /></button>} className="map-panel">
        <TrafficMap intersections={intersections} className="dashboard-map" />
      </Panel>
      <div className="dashboard-right">
        <Panel title="Traffic density" subtitle="Current intersections by congestion">
          <div className="density-list">{["low", "medium", "high"].map((level) => <div className="density-row" key={level}><span className="density-label"><i style={{ backgroundColor: densityColor[level] }} />{level === "medium" ? "Moderate" : level[0].toUpperCase() + level.slice(1)}</span><strong>{dashboard.density?.[level] ?? 0}<small> / {dashboard.totalIntersections ?? intersections.length}</small></strong></div>)}</div>
          <div className="wait-card"><span className="wait-icon"><Timer size={16} /></span><span><small>Average waiting time</small><strong>{dashboard.averageWaitSeconds ?? 0}<small> sec</small></strong></span><span className="wait-trend"><ArrowDown size={13} /> live</span></div>
        </Panel>
        <Panel title="Intersection status" subtitle="Signal phase at each junction" className="signal-summary">
          {intersections.slice(0, 4).map((intersection) => {
            const greens = signals.filter((item) => item.intersectionCode === intersection.code && item.status === "green");
            return <div className="signal-summary-row" key={intersection.code}><span className="signal-mini"><i className={greens.length ? "light-green" : "light-red"} /></span><span className="summary-road"><strong>{intersection.name}</strong><small>{intersection.code} · {intersection.trafficLevel} traffic</small></span><span className={`phase-chip ${greens[0]?.phase === "NS" ? "phase-ns" : "phase-ew"}`}>{greens[0]?.phase ?? "—"}</span></div>;
          })}
          <button className="full-width-link" onClick={() => navigate("signals")}>Manage signals <ArrowRight size={14} /></button>
        </Panel>
      </div>
    </section>
    <section className="bottom-grid">
      <Panel title="Traffic level breakdown" subtitle="Vehicles by intersection" action={<button className="text-link" onClick={() => navigate("analytics")}>Analytics <ArrowRight size={14} /></button>}>
        <div className="traffic-bars">{intersections.slice(0, 6).map((item) => <div className="traffic-bar-row" key={item.code}><span>{item.code}</span><div className="traffic-bar-track"><i style={{ width: `${Math.min(100, item.vehicleCount / 8)}%`, backgroundColor: densityColor[item.trafficLevel] }} /></div><strong>{item.vehicleCount}</strong></div>)}</div>
      </Panel>
      <Panel title="Recent traffic samples" subtitle="Latest simulated observations" action={<button className="text-link" onClick={() => navigate("history")}>All history <ArrowRight size={14} /></button>}>
        <div className="recent-list">{(dashboard.recentRecords ?? []).slice(0, 4).map((record) => <div className="recent-row" key={record._id}><span className="recent-color" style={{ backgroundColor: densityColor[record.density] }} /><span className="recent-road"><strong>{record.intersectionCode} · {record.roadName}</strong><small>{formatTime(record.recordedAt)} · {record.vehicleCount} vehicles</small></span><span className={`density-pill density-${record.density}`}>{record.density}</span></div>)}{!dashboard.recentRecords?.length && <Empty title="Waiting for traffic samples" detail="The simulator will populate observations shortly." />}</div>
      </Panel>
    </section>
  </>;
}

function MapPage({ intersections, selectedRoute }) {
  return <><PageHeading eyebrow="NETWORK MONITOR" title="Live traffic map" description="Traffic density and road conditions over OpenStreetMap tiles." action={<span className="simulation-badge"><span className="pulse-dot" />SIMULATION ACTIVE</span>} />
    <div className="map-page-info"><span><i className="legend-low" />Low traffic</span><span><i className="legend-medium" />Moderate traffic</span><span><i className="legend-high" />Heavy traffic</span><span className="map-disclaimer">Demo coordinates are illustrative · no physical sensor data</span></div>
    <TrafficMap intersections={intersections} selectedRoute={selectedRoute} className="full-map" />
    <div className="intersection-cards">{intersections.map((intersection) => <article className="intersection-card" key={intersection.code}><div><span className="intersection-code">{intersection.code}</span><span className={`density-pill density-${intersection.trafficLevel}`}>{intersection.trafficLevel}</span></div><strong>{intersection.name}</strong><small>{intersection.vehicleCount} vehicles · {intersection.averageWaitSeconds}s average wait</small></article>)}</div>
  </>;
}

function SignalPage({ intersections, signals, action }) {
  const [selected, setSelected] = useState("");
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!selected && intersections[0]) setSelected(intersections[0].code); }, [intersections, selected]);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const currentSignals = signals.filter((signal) => signal.intersectionCode === selected);
  const active = currentSignals.find((signal) => signal.status === "green");
  const seconds = active?.phaseEndsAt ? Math.max(0, Math.ceil((new Date(active.phaseEndsAt).getTime() - now) / 1000)) : 0;
  const intersection = intersections.find((item) => item.code === selected);
  return <><PageHeading eyebrow="SIGNAL OPERATIONS" title="Signal control" description="Set a phase manually or allow the traffic-aware cycle to run automatically." />
    <div className="signal-layout"><Panel title="Intersection controller" subtitle="Opposing directions are coupled; crossing traffic is never green simultaneously." className="controller-panel">
      <div className="controller-toolbar"><label className="select-field"><span>Select intersection</span><select value={selected} onChange={(event) => setSelected(event.target.value)}>{intersections.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.name}</option>)}</select></label><span className="auto-cycle"><span className="pulse-dot" />AUTO CYCLE</span></div>
      {intersection && <div className="intersection-controller"><div className="intersection-center"><strong>{intersection.code}</strong><small>{intersection.trafficLevel} load</small></div>
        {["north", "south", "east", "west"].map((direction) => {
          const signal = currentSignals.find((item) => item.direction === direction);
          return <div key={direction} className={`direction-signal direction-${direction}`}><span className="direction-label">{direction}</span><span className={`signal-light light-${signal?.status ?? "red"}`} /><span className="signal-caption">{signal?.status ?? "unknown"}</span></div>;
        })}
      </div>}
      <div className="phase-timer"><span><Clock3 size={16} />Current phase</span><strong>{active?.phase === "NS" ? "North ↕ South" : active?.phase === "EW" ? "East ↔ West" : "All red"} <small>{seconds}s</small></strong></div>
      {active?.emergencyPriority && <div className="emergency-alert"><Siren size={15} />Emergency priority active for {active.direction}</div>}
      <div className="signal-actions"><button className="button button-outline" onClick={() => action(`/signals/${selected}/phase`, { phase: "NS" })} disabled={!selected}>North / South green</button><button className="button button-outline" onClick={() => action(`/signals/${selected}/phase`, { phase: "EW" })} disabled={!selected}>East / West green</button><button className="button button-primary" onClick={() => action(`/signals/${selected}/advance`, {})} disabled={!selected}>Advance phase <ArrowRight size={15} /></button><button className="button button-quiet" onClick={() => action(`/signals/${selected}/undo`, {})} disabled={!selected}>Undo last change</button></div>
    </Panel>
    <Panel title="Signal timings" subtitle="Green phase duration adapts to measured density"><div className="timing-list">{Object.entries({ low: 15, medium: 30, high: 45 }).map(([level, duration]) => <div key={level} className="timing-row"><span className={`density-pill density-${level}`}>{level}</span><div className="timing-track"><i style={{ width: `${duration / 45 * 100}%` }} /></div><strong>{duration}<small> sec</small></strong></div>)}</div><div className="signal-safety"><ShieldAlert size={16} /><span><strong>Conflict prevention enabled</strong><small>Controller turns all heads red before activating the next phase.</small></span></div></Panel></div>
  </>;
}

function VehiclePage({ vehicles, onRegister, onAction, notify }) {
  const [query, setQuery] = useState("");
  const [form, setForm] = useState({ registration: "", category: "car", ownerName: "", color: "" });
  const filtered = vehicles.filter((vehicle) => [vehicle.registration, vehicle.category, vehicle.ownerName].some((value) => String(value).toLowerCase().includes(query.toLowerCase())));
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const submit = async (event) => { event.preventDefault(); const ok = await onRegister(form); if (ok) setForm({ registration: "", category: "car", ownerName: "", color: "" }); };
  const addMovement = async (vehicle) => {
    const intersectionCode = window.prompt(`Intersection code for ${vehicle.registration} (e.g. CTR):`, vehicle.movements?.at(-1)?.intersectionCode || "CTR");
    if (!intersectionCode) return;
    const direction = window.prompt("Approach direction (north, south, east, west):", "north");
    if (!direction) return;
    await onAction(`/vehicles/${vehicle._id}/movements`, { intersectionCode, direction });
    notify(`Movement logged for ${vehicle.registration}.`);
  };
  return <><PageHeading eyebrow="FLEET DIRECTORY" title="Vehicle management" description="Register vehicles, search the fleet and maintain movement histories." />
    <div className="vehicle-layout"><Panel title="Register vehicle" subtitle="Vehicle registration numbers are unique."><form className="vehicle-form" onSubmit={submit}><label>Registration number<input required minLength={4} maxLength={15} name="registration" value={form.registration} onChange={change} placeholder="KA 01 AB 1234" /></label><label>Category<select name="category" value={form.category} onChange={change}><option value="car">Car</option><option value="motorcycle">Motorcycle</option><option value="bus">Bus</option><option value="truck">Truck</option><option value="emergency">Emergency</option></select></label><label>Owner name<input required minLength={2} maxLength={80} name="ownerName" value={form.ownerName} onChange={change} placeholder="Vehicle owner" /></label><label>Color<input name="color" value={form.color} onChange={change} placeholder="Optional" /></label><button className="button button-primary form-submit"><Plus size={15} /> Add vehicle</button></form></Panel>
      <Panel title="Fleet records" subtitle={`${filtered.length} registered vehicles`} action={<label className="table-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search vehicles" /></label>} className="vehicle-table-panel"><div className="table-wrap"><table><thead><tr><th>REGISTRATION</th><th>CATEGORY</th><th>OWNER</th><th>MOVEMENTS</th><th /></tr></thead><tbody>{filtered.map((vehicle) => <tr key={vehicle._id}><td><strong className="reg-plate">{vehicle.registration}</strong></td><td><span className="type-tag">{vehicle.category}</span></td><td>{vehicle.ownerName}</td><td>{vehicle.movements?.length ?? 0} records</td><td><button className="table-action" onClick={() => addMovement(vehicle)}>Log movement</button></td></tr>)}</tbody></table>{!filtered.length && <Empty title="No vehicles match" detail="Register a vehicle or adjust your search." />}</div></Panel></div>
  </>;
}

function RoutesPage({ intersections, result, setResult, setSelectedRoute, notify }) {
  const [source, setSource] = useState("");
  const [destination, setDestination] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  useEffect(() => { if (!source && intersections[0]) setSource(intersections[0].code); if (!destination && intersections[1]) setDestination(intersections[1].code); }, [intersections, source, destination]);
  const optimize = async (event) => { event.preventDefault(); setBusy(true); try { const data = await api("/routes/optimize", { method: "POST", body: { source, destination } }); setResult(data); setSelectedIndex(0); setSelectedRoute(data.alternatives[0]); notify("Routes recalculated using current traffic density."); } catch (error) { notify(error.message, "error"); } finally { setBusy(false); } };
  return <><PageHeading eyebrow="SMART NAVIGATION" title="Route optimizer" description="Dijkstra-style path scoring weighs distance, current density and waiting time." />
    <Panel title="Plan a journey" subtitle="Route times update with the live simulated traffic feed." className="route-plan"><form className="route-form" onSubmit={optimize}><label>Start intersection<select value={source} onChange={(event) => setSource(event.target.value)}>{intersections.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.name}</option>)}</select></label><button type="button" className="swap-route" title="Swap origin and destination" onClick={() => { setSource(destination); setDestination(source); }}><ArrowRight size={17} /></button><label>Destination<select value={destination} onChange={(event) => setDestination(event.target.value)}>{intersections.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.name}</option>)}</select></label><button className="button button-primary" disabled={busy || !source || !destination}>{busy ? "Calculating…" : "Find best route"}<GitBranch size={16} /></button></form></Panel>
    <div className="route-results-grid"><div className="route-results">{result?.alternatives?.length ? result.alternatives.map((route, index) => <button key={`${route.path.join("-")}-${index}`} className={`route-card ${index === 0 ? "route-recommended" : ""} ${selectedIndex === index ? "route-selected" : ""}`} onClick={() => { setSelectedIndex(index); setSelectedRoute(route); }}><div className="route-card-top"><span className={`route-rank ${index === 0 ? "rank-best" : ""}`}>{index === 0 ? "RECOMMENDED" : `OPTION ${index + 1}`}</span><strong>{route.estimatedMinutes} <small>min</small></strong></div><div className="route-path">{route.path.map((code, pointIndex) => <span key={code}>{pointIndex > 0 && <i />}<b>{code}</b></span>)}</div><div className="route-meta"><span>{route.distanceKm} km</span><span>Traffic factor {route.congestion?.toFixed?.(1) ?? "1.0"}×</span>{index === 0 && <span className="saved-badge"><Check size={12} /> Fastest</span>}</div></button>) : <div className="route-empty"><GitBranch size={25} /><strong>Choose a route to get started</strong><span>We’ll compare available roads and rank them by ETA.</span></div>}</div><div className="route-map-panel"><TrafficMap intersections={intersections} selectedRoute={selectedRoute} className="route-map" /><div className="route-map-caption"><span><span className="route-line-key" />Selected route</span><small>Estimated time includes density and average junction waits.</small></div></div></div>
  </>;
}

function EmergencyPage({ intersections, emergencies, onRegister, onClear, notify }) {
  const [form, setForm] = useState({ registration: "", type: "ambulance", intersectionCode: "", direction: "north" });
  useEffect(() => { if (!form.intersectionCode && intersections[0]) setForm((current) => ({ ...current, intersectionCode: intersections[0].code })); }, [intersections, form.intersectionCode]);
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const submit = async (event) => { event.preventDefault(); const ok = await onRegister(form); if (ok) setForm((current) => ({ ...current, registration: "" })); };
  return <><PageHeading eyebrow="PRIORITY RESPONSE" title="Emergency vehicles" description="Request a safe signal phase for approaching ambulances, fire engines and police." action={<span className="emergency-count"><Siren size={15} />{emergencies.filter((item) => item.status === "priority-active").length} active response</span>} />
    <div className="emergency-layout"><Panel title="Request signal priority" subtitle="The controller grants green only to the approach and its opposing direction."><form className="emergency-form" onSubmit={submit}><label>Vehicle registration<input required minLength={4} maxLength={15} name="registration" value={form.registration} onChange={change} placeholder="EMR 01 1234" /></label><label>Emergency type<select name="type" value={form.type} onChange={change}><option value="ambulance">Ambulance</option><option value="fire-engine">Fire engine</option><option value="police">Police</option></select></label><label>Approaching intersection<select name="intersectionCode" value={form.intersectionCode} onChange={change}>{intersections.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.name}</option>)}</select></label><label>Approach direction<select name="direction" value={form.direction} onChange={change}><option value="north">North</option><option value="south">South</option><option value="east">East</option><option value="west">West</option></select></label><button className="button button-emergency"><Siren size={15} /> Grant emergency priority</button></form><div className="emergency-safety"><ShieldAlert size={16} /><span>Emergency priority is logged and times out automatically. North/South and East/West opposing pairs are synchronized.</span></div></Panel>
      <Panel title="Response activity" subtitle="Priority requests and clearance status" className="emergency-activity">{emergencies.map((item) => <div className="emergency-row" key={item._id}><span className={`emergency-icon ${item.status === "priority-active" ? "emergency-live" : ""}`}><Ambulance size={17} /></span><span className="emergency-info"><strong>{item.registration} · {item.type.replace("-", " ")}</strong><small>{item.intersectionCode} · approaching from {item.direction} · {formatDate(item.requestedAt)}</small></span><span className={`emergency-status status-${item.status}`}>{item.status.replace("-", " ")}</span>{item.status !== "cleared" && <button className="table-action" onClick={() => onClear(item._id)}>Clear</button>}</div>)}{!emergencies.length && <Empty title="No emergency requests" detail="New requests appear here when priority is granted." />}</Panel></div>
  </>;
}

function HistoryPage({ records }) {
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("all");
  const filtered = records.filter((record) => (level === "all" || record.density === level) && `${record.intersectionCode} ${record.roadName} ${record.direction} ${record.density}`.toLowerCase().includes(query.toLowerCase()));
  return <><PageHeading eyebrow="SYSTEM ACTIVITY" title="Traffic history" description="Timestamped density, count and waiting-time observations." action={<span className="history-source"><span className="pulse-dot" />SIMULATED DATA</span>} />
    <Panel title="Traffic records" subtitle={`${filtered.length} of ${records.length} samples`} action={<div className="history-controls"><label className="table-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search road or junction" /></label><label className="filter-select"><ListFilter size={14} /><select value={level} onChange={(event) => setLevel(event.target.value)}><option value="all">All levels</option><option value="low">Low</option><option value="medium">Moderate</option><option value="high">Heavy</option></select></label></div>} className="history-panel"><div className="table-wrap"><table><thead><tr><th>TIME</th><th>INTERSECTION / ROAD</th><th>DIRECTION</th><th>VEHICLES</th><th>WAIT</th><th>DENSITY</th><th>SOURCE</th></tr></thead><tbody>{filtered.map((record) => <tr key={record._id}><td>{formatDate(record.recordedAt)}</td><td><strong>{record.intersectionCode} · {record.roadName}</strong></td><td className="capitalize">{record.direction}</td><td>{record.vehicleCount}</td><td>{record.waitingTimeSeconds}s</td><td><span className={`density-pill density-${record.density}`}>{record.density}</span></td><td><span className="source-tag">{record.source}</span></td></tr>)}</tbody></table>{!filtered.length && <Empty title="No matching traffic records" detail="Try changing the filters or wait for fresh samples." />}</div></Panel>
  </>;
}

function DsaPage({ demo }) {
  const modules = demo?.modules;
  const cards = [
    ["01", "Hashing · windows · two pointers", "Separate chaining for registration lookups; sliding-window recent samples; merge sorted records with two pointers; Kadane maximum traffic streak.", `${modules?.hashing.averageLookup ?? "O(1)"} lookup · ${modules?.analytics.recentWindow ?? 0} recent samples`],
    ["02", "Linked lists", "Singly linked vehicle/history records, doubly linked traffic history, and circular signal-phase rotation.", `${modules?.linkedLists.vehicles ?? 0} record nodes · NS ↔ EW rotation`],
    ["03", "Linked-list algorithms", "Reverse a list, detect cycles with Floyd's algorithm, merge traffic records and find shared observations.", `${modules?.listAlgorithms.merged ?? 0} merged · cycle ${modules?.listAlgorithms.cycleDetected ? "found" : "not found"}`],
    ["04", "Stacks", "Linked stack with push/pop/peek, undo for signal changes, and receipt/condition parentheses validation.", `Linked stack · signal undo is available in control`],
    ["05", "Monotonic stack · queues", "Next greater/smaller density, signal waiting FIFO queue, stack using queues and queue using stacks.", `${modules?.analytics.nextHigher ?? 0} next-greater · ${modules?.analytics.nextLower ?? 0} next-smaller`],
    ["06", "Binary trees", "Road-intersection hierarchy traversed inorder, preorder, postorder and level-order.", `${modules?.trees.hierarchy.levelOrder?.length ?? 0} nodes in network hierarchy`],
    ["07", "Binary search trees", "Insert, find, delete, validate ordering, and compute top and right views.", `BST valid: ${modules?.trees.bstValid === false ? "no" : "yes"} · search lookup active`],
    ["08", "AVL · Red-Black trees", "AVL insertion with single/double rotations; Red-Black insertion, recoloring, rotations and deletion.", `AVL height ${modules?.trees.balancedTreeHeights.avl ?? 0} · RB height ${modules?.trees.balancedTreeHeights.redBlack ?? 0}`],
    ["09", "Min · Max heaps", "Min-heap prioritizes the shortest waits; max-heap surfaces the most congested intersection.", `Min wait ${modules?.heaps.minimumWait ?? 0}s · max load ${modules?.heaps.maximumTraffic ?? 0}`],
    ["10", "Priority queue · heap sort", "Emergency requests use a priority heap; heap sort orders traffic history by timestamp.", `${modules?.heaps.heapSortedRecords ?? 0} traffic records heap-sorted`]
  ];
  return <><PageHeading eyebrow="ALGORITHMS IN ACTION" title="DSA demonstration" description="Ten syllabus modules connected to live traffic and signal-control concepts." action={<span className="simulation-badge"><Activity size={14} />LIVE DATA</span>} />
    <div className="dsa-note"><Activity size={18} /><div><strong>Executable structures, not static diagrams</strong><p>These are implemented in the backend data-structure module. Their input comes from current intersections and persisted simulated traffic records.</p></div></div>
    <div className="dsa-grid">{cards.map(([number, title, description, result]) => <article className="dsa-card" key={number}><div className="dsa-card-top"><span>{number}</span><ArrowUpRight size={15} /></div><h2>{title}</h2><p>{description}</p><div className="dsa-result"><span className="pulse-dot" />{result}</div></article>)}</div>
  </>;
}

export default function App() {
  const [page, setPage] = useState("dashboard");
  const [dashboard, setDashboard] = useState(emptyDashboard);
  const [intersections, setIntersections] = useState([]);
  const [signals, setSignals] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [records, setRecords] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [emergencies, setEmergencies] = useState([]);
  const [demo, setDemo] = useState(null);
  const [routeResult, setRouteResult] = useState(null);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);

  const notify = useCallback((message, type = "success") => { setToast({ message, type }); window.setTimeout(() => setToast(null), 4200); }, []);
  const refresh = useCallback(async () => {
    const [dashboardData, intersectionData, signalData, vehicleData, recordData, analyticsData, emergencyData, dsaData] = await Promise.all([
      api("/dashboard"), api("/intersections"), api("/signals"), api("/vehicles"), api("/records?limit=250"), api("/analytics"), api("/emergencies"), api("/dsa")
    ]);
    setDashboard(dashboardData); setIntersections(intersectionData.intersections); setSignals(signalData.signals);
    setVehicles(vehicleData.vehicles); setRecords(recordData.records); setAnalytics(analyticsData);
    setEmergencies(emergencyData.emergencies); setDemo(dsaData);
  }, []);

  useEffect(() => {
    refresh().catch((error) => notify(error.message, "error")).finally(() => setLoading(false));
    if (!SOCKET_URL) return;
    const socket = io(SOCKET_URL, { reconnectionAttempts: 6, timeout: 5000 });
    socket.on("traffic:update", ({ intersections: latest }) => { setIntersections(latest); });
    socket.on("dashboard:update", (summary) => setDashboard((current) => ({ ...current, ...summary })));
    socket.on("signals:update", (update) => { if (update.signals) setSignals((current) => [...current.filter((signal) => signal.intersectionCode !== update.intersectionCode), ...update.signals]); });
    socket.on("vehicles:update", ({ vehicle }) => setVehicles((current) => [vehicle, ...current.filter((item) => item._id !== vehicle._id)]));
    socket.on("system:status", ({ message }) => notify(message));
    socket.on("connect_error", () => notify("Live traffic stream disconnected; reconnecting…", "error"));
    return () => socket.disconnect();
  }, [refresh, notify]);

  const request = useCallback(async (path, body = {}, method = "POST") => {
    try {
      const data = await api(path, { method, body });
      notify(data.message || "Changes saved.");
      await refresh();
      return data;
    } catch (error) { notify(error.message, "error"); return null; }
  }, [notify, refresh]);
  const registerVehicle = async (body) => { const data = await request("/vehicles", body); return Boolean(data); };
  const registerEmergency = async (body) => { const data = await request("/emergencies", body); return Boolean(data); };
  const clearEmergency = async (id) => request(`/emergencies/${id}/clear`, {});
  const navigate = (next) => { setPage(next); setMenuOpen(false); };
  const heading = pageMeta[page] ?? pageMeta.dashboard;

  const content = useMemo(() => {
    if (loading) return <div className="loading-state"><RefreshCw size={20} className="spin" />Connecting to traffic services…</div>;
    switch (page) {
      case "map": return <MapPage intersections={intersections} selectedRoute={selectedRoute} />;
      case "signals": return <SignalPage intersections={intersections} signals={signals} action={async (path, body) => request(path, body)} />;
      case "vehicles": return <VehiclePage vehicles={vehicles} onRegister={registerVehicle} onAction={(path, body) => request(path, body)} notify={notify} />;
      case "routes": return <RoutesPage intersections={intersections} result={routeResult} setResult={setRouteResult} setSelectedRoute={setSelectedRoute} notify={notify} />;
      case "emergencies": return <EmergencyPage intersections={intersections} emergencies={emergencies} onRegister={registerEmergency} onClear={clearEmergency} />;
      case "analytics": return <Suspense fallback={<div className="loading-state"><RefreshCw size={18} className="spin" />Loading reports…</div>}><AnalyticsPage analytics={analytics} /></Suspense>;
      case "history": return <HistoryPage records={records} />;
      case "dsa": return <DsaPage demo={demo} />;
      default: return <DashboardPage dashboard={dashboard} signals={signals} intersections={intersections} navigate={navigate} />;
    }
  }, [page, loading, dashboard, intersections, signals, vehicles, routeResult, selectedRoute, emergencies, analytics, records, demo, request, notify]);

  return <div className="app-shell min-h-screen">
    <Sidebar page={page} navigate={navigate} open={menuOpen} onClose={() => setMenuOpen(false)} />
    <main className="main-area"><header className="topbar"><div className="topbar-left"><button className="icon-btn mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu size={19} /></button><div className="breadcrumbs">FlowState <span>/</span> <strong>{heading[1]}</strong></div></div><div className="topbar-right"><span className="topbar-simulation"><span className="pulse-dot" />SIMULATED</span><span className="top-separator" /><span className="topbar-clock">{new Date().toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}</span><span className="user-avatar">TM</span></div></header>
      <div className="page-content">{content}<footer className="app-footer"><span>FlowState Traffic Optimization · B.Tech demonstration project</span><span><span className="pulse-dot" />Simulation connected <span className="footer-dot">·</span> v1.0</span></footer></div>
    </main>
    <Toast item={toast} close={() => setToast(null)} />
  </div>;
}
