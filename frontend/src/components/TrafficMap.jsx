import { useEffect, useMemo } from "react";
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";

const levelColor = { low: "#21a879", medium: "#e0a12f", high: "#e15d58" };

function FitRoute({ points }) {
  const map = useMap();
  const routeKey = points.map((point) => point.join(",")).join("|");
  useEffect(() => { if (points.length > 1) map.fitBounds(points, { padding: [38, 38], maxZoom: 15 }); }, [map, routeKey]);
  return null;
}

export default function TrafficMap({ intersections = [], selectedRoute, className = "" }) {
  const byCode = useMemo(() => new Map(intersections.map((item) => [item.code, item])), [intersections]);
  const roads = useMemo(() => {
    const seen = new Set(), output = [];
    intersections.forEach((intersection) => intersection.roads?.forEach((road) => {
      const target = byCode.get(road.to);
      if (!target) return;
      const key = [intersection.code, target.code].sort().join(":");
      if (seen.has(key)) return;
      seen.add(key);
      output.push({ key, from: intersection, to: target, road, color: levelColor[target.trafficLevel] || levelColor.low });
    }));
    return output;
  }, [intersections, byCode]);
  const routePoints = useMemo(() => (selectedRoute?.path || []).map((code) => byCode.get(code)).filter(Boolean).map((item) => [item.location.lat, item.location.lng]), [selectedRoute, byCode]);

  return <div className={`map-frame ${className}`}>
    <MapContainer center={[12.9716, 77.5946]} zoom={14} scrollWheelZoom className="leaflet-map">
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {roads.map(({ key, from, to, road, color }) => <Polyline key={key} positions={[[from.location.lat, from.location.lng], [to.location.lat, to.location.lng]]} pathOptions={{ color, weight: 5, opacity: .76 }}>
        <Popup><strong>{road.name}</strong><br />{from.code} → {to.code}<br />{road.distanceKm} km · {to.trafficLevel} traffic</Popup>
      </Polyline>)}
      {routePoints.length > 1 && <><FitRoute points={routePoints} /><Polyline positions={routePoints} pathOptions={{ color: "#5667e8", weight: 8, opacity: .9, dashArray: "10 8" }} /></>}
      {intersections.map((intersection) => <CircleMarker key={intersection.code} center={[intersection.location.lat, intersection.location.lng]} radius={9 + Math.min(7, intersection.vehicleCount / 140)} pathOptions={{ color: "#fff", weight: 2, fillColor: levelColor[intersection.trafficLevel] || levelColor.low, fillOpacity: .96 }}>
        <Popup><div className="map-popup"><strong>{intersection.name}</strong><span>{intersection.vehicleCount} vehicles · {intersection.trafficLevel} traffic</span><span>Average wait {intersection.averageWaitSeconds}s</span><b>{intersection.code}</b></div></Popup>
      </CircleMarker>)}
    </MapContainer>
    <div className="map-legend"><span><i className="legend-low" />Low</span><span><i className="legend-medium" />Moderate</span><span><i className="legend-high" />Heavy</span></div>
    <div className="map-source"><span className="pulse-dot" />SIMULATED TRAFFIC · OpenStreetMap</div>
  </div>;
}
