import { useState, useEffect, useCallback } from "react";

const AOC_OPTIONS = ["AK", "FD", "QZ", "Z2", "D7", "KT"];
const AC_TYPES = ["A320", "A320neo", "A321", "A321neo", "A321XLR", "ATR72", "B737"];
const WEATHER = ["Clear", "Overcast", "Rain", "Heavy Rain", "Hot/Humid", "Windy"];

const CARGO_TYPES = [
  { id: "perishable",  label: "Perishable",        icon: "🧊", color: "#06b6d4" },
  { id: "small",       label: "Small Pieces",       icon: "📦", color: "#a78bfa" },
  { id: "heavy",       label: "Heavy Pieces",       icon: "🏗️", color: "#f59e0b" },
  { id: "oversized",   label: "Oversized Cargo",    icon: "📐", color: "#f43f5e" },
  { id: "hr",          label: "Human Remains",      icon: "🕊️", color: "#94a3b8" },
  { id: "dg",          label: "Dangerous Goods",    icon: "⚠️", color: "#ef4444" },
  { id: "mixed",       label: "Mixed Cargo",         icon: "🗂️", color: "#e879f9" },
];

const STUDY_TYPES = [
  { id: "turnaround", label: "TURNAROUND", sub: "Ground time < 60 min", icon: "🔄", color: "#f97316" },
  { id: "inbound_only", label: "INBOUND ONLY", sub: "Long layover > 60 min before next departure", icon: "🛬", color: "#3b82f6" },
  { id: "outbound_only", label: "OUTBOUND ONLY", sub: "Ground time > 60 min · Base / morning wave", icon: "🛫", color: "#10b981" },
];

const OUTBOUND_EVENTS = [
  { id: "ob_bags_arrive", label: "First Bag/Cargo at Bay", hold: null, phase: "Pre-Loading" },
  { id: "ob_door_open_fwd", label: "FWD Hold Door Opened", hold: "FWD", phase: "Pre-Loading" },
  { id: "ob_door_open_aft", label: "AFT Hold Door Opened", hold: "AFT", phase: "Pre-Loading" },
  { id: "ob_team_fwd", label: "FWD Team at Bay", hold: "FWD", phase: "Pre-Loading" },
  { id: "ob_team_aft", label: "AFT Team at Bay", hold: "AFT", phase: "Pre-Loading" },
  { id: "ob_equip_positioned", label: "Loading Equipment Positioned", hold: null, phase: "Pre-Loading" },
  { id: "ob_load_start_fwd", label: "First Bag Loaded — FWD", hold: "FWD", phase: "Loading" },
  { id: "ob_load_start_aft", label: "First Bag Loaded — AFT", hold: "AFT", phase: "Loading" },
  { id: "ob_load_end_fwd", label: "Last Bag Loaded — FWD", hold: "FWD", phase: "Loading" },
  { id: "ob_load_end_aft", label: "Last Bag Loaded — AFT", hold: "AFT", phase: "Loading" },
  { id: "ob_door_close_fwd", label: "FWD Hold Door Closed", hold: "FWD", phase: "Post-Loading" },
  { id: "ob_door_close_aft", label: "AFT Hold Door Closed", hold: "AFT", phase: "Post-Loading" },
  { id: "ob_loadsheet", label: "Load Sheet Issued", hold: null, phase: "Post-Loading" },
  { id: "ob_wb_confirm", label: "W&B Confirmed", hold: null, phase: "Post-Loading" },
  { id: "ob_supervisor_signoff", label: "Supervisor Sign-Off / Aircraft Released", hold: null, phase: "Post-Loading" },
];

const INBOUND_EVENTS = [
  { id: "ib_on_chocks", label: "Aircraft On-Chocks (ACGT)", hold: null, phase: "Arrival" },
  { id: "ib_team_fwd", label: "FWD Team at Bay", hold: "FWD", phase: "Arrival" },
  { id: "ib_team_aft", label: "AFT Team at Bay", hold: "AFT", phase: "Arrival" },
  { id: "ib_door_open_fwd", label: "FWD Hold Door Opened", hold: "FWD", phase: "Arrival" },
  { id: "ib_door_open_aft", label: "AFT Hold Door Opened", hold: "AFT", phase: "Arrival" },
  { id: "ib_offload_start_fwd", label: "Offload Start — FWD", hold: "FWD", phase: "Offloading" },
  { id: "ib_offload_start_aft", label: "Offload Start — AFT", hold: "AFT", phase: "Offloading" },
  { id: "ib_offload_end_fwd", label: "Offload Complete — FWD", hold: "FWD", phase: "Offloading" },
  { id: "ib_offload_end_aft", label: "Offload Complete — AFT", hold: "AFT", phase: "Offloading" },
  { id: "ib_last_bag_bay", label: "Last Bag Leaves Aircraft Side", hold: null, phase: "Transfer" },
  { id: "ib_first_bag_belt", label: "First Bag on Reclaim Belt", hold: null, phase: "Transfer" },
  { id: "ib_delivery_complete", label: "All Bags Delivered / Staged", hold: null, phase: "Transfer" },
];

const PHASE_COLORS = {
  "Pre-Loading": "#f59e0b", "Loading": "#10b981", "Post-Loading": "#3b82f6",
  "Arrival": "#f59e0b", "Offloading": "#ef4444", "Transfer": "#8b5cf6",
};

