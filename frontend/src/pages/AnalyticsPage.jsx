import { Activity, ArrowUpRight, CarFront, Timer } from "lucide-react";
import {
  Area, AreaChart, Bar, CartesianGrid, Cell, ComposedChart, Legend,
  Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis
} from "recharts";

const colors = { low: "#20a879", medium: "#e1a12f", high: "#e26560" };

function Stat({ icon: Icon, label, value, note, tone }) {
  return <article className="stat-card"><span className={`stat-icon stat-${tone}`}><Icon size={18} /></span><div className="stat-text"><span>{label}</span><strong>{value}</strong><small>{note}</small></div></article>;
}
function Panel({ title, subtitle, children, className = "" }) {
  return <section className={`panel ${className}`}><div className="panel-heading"><div><h2>{title}</h2><p>{subtitle}</p></div></div>{children}</section>;
}
function Empty({ title, detail }) {
  return <div className="empty"><span><Activity size={19} /></span><strong>{title}</strong><small>{detail}</small></div>;
}
function compactNumber(value = 0) { return new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(value); }

export default function AnalyticsPage({ analytics }) {
  const hourly = (analytics?.hourly ?? []).filter((item) => item.samples);
  return <>
    <div className="page-heading"><div><div className="eyebrow">PERFORMANCE INSIGHTS</div><h1>Traffic analytics</h1><p>Hourly flow, congestion levels and vehicle fleet composition.</p></div></div>
    <section className="stats-grid analytics-stats"><Stat icon={Timer} label="Average wait" value={`${analytics?.averageWaitSeconds ?? 0}s`} note="Across latest traffic records" tone="amber" /><Stat icon={Activity} label="Traffic samples" value={compactNumber(analytics?.samples)} note="Last 7 days" tone="blue" /><Stat icon={ArrowUpRight} label="Peak hour" value={analytics?.peakHour ?? "—"} note="Highest average vehicle count" tone="red" /><Stat icon={CarFront} label="Vehicle types" value={analytics?.categories?.length ?? 0} note="Categories in the fleet" tone="green" /></section>
    <div className="analytics-grid">
      <Panel title="Hourly traffic profile" subtitle="Simulated vehicle count and wait time by hour" className="chart-panel"><div className="chart-area">{hourly.length ? <ResponsiveContainer width="100%" height="100%"><ComposedChart data={hourly} margin={{ left: -12, right: 12, top: 10, bottom: 0 }}><CartesianGrid stroke="#edf0f5" vertical={false} /><XAxis dataKey="hour" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#9199a8" }} /><YAxis yAxisId="left" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#9199a8" }} /><YAxis yAxisId="right" orientation="right" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#9199a8" }} /><Tooltip /><Legend /><Bar yAxisId="left" dataKey="averageVehicles" name="Avg. vehicles" fill="#6273e9" radius={[4, 4, 0, 0]} /><Line yAxisId="right" type="monotone" dataKey="averageWaitSeconds" name="Avg. wait (s)" stroke="#e4a337" strokeWidth={2} dot={false} /></ComposedChart></ResponsiveContainer> : <Empty title="Collecting hourly samples" detail="Analytics update as the simulator records traffic." />}</div></Panel>
      <Panel title="Congestion analysis" subtitle="Recorded samples grouped by traffic density"><div className="donut-container">{analytics?.congestion && Object.values(analytics.congestion).some(Boolean) ? <><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={Object.entries(analytics.congestion).map(([name, value]) => ({ name, value }))} dataKey="value" nameKey="name" innerRadius={62} outerRadius={88} paddingAngle={4} stroke="none">{Object.entries(analytics.congestion).map(([name], index) => <Cell key={name} fill={[colors.low, colors.medium, colors.high][index]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer><div className="donut-label"><strong>{analytics.samples}</strong><small>SAMPLES</small></div></> : <Empty title="No congestion samples" detail="The density distribution appears as records arrive." />}</div><div className="congestion-legend">{Object.entries(analytics?.congestion ?? {}).map(([name, value]) => <span key={name}><i style={{ backgroundColor: colors[name] }} />{name}<strong>{value}</strong></span>)}</div></Panel>
    </div>
    <Panel title="Daily volume" subtitle="Total observations summarized by day"><div className="chart-area daily-chart">{analytics?.daily?.length ? <ResponsiveContainer width="100%" height="100%"><AreaChart data={analytics.daily} margin={{ left: -12, right: 12, top: 10, bottom: 0 }}><defs><linearGradient id="dailyTraffic" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2ca982" stopOpacity={.2} /><stop offset="100%" stopColor="#2ca982" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#edf0f5" vertical={false} /><XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#9199a8" }} /><YAxis tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#9199a8" }} /><Tooltip /><Area type="monotone" dataKey="averageVehicles" name="Avg vehicles/sample" stroke="#27a879" fill="url(#dailyTraffic)" strokeWidth={2} /></AreaChart></ResponsiveContainer> : <Empty title="No daily summary yet" detail="The daily report will appear after the first samples." />}</div></Panel>
  </>;
}
