import {
  Activity, Ambulance, BarChart3, CarFront, Clock3, Gauge, GitBranch,
  LayoutDashboard, Map, Menu, RadioTower, X
} from "lucide-react";

const items = [
  ["dashboard", "Overview", LayoutDashboard],
  ["map", "Live traffic map", Map],
  ["signals", "Signal control", RadioTower],
  ["vehicles", "Vehicles", CarFront],
  ["routes", "Route optimizer", GitBranch],
  ["emergencies", "Emergency response", Ambulance],
  ["analytics", "Traffic analytics", BarChart3],
  ["history", "Traffic history", Clock3],
  ["dsa", "DSA laboratory", Activity]
];

export default function Sidebar({ page, navigate, open, onClose }) {
  return <>
    {open && <button className="mobile-backdrop" onClick={onClose} aria-label="Close navigation" />}
    <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
      <div className="brand"><div className="brand-icon"><Gauge size={21} /></div><div><strong>flowstate</strong><span>TRAFFIC INTELLIGENCE</span></div><button className="icon-btn mobile-close" onClick={onClose} aria-label="Close menu"><X size={18} /></button></div>
      <div className="side-label">OPERATIONS</div>
      <nav className="nav-items" aria-label="Main navigation">
        {items.map(([id, label, Icon]) => <button key={id} onClick={() => navigate(id)} className={`nav-item ${page === id ? "nav-active" : ""}`}><Icon size={17} /><span>{label}</span>{id === "map" && <span className="live-tag">LIVE</span>}</button>)}
      </nav>
      <div className="side-bottom"><span className="sim-dot" /><div><strong>Simulation online</strong><small>Sensor-free demo feed</small></div><span className="side-check">●</span></div>
    </aside>
  </>;
}