function fmt(ts) {
  if (!ts) return "--:--:--";
  return new Date(ts).toLocaleTimeString("en-MY", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
}
function diffMin(a, b) {
  if (!a || !b) return null;
  return ((b - a) / 60000).toFixed(1);
}

// Convert a timestamp (ms) to HH:MM string for time input
function tsToTimeInput(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  return d.toTimeString().slice(0, 5); // "HH:MM"
}
// Convert HH:MM string + today's date back to ms timestamp
function timeInputToTs(val) {
  if (!val) return null;
  const [h, m] = val.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

function EventRow({ event, timestamp, onStamp, onEdit, onClear }) {
  const [editing, setEditing] = useState(false);
  const [editVal, setEditVal] = useState("");
  const color = PHASE_COLORS[event.phase] || "#888";

  const handleStampClick = () => {
    if (!timestamp) { onStamp(event.id); return; }
    setEditVal(tsToTimeInput(timestamp));
    setEditing(true);
  };

  const commitEdit = () => {
    if (editVal) onEdit(event.id, timeInputToTs(editVal));
    setEditing(false);
  };

  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 10, padding: "10px 14px",
      borderLeft: `3px solid ${color}`, background: timestamp ? "#0d1f0d" : "#111418",
      borderRadius: 6, marginBottom: 6, transition: "background 0.2s",
    }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 11, color, fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1, marginBottom: 2 }}>
          {event.phase}{event.hold ? ` · ${event.hold}` : ""}
        </div>
        <div style={{ color: "#e5e7eb", fontSize: 14, fontWeight: 500 }}>{event.label}</div>
      </div>

      {editing ? (
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <input
            type="time"
            value={editVal}
            onChange={e => setEditVal(e.target.value)}
            autoFocus
            style={{
              background: "#0d1117", border: "1px solid #f97316", borderRadius: 6,
              color: "#f97316", padding: "6px 10px", fontFamily: "'JetBrains Mono', monospace",
              fontSize: 14, fontWeight: 700, width: 100,
            }}
          />
          <button onClick={commitEdit} style={{ background: "#10b981", border: "none", borderRadius: 5, color: "#000", fontFamily: "'JetBrains Mono', monospace", fontSize: 12, fontWeight: 700, padding: "6px 12px", cursor: "pointer" }}>✓</button>
          <button onClick={() => setEditing(false)} style={{ background: "none", border: "1px solid #333", borderRadius: 5, color: "#666", fontSize: 12, padding: "6px 10px", cursor: "pointer" }}>✕</button>
        </div>
      ) : (
        <>
          <button onClick={handleStampClick} style={{
            background: timestamp ? "#1a2a1a" : "linear-gradient(135deg, #f97316, #ea580c)",
            color: timestamp ? "#10b981" : "#000", border: timestamp ? "1px solid #10b981" : "none",
            borderRadius: 6, padding: "8px 16px", fontFamily: "'JetBrains Mono', monospace",
            fontSize: 13, fontWeight: 700, cursor: "pointer", minWidth: 110, letterSpacing: 1,
            transition: "all 0.15s", whiteSpace: "nowrap",
          }}>
            {timestamp ? fmt(timestamp) : "⏱ NOW"}
          </button>
          {timestamp && (
            <button onClick={() => onClear(event.id)} style={{ background: "none", border: "1px solid #333", borderRadius: 4, color: "#666", fontSize: 11, padding: "4px 8px", cursor: "pointer" }}>✕</button>
          )}
        </>
      )}
    </div>
  );
}

function CargoSection({ entries, onAdd, onUpdate, onRemove, inputStyle, labelStyle }) {
  const selectStyle = { ...inputStyle, width: "auto", flex: 2, minWidth: 0 };
  return (
    <div>
      {entries.length === 0 && (
        <div style={{ fontSize: 12, color: "#4b5563", fontFamily: "'JetBrains Mono', monospace", padding: "8px 0 10px" }}>No cargo entries. Tap + ADD CARGO to record cargo.</div>
      )}
      {entries.map(entry => {
        const ct = CARGO_TYPES.find(c => c.id === entry.type) || CARGO_TYPES[0];
        return (
          <div key={entry.id} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8, background: "#0d1117", border: `1px solid ${ct.color}44`, borderLeft: `3px solid ${ct.color}`, borderRadius: 8, padding: "10px 12px", flexWrap: "wrap" }}>
            <span style={{ fontSize: 18 }}>{ct.icon}</span>
            <select value={entry.type} onChange={e => onUpdate(entry.id, "type", e.target.value)}
              style={{ ...selectStyle, color: ct.color, fontWeight: 700 }}>
              {CARGO_TYPES.map(c => <option key={c.id} value={c.id}>{c.icon} {c.label}</option>)}
            </select>
            <input type="number" placeholder="Pieces" value={entry.pieces}
              onChange={e => onUpdate(entry.id, "pieces", e.target.value)}
              style={{ ...inputStyle, width: 80, flex: "none" }} />
            <span style={{ fontSize: 11, color: "#6b7280", fontFamily: "'JetBrains Mono', monospace" }}>pcs</span>
            <input type="number" placeholder="Weight" value={entry.weight}
              onChange={e => onUpdate(entry.id, "weight", e.target.value)}
              style={{ ...inputStyle, width: 80, flex: "none" }} />
            <span style={{ fontSize: 11, color: "#6b7280", fontFamily: "'JetBrains Mono', monospace" }}>kg</span>
            <button onClick={() => onRemove(entry.id)} style={{ background: "none", border: "1px solid #374151", borderRadius: 4, color: "#6b7280", fontSize: 12, padding: "4px 10px", cursor: "pointer", marginLeft: "auto" }}>✕</button>
          </div>
        );
      })}
      <button onClick={onAdd} style={{ background: "#111418", border: "1px dashed #374151", borderRadius: 8, color: "#f97316", fontFamily: "'JetBrains Mono', monospace", fontSize: 12, fontWeight: 700, padding: "10px 16px", cursor: "pointer", width: "100%", letterSpacing: 1, marginTop: 2 }}>
        + ADD CARGO ENTRY
      </button>
    </div>
  );
}

function KPICard({ label, value, unit = "min", highlight = false }) {
  return (
    <div style={{ background: highlight ? "#1a1a2e" : "#111418", border: `1px solid ${highlight ? "#3b82f6" : "#222"}`, borderRadius: 8, padding: "14px 16px", minWidth: 130 }}>
      <div style={{ fontSize: 11, color: "#6b7280", fontFamily: "'JetBrains Mono', monospace", marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color: value !== null ? (highlight ? "#60a5fa" : "#f97316") : "#333" }}>
        {value !== null ? value : "—"}
        {value !== null && <span style={{ fontSize: 13, color: "#6b7280", marginLeft: 4 }}>{unit}</span>}
      </div>
    </div>
  );
}

function FlightBadge({ flight, studyType, accentColor }) {
  return (
    <div style={{ background: "#111418", border: "1px solid #1f2937", borderRadius: 8, padding: "10px 14px", marginBottom: 16, display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
      <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: accentColor, fontWeight: 700 }}>{flight.aoc}{flight.number || "——"}</span>
      <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: "#6b7280" }}>{flight.acType} · {flight.reg || "—"} · Bay {flight.stand || "—"}</span>
      {flight.std && <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: "#6b7280" }}>STD {flight.std}</span>}
      {flight.sta && <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: "#6b7280" }}>STA {flight.sta}</span>}
      <span style={{ marginLeft: "auto", fontSize: 10, fontFamily: "'JetBrains Mono', monospace", color: accentColor, background: accentColor + "22", padding: "3px 8px", borderRadius: 4, border: `1px solid ${accentColor}44` }}>
        {studyType.icon} {studyType.label}
      </span>
    </div>
  );
}

export default function TMS() {
  const [tab, setTab] = useState("setup");
  const [studyTypeId, setStudyTypeId] = useState("turnaround");
  const [flight, setFlight] = useState({ aoc: "AK", number: "", acType: "A320", reg: "", stand: "", std: "", sta: "", atd: "", ata: "", weather: "Clear", observer: "" });
  const [counts, setCounts] = useState({ ob_bags_fwd: "", ob_bags_aft: "", ob_deadload: "", ob_loaders_fwd: "", ob_loaders_aft: "", ib_bags_fwd: "", ib_bags_aft: "", ib_deadload: "", ib_loaders_fwd: "", ib_loaders_aft: "" });
  const [sameTeam, setSameTeam] = useState({ fwd: false, aft: false });
  const [obCargo, setObCargo] = useState([]);  // [{type, pieces, weight}]
  const [ibCargo, setIbCargo] = useState([]);

  const addCargo = (setter) => setter(p => [...p, { id: Date.now(), type: "perishable", pieces: "", weight: "" }]);
  const updateCargo = (setter, id, field, val) => setter(p => p.map(e => e.id === id ? { ...e, [field]: val } : e));
  const removeCargo = (setter, id) => setter(p => p.filter(e => e.id !== id));
  const [notes, setNotes] = useState("");
  const [obTs, setObTs] = useState({});
  const [ibTs, setIbTs] = useState({});
  const [records, setRecords] = useState([]);
  const [savedMsg, setSavedMsg] = useState("");

  const studyType = STUDY_TYPES.find(s => s.id === studyTypeId);
  const accentColor = studyType.color;
  const showOB = studyTypeId === "turnaround" || studyTypeId === "outbound_only";
  const showIB = studyTypeId === "turnaround" || studyTypeId === "inbound_only";

  useEffect(() => {
    try { const r = localStorage.getItem("tms_records"); if (r) setRecords(JSON.parse(r)); } catch {}
  }, []);

  const stamp = useCallback((id, setter) => setter(p => ({ ...p, [id]: p[id] || Date.now() })), []);
  const edit  = useCallback((id, setter, val) => setter(p => ({ ...p, [id]: val })), []);
  const clear = useCallback((id, setter) => setter(p => { const n = { ...p }; delete n[id]; return n; }), []);

  const obKPI = {
    loadDurFwd: diffMin(obTs.ob_load_start_fwd, obTs.ob_load_end_fwd),
    loadDurAft: diffMin(obTs.ob_load_start_aft, obTs.ob_load_end_aft),
    equipLag: diffMin(obTs.ob_equip_positioned, obTs.ob_load_start_fwd || obTs.ob_load_start_aft),
    doorToDoor: diffMin(obTs.ob_door_open_fwd || obTs.ob_door_open_aft, obTs.ob_door_close_fwd || obTs.ob_door_close_aft),
    loadRate: counts.ob_bags_fwd && counts.ob_bags_aft && obTs.ob_load_start_fwd && obTs.ob_load_end_aft
      ? (((+counts.ob_bags_fwd || 0) + (+counts.ob_bags_aft || 0)) / diffMin(obTs.ob_load_start_fwd, obTs.ob_load_end_aft)).toFixed(1) : null,
  };
  const ibKPI = {
    offDurFwd: diffMin(ibTs.ib_offload_start_fwd, ibTs.ib_offload_end_fwd),
    offDurAft: diffMin(ibTs.ib_offload_start_aft, ibTs.ib_offload_end_aft),
    delivTime: diffMin(ibTs.ib_offload_end_fwd || ibTs.ib_offload_end_aft, ibTs.ib_first_bag_belt),
    chocksToBelt: diffMin(ibTs.ib_on_chocks, ibTs.ib_first_bag_belt),
  };

  const saveRecord = () => {
    const rec = { id: Date.now(), studyTypeId, flight, counts, sameTeam, obCargo, ibCargo, notes, obTs, ibTs, savedAt: new Date().toISOString() };
    const updated = [rec, ...records].slice(0, 50);
    setRecords(updated);
    try { localStorage.setItem("tms_records", JSON.stringify(updated)); } catch {}
    setSavedMsg("✓ Saved"); setTimeout(() => setSavedMsg(""), 2000);
  };

  const exportCSV = () => {
    const rows = [["StudyType", "Flight", "AOC", "AC Type", "Reg", "Stand", "Weather", "Observer", "Event", "Timestamp"]];
    if (showOB) OUTBOUND_EVENTS.forEach(e => { if (obTs[e.id]) rows.push([studyType.label, flight.number, flight.aoc, flight.acType, flight.reg, flight.stand, flight.weather, flight.observer, "OB: " + e.label, fmt(obTs[e.id])]); });
    if (showIB) INBOUND_EVENTS.forEach(e => { if (ibTs[e.id]) rows.push([studyType.label, flight.number, flight.aoc, flight.acType, flight.reg, flight.stand, flight.weather, flight.observer, "IB: " + e.label, fmt(ibTs[e.id])]); });
    const csv = rows.map(r => r.join(",")).join("\n");
    const a = document.createElement("a"); a.href = "data:text/csv," + encodeURIComponent(csv);
    a.download = `TMS_${studyTypeId}_${flight.aoc}${flight.number}_${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  };

  const inputStyle = { background: "#0d1117", border: "1px solid #2a2f3a", borderRadius: 6, color: "#e5e7eb", padding: "9px 12px", fontSize: 14, width: "100%", fontFamily: "'JetBrains Mono', monospace", boxSizing: "border-box" };
  const labelStyle = { fontSize: 11, color: "#6b7280", fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1, marginBottom: 4, display: "block" };
  const sh = (t) => <div style={{ fontSize: 11, fontFamily: "'JetBrains Mono', monospace", color: "#6b7280", letterSpacing: 2, marginBottom: 10, marginTop: 18, borderBottom: "1px solid #1f2937", paddingBottom: 6 }}>{t}</div>;
  const btn = (label, onClick, bg, col = "#fff") => (
    <button onClick={onClick} style={{ flex: 1, background: bg, color: col, border: "none", borderRadius: 8, padding: "14px", fontFamily: "'JetBrains Mono', monospace", fontSize: 13, fontWeight: 700, cursor: "pointer", letterSpacing: 1 }}>{label}</button>
  );

  const visibleTabs = [
    { id: "setup", label: "SETUP" },
    ...(showIB ? [{ id: "inbound", label: "INBOUND" }] : []),
    ...(showOB ? [{ id: "outbound", label: "OUTBOUND" }] : []),
    { id: "kpi", label: "KPI" },
    { id: "history", label: "HISTORY" },
  ];

  return (
    <div style={{ minHeight: "100vh", background: "#0a0c0f", color: "#e5e7eb", fontFamily: "'Barlow', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=JetBrains+Mono:wght@400;700&display=swap');
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-track { background: #111; } ::-webkit-scrollbar-thumb { background: #333; border-radius: 2px; }
        input, select, textarea { outline: none; } input:focus, select:focus, textarea:focus { border-color: #f97316 !important; }
        select option { background: #0d1117; }
      `}</style>

      {/* Header */}
      <div style={{ background: "#0d1117", borderBottom: "1px solid #1f2937", padding: "14px 20px", display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{ fontSize: 11, color: "#f97316", fontFamily: "'JetBrains Mono', monospace", letterSpacing: 2 }}>● GROUND TEAM RED</div>
        <div style={{ flex: 1, fontSize: 16, fontWeight: 700, letterSpacing: 1 }}>
          TIME-MOTION STUDY <span style={{ color: "#f97316" }}>·</span> CARGO & BAGGAGE
        </div>
        <div style={{ fontSize: 10, color: "#4b5563", fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1 }}>by Victor William</div>
        {flight.aoc && flight.number && (
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, color: accentColor, background: accentColor + "18", padding: "4px 10px", borderRadius: 4, border: `1px solid ${accentColor}66` }}>
            {flight.aoc}{flight.number}
          </div>
        )}
      </div>

      {/* Tab Bar */}
      <div style={{ display: "flex", background: "#0d1117", borderBottom: "1px solid #1f2937", overflowX: "auto" }}>
        {visibleTabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            background: tab === t.id ? "#111418" : "none",
            borderBottom: tab === t.id ? `2px solid ${accentColor}` : "2px solid transparent",
            border: "none", borderTop: "none", borderLeft: "none", borderRight: "none",
            color: tab === t.id ? accentColor : "#6b7280",
            fontFamily: "'JetBrains Mono', monospace", fontSize: 12, letterSpacing: 1.5,
            padding: "12px 20px", cursor: "pointer", whiteSpace: "nowrap", fontWeight: 700,
          }}>{t.label}</button>
        ))}
      </div>

      <div style={{ maxWidth: 720, margin: "0 auto", padding: "20px 16px" }}>

        {/* ── SETUP ── */}
        {tab === "setup" && (
          <div>
            {sh("STUDY TYPE")}
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 4 }}>
              {STUDY_TYPES.map(st => (
                <button key={st.id} onClick={() => setStudyTypeId(st.id)} style={{
                  display: "flex", alignItems: "center", gap: 14,
                  background: studyTypeId === st.id ? st.color + "18" : "#111418",
                  border: `2px solid ${studyTypeId === st.id ? st.color : "#1f2937"}`,
                  borderRadius: 10, padding: "14px 18px", cursor: "pointer", textAlign: "left", transition: "all 0.15s",
                }}>
                  <span style={{ fontSize: 24 }}>{st.icon}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, fontWeight: 700, color: studyTypeId === st.id ? st.color : "#e5e7eb", letterSpacing: 1 }}>{st.label}</div>
                    <div style={{ fontSize: 12, color: "#6b7280", marginTop: 3 }}>{st.sub}</div>
                  </div>
                  <div style={{ width: 12, height: 12, borderRadius: "50%", background: studyTypeId === st.id ? st.color : "#1f2937", border: `2px solid ${studyTypeId === st.id ? st.color : "#374151"}`, transition: "all 0.15s" }} />
                </button>
              ))}
            </div>

            {sh("FLIGHT INFORMATION")}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div><label style={labelStyle}>AOC</label>
                <select style={inputStyle} value={flight.aoc} onChange={e => setFlight(f => ({ ...f, aoc: e.target.value }))}>
                  {AOC_OPTIONS.map(a => <option key={a}>{a}</option>)}
                </select>
              </div>
              <div><label style={labelStyle}>FLIGHT NO.</label>
                <input style={inputStyle} placeholder="e.g. 123" value={flight.number} onChange={e => setFlight(f => ({ ...f, number: e.target.value }))} />
              </div>
              <div><label style={labelStyle}>AIRCRAFT TYPE</label>
                <select style={inputStyle} value={flight.acType} onChange={e => setFlight(f => ({ ...f, acType: e.target.value }))}>
                  {AC_TYPES.map(a => <option key={a}>{a}</option>)}
                </select>
              </div>
              <div><label style={labelStyle}>REGISTRATION</label>
                <input style={inputStyle} placeholder="e.g. 9M-XXX" value={flight.reg} onChange={e => setFlight(f => ({ ...f, reg: e.target.value }))} />
              </div>
              <div><label style={labelStyle}>STAND / BAY</label>
                <input style={inputStyle} placeholder="e.g. C14" value={flight.stand} onChange={e => setFlight(f => ({ ...f, stand: e.target.value }))} />
              </div>
              <div><label style={labelStyle}>WEATHER</label>
                <select style={inputStyle} value={flight.weather} onChange={e => setFlight(f => ({ ...f, weather: e.target.value }))}>
                  {WEATHER.map(w => <option key={w}>{w}</option>)}
                </select>
              </div>
            </div>

            {sh("SCHEDULED TIMES")}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 10 }}>
              {[
                ...(showOB ? [["STD", "std"], ["ATD", "atd"]] : []),
                ...(showIB ? [["STA", "sta"], ["ATA", "ata"]] : []),
              ].map(([lbl, key]) => (
                <div key={key}><label style={labelStyle}>{lbl}</label>
                  <input type="time" style={inputStyle} value={flight[key]} onChange={e => setFlight(f => ({ ...f, [key]: e.target.value }))} />
                </div>
              ))}
            </div>

            {sh("COUNTS & RESOURCES")}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
              {showIB && <>
                <div><label style={labelStyle}>IB BAGS FWD</label><input type="number" style={inputStyle} value={counts.ib_bags_fwd} onChange={e => setCounts(c => ({ ...c, ib_bags_fwd: e.target.value }))} placeholder="pcs" /></div>
                <div><label style={labelStyle}>IB BAGS AFT</label><input type="number" style={inputStyle} value={counts.ib_bags_aft} onChange={e => setCounts(c => ({ ...c, ib_bags_aft: e.target.value }))} placeholder="pcs" /></div>
                <div><label style={labelStyle}>IB DEADLOAD (KG)</label><input type="number" style={inputStyle} value={counts.ib_deadload} onChange={e => setCounts(c => ({ ...c, ib_deadload: e.target.value }))} placeholder="kg" /></div>
                <div><label style={labelStyle}>IB TEAMS FWD</label><input type="number" style={inputStyle} value={counts.ib_loaders_fwd} onChange={e => setCounts(c => ({ ...c, ib_loaders_fwd: e.target.value }))} placeholder="teams" /></div>
                <div><label style={labelStyle}>IB TEAMS AFT</label><input type="number" style={inputStyle} value={counts.ib_loaders_aft} onChange={e => setCounts(c => ({ ...c, ib_loaders_aft: e.target.value }))} placeholder="teams" /></div>
                <div style={{ gridColumn: "span 1" }} />
              </>}
              {showOB && <>
                <div><label style={labelStyle}>OB BAGS FWD</label><input type="number" style={inputStyle} value={counts.ob_bags_fwd} onChange={e => setCounts(c => ({ ...c, ob_bags_fwd: e.target.value }))} placeholder="pcs" /></div>
                <div><label style={labelStyle}>OB BAGS AFT</label><input type="number" style={inputStyle} value={counts.ob_bags_aft} onChange={e => setCounts(c => ({ ...c, ob_bags_aft: e.target.value }))} placeholder="pcs" /></div>
                <div><label style={labelStyle}>DEADLOAD (KG)</label><input type="number" style={inputStyle} value={counts.ob_deadload} onChange={e => setCounts(c => ({ ...c, ob_deadload: e.target.value }))} placeholder="kg" /></div>
                <div>
                  <label style={labelStyle}>OB TEAMS FWD</label>
                  <input type="number" style={{ ...inputStyle, opacity: sameTeam.fwd ? 0.5 : 1 }}
                    value={sameTeam.fwd ? counts.ib_loaders_fwd : counts.ob_loaders_fwd}
                    onChange={e => !sameTeam.fwd && setCounts(c => ({ ...c, ob_loaders_fwd: e.target.value }))}
                    readOnly={sameTeam.fwd} placeholder="teams" />
                  <label style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 6, cursor: "pointer" }}>
                    <input type="checkbox" checked={sameTeam.fwd} onChange={e => setSameTeam(s => ({ ...s, fwd: e.target.checked }))}
                      style={{ accentColor: "#f97316", width: 14, height: 14 }} />
                    <span style={{ fontSize: 11, color: sameTeam.fwd ? "#f97316" : "#4b5563", fontFamily: "'JetBrains Mono', monospace" }}>Same team as IB</span>
                  </label>
                </div>
                <div>
                  <label style={labelStyle}>OB TEAMS AFT</label>
                  <input type="number" style={{ ...inputStyle, opacity: sameTeam.aft ? 0.5 : 1 }}
                    value={sameTeam.aft ? counts.ib_loaders_aft : counts.ob_loaders_aft}
                    onChange={e => !sameTeam.aft && setCounts(c => ({ ...c, ob_loaders_aft: e.target.value }))}
                    readOnly={sameTeam.aft} placeholder="teams" />
                  <label style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 6, cursor: "pointer" }}>
                    <input type="checkbox" checked={sameTeam.aft} onChange={e => setSameTeam(s => ({ ...s, aft: e.target.checked }))}
                      style={{ accentColor: "#f97316", width: 14, height: 14 }} />
                    <span style={{ fontSize: 11, color: sameTeam.aft ? "#f97316" : "#4b5563", fontFamily: "'JetBrains Mono', monospace" }}>Same team as IB</span>
                  </label>
                </div>
              </>}
            </div>

            {/* ── TOTALS ── */}
            {(() => {
              const totalDeadload = (+counts.ib_deadload || 0) + (+counts.ob_deadload || 0);
              const ibCargoKg = ibCargo.reduce((s, e) => s + (+e.weight || 0), 0);
              const obCargoKg = obCargo.reduce((s, e) => s + (+e.weight || 0), 0);
              const ibCargoPcs = ibCargo.reduce((s, e) => s + (+e.pieces || 0), 0);
              const obCargoPcs = obCargo.reduce((s, e) => s + (+e.pieces || 0), 0);
              const totalCargoKg = ibCargoKg + obCargoKg;
              const totalCargoPcs = ibCargoPcs + obCargoPcs;
              const showDeadload = (showIB && counts.ib_deadload) || (showOB && counts.ob_deadload);
              const showCargo = ibCargo.length > 0 || obCargo.length > 0;
              if (!showDeadload && !showCargo) return null;
              return (
                <div style={{ marginTop: 10, background: "#0d1117", border: "1px solid #1f2937", borderRadius: 8, padding: "12px 16px" }}>
                  <div style={{ fontSize: 11, fontFamily: "'JetBrains Mono', monospace", color: "#6b7280", letterSpacing: 2, marginBottom: 10 }}>TOTALS</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                    {showDeadload && (
                      <div style={{ background: "#111418", border: "1px solid #f97316", borderRadius: 8, padding: "12px 16px", minWidth: 140 }}>
                        <div style={{ fontSize: 11, color: "#6b7280", fontFamily: "'JetBrains Mono', monospace", marginBottom: 4 }}>TOTAL DEADLOAD</div>
                        <div style={{ fontSize: 22, fontWeight: 700, color: "#f97316" }}>{totalDeadload} <span style={{ fontSize: 13, color: "#6b7280" }}>kg</span></div>
                        <div style={{ fontSize: 11, color: "#4b5563", marginTop: 4, fontFamily: "'JetBrains Mono', monospace" }}>
                          {showIB && counts.ib_deadload ? `IB ${counts.ib_deadload}kg` : ""}{showIB && counts.ib_deadload && showOB && counts.ob_deadload ? " + " : ""}{showOB && counts.ob_deadload ? `OB ${counts.ob_deadload}kg` : ""}
                        </div>
                      </div>
                    )}
                    {showCargo && totalCargoPcs > 0 && (
                      <div style={{ background: "#111418", border: "1px solid #a78bfa", borderRadius: 8, padding: "12px 16px", minWidth: 140 }}>
                        <div style={{ fontSize: 11, color: "#6b7280", fontFamily: "'JetBrains Mono', monospace", marginBottom: 4 }}>TOTAL CARGO</div>
                        <div style={{ fontSize: 22, fontWeight: 700, color: "#a78bfa" }}>{totalCargoPcs} <span style={{ fontSize: 13, color: "#6b7280" }}>pcs</span></div>
                        {totalCargoKg > 0 && <div style={{ fontSize: 14, fontWeight: 600, color: "#7c3aed", marginTop: 2 }}>{totalCargoKg} <span style={{ fontSize: 12, color: "#6b7280" }}>kg</span></div>}
                        <div style={{ fontSize: 11, color: "#4b5563", marginTop: 4, fontFamily: "'JetBrains Mono', monospace" }}>
                          {ibCargoPcs > 0 ? `IB ${ibCargoPcs}pcs` : ""}{ibCargoPcs > 0 && obCargoPcs > 0 ? " + " : ""}{obCargoPcs > 0 ? `OB ${obCargoPcs}pcs` : ""}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* ── CARGO ── */}
            {showIB && <>{sh("INBOUND CARGO")}<CargoSection entries={ibCargo} onAdd={() => addCargo(setIbCargo)} onUpdate={(id,f,v) => updateCargo(setIbCargo,id,f,v)} onRemove={(id) => removeCargo(setIbCargo,id)} inputStyle={inputStyle} labelStyle={labelStyle} /></>}
            {showOB && <>{sh("OUTBOUND CARGO")}<CargoSection entries={obCargo} onAdd={() => addCargo(setObCargo)} onUpdate={(id,f,v) => updateCargo(setObCargo,id,f,v)} onRemove={(id) => removeCargo(setObCargo,id)} inputStyle={inputStyle} labelStyle={labelStyle} /></>}

            {sh("OBSERVER")}
            <input style={inputStyle} placeholder="Observer name" value={flight.observer} onChange={e => setFlight(f => ({ ...f, observer: e.target.value }))} />

            {sh("NOTES / REMARKS")}
            <textarea style={{ ...inputStyle, minHeight: 80, resize: "vertical" }} placeholder="Equipment issues, delays, special cargo, interruptions..." value={notes} onChange={e => setNotes(e.target.value)} />

            <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
              <button onClick={() => showOB ? setTab("outbound") : setTab("inbound")} style={{
                flex: 1, background: `linear-gradient(135deg, ${accentColor}, ${accentColor}bb)`,
                color: studyTypeId === "turnaround" ? "#000" : "#fff",
                border: "none", borderRadius: 8, padding: "16px",
                fontFamily: "'JetBrains Mono', monospace", fontSize: 14, fontWeight: 700, cursor: "pointer", letterSpacing: 1,
              }}>
                {studyType.icon} START {studyType.label} →
              </button>
            </div>
          </div>
        )}

        {/* ── OUTBOUND ── */}
        {tab === "outbound" && showOB && (
          <div>
            <FlightBadge flight={flight} studyType={studyType} accentColor={accentColor} />
            <div style={{ fontSize: 11, color: "#6b7280", fontFamily: "'JetBrains Mono', monospace", marginBottom: 14 }}>TAP ⏱ NOW TO STAMP · TAP ✕ TO CLEAR</div>
            {OUTBOUND_EVENTS.map(e => (
              <EventRow key={e.id} event={e} timestamp={obTs[e.id]} onStamp={(id) => stamp(id, setObTs)} onEdit={(id, val) => edit(id, setObTs, val)} onClear={(id) => clear(id, setObTs)} />
            ))}
            <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
              {studyTypeId === "turnaround"
                ? btn("→ INBOUND STUDY", () => setTab("inbound"), "linear-gradient(135deg, #3b82f6, #1d4ed8)")
                : <>{btn(savedMsg || "💾 SAVE", saveRecord, "linear-gradient(135deg, #10b981, #059669)")}{btn("→ VIEW KPIs", () => setTab("kpi"), "linear-gradient(135deg, #3b82f6, #1d4ed8)")}</>
              }
            </div>
          </div>
        )}

        {/* ── INBOUND ── */}
        {tab === "inbound" && showIB && (
          <div>
            <FlightBadge flight={flight} studyType={studyType} accentColor={accentColor} />
            <div style={{ fontSize: 11, color: "#6b7280", fontFamily: "'JetBrains Mono', monospace", marginBottom: 14 }}>TAP ⏱ NOW TO STAMP · TAP ✕ TO CLEAR</div>
            {INBOUND_EVENTS.map(e => (
              <EventRow key={e.id} event={e} timestamp={ibTs[e.id]} onStamp={(id) => stamp(id, setIbTs)} onEdit={(id, val) => edit(id, setIbTs, val)} onClear={(id) => clear(id, setIbTs)} />
            ))}
            <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
              {btn(savedMsg || "💾 SAVE RECORD", saveRecord, "linear-gradient(135deg, #10b981, #059669)")}
              {btn("→ VIEW KPIs", () => setTab("kpi"), "linear-gradient(135deg, #3b82f6, #1d4ed8)")}
            </div>
          </div>
        )}

        {/* ── KPI ── */}
        {tab === "kpi" && (
          <div>
            <div style={{ background: "#111418", border: `1px solid ${accentColor}44`, borderRadius: 8, padding: "12px 16px", marginBottom: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 16, color: accentColor, fontWeight: 700 }}>
                  {flight.aoc}{flight.number || "——"} · {flight.acType} · Bay {flight.stand || "—"}
                </div>
                <span style={{ fontSize: 10, fontFamily: "'JetBrains Mono', monospace", color: accentColor, background: accentColor + "22", padding: "3px 8px", borderRadius: 4, border: `1px solid ${accentColor}44` }}>
                  {studyType.icon} {studyType.label}
                </span>
              </div>
              <div style={{ fontSize: 12, color: "#6b7280" }}>{flight.weather} · Observer: {flight.observer || "—"} · {new Date().toLocaleDateString("en-MY")}</div>
            </div>

            {showOB && <>
              {sh("OUTBOUND KPIs")}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
                <KPICard label="FWD LOAD DUR" value={obKPI.loadDurFwd} />
                <KPICard label="AFT LOAD DUR" value={obKPI.loadDurAft} />
                <KPICard label="DOOR-TO-DOOR" value={obKPI.doorToDoor} highlight />
                <KPICard label="EQUIP SETUP LAG" value={obKPI.equipLag} />
                <KPICard label="LOAD RATE" value={obKPI.loadRate} unit="bags/min" />
              </div>
              {sh("OUTBOUND EVENT LOG")}
              {OUTBOUND_EVENTS.map(e => obTs[e.id] && (
                <div key={e.id} style={{ display: "flex", justifyContent: "space-between", padding: "7px 12px", borderBottom: "1px solid #1a1f2e", fontSize: 13 }}>
                  <span style={{ color: "#9ca3af" }}>{e.label}</span>
                  <span style={{ fontFamily: "'JetBrains Mono', monospace", color: "#f97316" }}>{fmt(obTs[e.id])}</span>
                </div>
              ))}
            </>}

            {showIB && <>
              {sh("INBOUND KPIs")}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
                <KPICard label="FWD OFFLOAD DUR" value={ibKPI.offDurFwd} />
                <KPICard label="AFT OFFLOAD DUR" value={ibKPI.offDurAft} />
                <KPICard label="CHOCKS→BELT" value={ibKPI.chocksToBelt} highlight />
                <KPICard label="DELIVERY TIME" value={ibKPI.delivTime} />
              </div>
              {sh("INBOUND EVENT LOG")}
              {INBOUND_EVENTS.map(e => ibTs[e.id] && (
                <div key={e.id} style={{ display: "flex", justifyContent: "space-between", padding: "7px 12px", borderBottom: "1px solid #1a1f2e", fontSize: 13 }}>
                  <span style={{ color: "#9ca3af" }}>{e.label}</span>
                  <span style={{ fontFamily: "'JetBrains Mono', monospace", color: "#3b82f6" }}>{fmt(ibTs[e.id])}</span>
                </div>
              ))}
            </>}

            {sh("COUNTS")}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 20 }}>
              {showOB && [["OB FWD Bags", counts.ob_bags_fwd, "pcs"], ["OB AFT Bags", counts.ob_bags_aft, "pcs"], ["Deadload", counts.ob_deadload, "kg"], ["OB Teams FWD", counts.ob_loaders_fwd, "teams"], ["OB Teams AFT", counts.ob_loaders_aft, "teams"]].map(([lbl, val, unit]) => (
                <KPICard key={lbl} label={lbl} value={val || null} unit={unit} />
              ))}
              {showIB && [["IB FWD Bags", counts.ib_bags_fwd, "pcs"], ["IB AFT Bags", counts.ib_bags_aft, "pcs"], ["IB Deadload", counts.ib_deadload, "kg"], ["IB Teams FWD", counts.ib_loaders_fwd, "teams"], ["IB Teams AFT", counts.ib_loaders_aft, "teams"]].map(([lbl, val, unit]) => (
                <KPICard key={lbl} label={lbl} value={val || null} unit={unit} />
              ))}
            </div>

            {showOB && obCargo.length > 0 && <>{sh("OUTBOUND CARGO SUMMARY")}
              {obCargo.map(e => { const ct = CARGO_TYPES.find(c => c.id === e.type) || CARGO_TYPES[0]; return (
                <div key={e.id} style={{ display:"flex", gap:12, alignItems:"center", padding:"8px 12px", borderBottom:"1px solid #1a1f2e", fontSize:13 }}>
                  <span style={{ fontSize:16 }}>{ct.icon}</span>
                  <span style={{ color: ct.color, fontFamily:"'JetBrains Mono', monospace", fontWeight:700, minWidth:140 }}>{ct.label}</span>
                  {e.pieces && <span style={{ color:"#9ca3af" }}>{e.pieces} <span style={{ color:"#4b5563" }}>pcs</span></span>}
                  {e.weight && <span style={{ color:"#9ca3af" }}>{e.weight} <span style={{ color:"#4b5563" }}>kg</span></span>}
                </div>
              ); })}
            </>}
            {showIB && ibCargo.length > 0 && <>{sh("INBOUND CARGO SUMMARY")}
              {ibCargo.map(e => { const ct = CARGO_TYPES.find(c => c.id === e.type) || CARGO_TYPES[0]; return (
                <div key={e.id} style={{ display:"flex", gap:12, alignItems:"center", padding:"8px 12px", borderBottom:"1px solid #1a1f2e", fontSize:13 }}>
                  <span style={{ fontSize:16 }}>{ct.icon}</span>
                  <span style={{ color: ct.color, fontFamily:"'JetBrains Mono', monospace", fontWeight:700, minWidth:140 }}>{ct.label}</span>
                  {e.pieces && <span style={{ color:"#9ca3af" }}>{e.pieces} <span style={{ color:"#4b5563" }}>pcs</span></span>}
                  {e.weight && <span style={{ color:"#9ca3af" }}>{e.weight} <span style={{ color:"#4b5563" }}>kg</span></span>}
                </div>
              ); })}
            </>}

            {notes && <>{sh("NOTES")}<div style={{ background: "#111418", border: "1px solid #1f2937", borderRadius: 6, padding: 12, fontSize: 13, color: "#9ca3af", lineHeight: 1.6 }}>{notes}</div></>}

            <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
              {btn(savedMsg || "💾 SAVE", saveRecord, "linear-gradient(135deg, #10b981, #059669)")}
              <button onClick={exportCSV} style={{ flex: 1, background: "#111418", border: "1px solid #3b82f6", color: "#60a5fa", borderRadius: 8, padding: "14px", fontFamily: "'JetBrains Mono', monospace", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>⬇ EXPORT CSV</button>
            </div>
          </div>
        )}

        {/* ── HISTORY ── */}
        {tab === "history" && (
          <div>
            {sh(`SAVED RECORDS (${records.length})`)}
            {records.length === 0 && <div style={{ color: "#4b5563", fontFamily: "'JetBrains Mono', monospace", fontSize: 13, padding: 20, textAlign: "center" }}>No records saved yet.</div>}
            {records.map(rec => {
              const rt = STUDY_TYPES.find(s => s.id === rec.studyTypeId) || STUDY_TYPES[0];
              return (
                <div key={rec.id} style={{ background: "#111418", border: "1px solid #1f2937", borderRadius: 8, padding: "14px 16px", marginBottom: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", color: rt.color, fontWeight: 700 }}>{rec.flight.aoc}{rec.flight.number} · {rec.flight.acType}</span>
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, color: rt.color, background: rt.color + "22", padding: "2px 7px", borderRadius: 4, border: `1px solid ${rt.color}44` }}>{rt.icon} {rt.label}</span>
                  </div>
                  <div style={{ fontSize: 12, color: "#6b7280", display: "flex", gap: 16, flexWrap: "wrap" }}>
                    <span>Bay {rec.flight.stand || "—"}</span>
                    <span>{rec.flight.weather}</span>
                    <span>Observer: {rec.flight.observer || "—"}</span>
                    <span style={{ color: "#10b981" }}>{Object.keys(rec.obTs).length} OB events</span>
                    <span style={{ color: "#3b82f6" }}>{Object.keys(rec.ibTs).length} IB events</span>
                    <span style={{ marginLeft: "auto", color: "#4b5563" }}>{new Date(rec.savedAt).toLocaleString("en-MY")}</span>
                  </div>
                </div>
              );
            })}
            {records.length > 0 && (
              <button onClick={async () => { if (confirm("Clear all saved records?")) { setRecords([]); try { localStorage.removeItem("tms_records"); } catch {} }}}
                style={{ marginTop: 10, background: "none", border: "1px solid #374151", borderRadius: 6, color: "#6b7280", fontFamily: "'JetBrains Mono', monospace", fontSize: 11, padding: "8px 16px", cursor: "pointer" }}>
                CLEAR ALL RECORDS
              </button>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
