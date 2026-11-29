import { useEffect, useMemo, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  addEdge,
  useEdgesState,
  useNodesState,
  useReactFlow,
  ReactFlowProvider,
  type Node,
  type NodeProps,
  type Edge,
  type Connection,
} from "@xyflow/react";
import {
  Activity,
  AlertTriangle,
  ArrowDownUp,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  Cable,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  Cpu,
  Download,
  FileText,
  Filter,
  Gauge,
  Globe2,
  Layers3,
  LayoutDashboard,
  Library,
  Menu,
  Monitor,
  MoreHorizontal,
  Network,
  Pencil,
  Play,
  Plus,
  Printer,
  Router,
  Search,
  Server,
  Settings,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Wifi,
  X,
  Zap,
  Laptop,
  EthernetPort,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { auditWorkspace, cidrInfo, connectionError, firstAvailableHost, ipv4ToNumber, isIpv4InCidr, isUsableHostInCidr, simulateConnectivity, toCsv, validateVlanConfig } from "./network";

type Page =
  | "Overview"
  | "Network Designer"
  | "VLAN Management"
  | "IP Addressing"
  | "Connectivity Lab"
  | "Network Reports"
  | "Settings"
  | "Documentation";
type Device = {
  label: string;
  kind: string;
  ip: string;
  status: string;
  vlan?: string;
  mac: string;
  description?: string;
};
type Vlan = {
  id: number;
  name: string;
  department: string;
  subnet: string;
  mask: string;
  gateway: string;
  devices: number;
  color: string;
  status: string;
  description?: string;
};
type Store = {
  nodes: Node<Device>[];
  edges: Edge[];
  vlans: Vlan[];
  diagnostics: string[];
  setNodes: (v: Node<Device>[]) => void;
  setEdges: (v: Edge[]) => void;
  setVlans: (v: Vlan[]) => void;
  setDiagnostics: (v: string[]) => void;
};
const initialVlans: Vlan[] = [
  {
    id: 10,
    name: "CSE-STAFF",
    department: "Computer Science",
    subnet: "192.168.10.0/24",
    mask: "255.255.255.0",
    gateway: "192.168.10.1",
    devices: 34,
    color: "#5688ff",
    status: "Active",
  },
  {
    id: 20,
    name: "IT-OPS",
    department: "Information Technology",
    subnet: "192.168.20.0/24",
    mask: "255.255.255.0",
    gateway: "192.168.20.1",
    devices: 22,
    color: "#21c7c7",
    status: "Active",
  },
  {
    id: 30,
    name: "ECE-LAB",
    department: "Electronics",
    subnet: "192.168.30.0/24",
    mask: "255.255.255.0",
    gateway: "192.168.30.1",
    devices: 28,
    color: "#a17af7",
    status: "Active",
  },
  {
    id: 40,
    name: "MECH-LAB",
    department: "Mechanical",
    subnet: "192.168.40.0/24",
    mask: "255.255.255.0",
    gateway: "192.168.40.1",
    devices: 18,
    color: "#f2a54a",
    status: "Active",
  },
  {
    id: 50,
    name: "ADMIN",
    department: "Administration",
    subnet: "192.168.50.0/24",
    mask: "255.255.255.0",
    gateway: "192.168.50.1",
    devices: 15,
    color: "#ed719b",
    status: "Active",
  },
  {
    id: 60,
    name: "CAMPUS-WIFI",
    department: "Library",
    subnet: "192.168.60.0/24",
    mask: "255.255.255.0",
    gateway: "192.168.60.1",
    devices: 11,
    color: "#42c98c",
    status: "Active",
  },
];
const device = (
  id: string,
  label: string,
  kind: string,
  ip: string,
  x: number,
  y: number,
  vlan?: string,
): Node<Device> => ({
  id,
  type: "device",
  position: { x, y },
  data: {
    label,
    kind,
    ip,
    status: "Configured",
    vlan,
    mac: `02:4A:${id.slice(-2).padStart(2, "0")}:8C:19:${id.slice(0, 2).padStart(2, "0")}`,
    description: `${kind} configured for the VGU Main Campus network model.`,
  },
});
const initialNodes: Node<Device>[] = [
  device("internet", "Campus uplink", "Internet", "203.0.113.1", 210, 0),
  device("edge", "RTR-EDGE-01", "Router", "10.0.0.1", 210, 80),
  device("firewall", "FW-CORE-01", "Firewall", "10.0.0.2", 210, 160),
  device("core", "SW-CORE-L3", "Layer 3 Switch", "10.0.0.10", 210, 240),
  device("server", "SRV-DHCP-01", "Server", "192.168.1.10", 0, 340),
  device("ap", "WAP-LIB-01", "Wireless AP", "192.168.60.10", 420, 340, "VLAN 60"),
  device(
    "sw-cse",
    "SW-CSE-01",
    "Layer 2 Switch",
    "192.168.10.2",
    0,
    450,
    "VLAN 10",
  ),
  device(
    "sw-it",
    "SW-IT-01",
    "Layer 2 Switch",
    "192.168.20.2",
    210,
    450,
    "VLAN 20",
  ),
  device(
    "sw-ece",
    "SW-ECE-01",
    "Layer 2 Switch",
    "192.168.30.2",
    420,
    450,
    "VLAN 30",
  ),
  device(
    "sw-mech",
    "SW-MECH-01",
    "Layer 2 Switch",
    "192.168.40.2",
    105,
    550,
    "VLAN 40",
  ),
  device(
    "sw-admin",
    "SW-ADMIN-01",
    "Layer 2 Switch",
    "192.168.50.2",
    315,
    550,
    "VLAN 50",
  ),
  device("pc-cse", "PC-CSE-LAB-01", "Desktop", "192.168.10.10", 0, 650, "VLAN 10"),
];
const initialEdges: Edge[] = [
  ["internet", "edge"],
  ["edge", "firewall"],
  ["firewall", "core"],
  ["core", "server"],
  ["core", "ap"],
  ["core", "sw-cse"],
  ["core", "sw-it"],
  ["core", "sw-ece"],
  ["core", "sw-mech"],
  ["core", "sw-admin"],
  ["sw-cse", "pc-cse"],
].map(([source, target], i) => ({
  id: `e${i}`,
  source,
  target,
  label: i === 0 || i === 10 ? "1 Gbps" : i > 4 ? "802.1Q trunk" : "10 Gbps",
  animated: i < 3,
  style: { stroke: "#4269a7", strokeWidth: 1.6 },
  labelStyle: { fill: "#8294ad", fontSize: 10 },
  labelBgStyle: { fill: "#101827", fillOpacity: 0.92 },
}));
const useNet = create<Store>()(
  persist(
    (set) => ({
      nodes: initialNodes,
      edges: initialEdges,
      vlans: initialVlans,
      diagnostics: [],
      setNodes: (n) => set({ nodes: n }),
      setEdges: (e) => set({ edges: e }),
      setVlans: (v) => set({ vlans: v }),
      setDiagnostics: (v) => set({ diagnostics: v }),
    }),
    {
      name: "campusnet-workspace-v2",
      storage: createJSONStorage<Store>(() => ({
        getItem: (name) => {
          try {
            const value = localStorage.getItem(name);
            if (value) {
              const parsed = JSON.parse(value);
              const state = parsed?.state;
              const valid = state && Array.isArray(state.nodes) && Array.isArray(state.edges) && Array.isArray(state.vlans)
                && state.nodes.every((n: Node<Device>) => n && typeof n.id === "string" && n.position && Number.isFinite(n.position.x) && Number.isFinite(n.position.y) && n.data && typeof n.data.label === "string" && typeof n.data.ip === "string")
                && state.edges.every((e: Edge) => e && typeof e.id === "string" && typeof e.source === "string" && typeof e.target === "string")
                && state.vlans.every((v: Vlan) => v && Number.isInteger(v.id) && typeof v.department === "string" && typeof v.subnet === "string");
              if (!valid) {
                localStorage.removeItem(name);
                return null;
              }
            }
            return value;
          } catch {
            localStorage.removeItem(name);
            return null;
          }
        },
        setItem: (name, value) => localStorage.setItem(name, value),
        removeItem: (name) => localStorage.removeItem(name),
      })),
      version: 2,
      migrate: (persisted, version) => {
        const state = persisted as Partial<Store>;
        if (version < 1 && Array.isArray(state.nodes)) {
          state.nodes = state.nodes.map((node) => ({ ...node, data: { ...node.data, status: node.data.status === "Online" ? "Configured" : node.data.status, description: node.data.description || `${node.data.kind} configured for the VGU Main Campus network model.`, ...(node.id === "ap" && node.data.ip === "192.168.60.10" && !node.data.vlan ? { vlan: "VLAN 60" } : {}) } }));
        }
        if (version < 2 && Array.isArray(state.nodes) && state.nodes.length === 11 && initialNodes.slice(0, 11).every((node) => state.nodes!.some((saved) => saved.id === node.id)) && !state.nodes.some((node) => node.id === "pc-cse")) {
          state.nodes = [...state.nodes, initialNodes.find((node) => node.id === "pc-cse")!];
          state.edges = [...(state.edges || initialEdges.slice(0, 10)), initialEdges[10]];
        }
        if (version < 2 && Array.isArray(state.vlans)) state.vlans = state.vlans.map((vlan) => ({ ...vlan, description: vlan.description || `${vlan.department} department network segment.` }));
        return { ...state, diagnostics: Array.isArray(state.diagnostics) ? state.diagnostics : [] } as Store;
      },
    },
  ),
);
const nav: [string, Page, typeof LayoutDashboard][] = [
  ["WORKSPACE", "Overview", LayoutDashboard],
  ["", "Network Designer", Network],
  ["", "VLAN Management", Layers3],
  ["", "IP Addressing", ArrowDownUp],
  ["", "Connectivity Lab", Activity],
  ["", "Network Reports", FileText],
  ["SYSTEM", "Settings", Settings],
  ["", "Documentation", BookOpen],
];
const iconFor = (kind: string) =>
  kind === "Router" ? (
    <Router />
  ) : kind.includes("Switch") ? (
    <Network />
  ) : kind === "Firewall" ? (
    <Shield />
  ) : kind === "Server" ? (
    <Server />
  ) : kind === "Printer" ? (
    <Printer />
  ) : kind.includes("AP") ? (
    <Wifi />
  ) : kind === "Internet" ? (
    <Globe2 />
  ) : kind === "Desktop" ? (
    <Monitor />
  ) : (
    <Laptop />
  );
function DeviceNode({ data, selected }: NodeProps<Node<Device>>) {
  return (
    <div
      className={`device-node ${data.kind.includes("Switch") ? "switch-node" : ""} device-${data.kind.toLowerCase().replace(/\s+/g, "-")} ${selected ? "selected" : ""}`}
    >
      <Handle type="target" position={Position.Top} />
      <div className="node-icon">{iconFor(data.kind)}</div>
      <div className="node-copy">
        <strong>{data.label}</strong>
        <span>{data.kind}</span>
        <small>{data.ip}</small>
      </div>
      <i className="status-dot" />
      <Handle type="source" position={Position.Bottom} />
      {data.vlan && <em className="vlan-chip">{data.vlan}</em>}
    </div>
  );
}
const nodeTypes = { device: DeviceNode };
const traffic = [
  { t: "09:00", in: 38, out: 24 },
  { t: "10:00", in: 49, out: 31 },
  { t: "11:00", in: 42, out: 27 },
  { t: "12:00", in: 61, out: 39 },
  { t: "13:00", in: 54, out: 36 },
  { t: "14:00", in: 72, out: 45 },
  { t: "15:00", in: 64, out: 41 },
  { t: "16:00", in: 81, out: 53 },
  { t: "17:00", in: 69, out: 47 },
];
function downloadCsv(filename: string, rows: string[][]) {
  const csv = toCsv(rows);
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function App() {
  return (
    <ReactFlowProvider>
      <AppContent />
    </ReactFlowProvider>
  );
}
function isUsableVlanIp(ip: string, vlan: Vlan) {
  const [network, rawPrefix] = vlan.subnet.split("/"), prefix = Number(rawPrefix), info = cidrInfo(network, prefix);
  return Boolean(info && isIpv4InCidr(ip, vlan.subnet) && ip !== vlan.gateway && (prefix > 30 || (ip !== info.network && ip !== info.broadcast)));
}
function AppContent() {
  const [page, setPage] = useState<Page>("Overview"),
    [collapsed, setCollapsed] = useState(false),
    [search, setSearch] = useState(""),
    [notice, setNotice] = useState(false),
    [toast, setToast] = useState("");
  const notify = (s: string) => {
    setToast(s);
    window.setTimeout(() => setToast(""), 2600);
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        document.getElementById("global-search")?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <div className="app-shell">
      <aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <Network size={19} />
          </div>
          {!collapsed && (
            <div>
              <b>
                Campus<span>Net</span>
              </b>
              <small>DESIGN · CONNECT · SIMULATE</small>
            </div>
          )}
          <button
            className="icon-btn collapse"
            onClick={() => setCollapsed(!collapsed)}
          >
            <Menu size={16} />
          </button>
        </div>
        <div className="campus-pill">
          <span className="campus-avatar">V</span>
          {!collapsed && (
            <>
              <div>
                <b>VGU Main Campus</b>
                <small>Enterprise network</small>
              </div>
              <ChevronDown size={14} />
            </>
          )}
        </div>
        <nav>
          {nav.map(([group, label, Icon]) => (
            <div key={label}>
              {group && (
                <div className="nav-label">{!collapsed ? group : ""}</div>
              )}
              <button
                className={`nav-item ${page === label ? "active" : ""}`}
                onClick={() => setPage(label)}
                title={collapsed ? label : undefined}
                aria-label={label}
                aria-current={page === label ? "page" : undefined}
              >
                <Icon size={17} />
                {!collapsed && <span>{label}</span>}
                {label === "Network Designer" && !collapsed && (
                  <span className="nav-new">PRO</span>
                )}
              </button>
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button
            className="help-card"
            onClick={() => setPage("Documentation")}
          >
            <CircleHelp size={16} />
            {!collapsed && (
              <>
                <span>
                  <b>Need a hand?</b>
                  <small>Explore the user guide</small>
                </span>
                <ArrowRight size={14} />
              </>
            )}
          </button>
          <div className="profile">
            <div className="avatar">VK</div>
            {!collapsed && (
              <>
                <div className="profile-copy">
                  <b>Vikas Kumar</b>
                  <small>Network administrator</small>
                </div>
                <MoreHorizontal size={18} />
              </>
            )}
          </div>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="crumb">
            <span>CampusNet</span>
            <span className="slash">/</span>
            <b>{page}</b>
          </div>
          <div className="top-actions">
            <div className="network-live">
              <i />
              Local model · no live telemetry
            </div>
            <div className="search-box">
              <Search size={15} />
              <input
                id="global-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    const match = nav.find(([, label]) =>
                      label.toLowerCase().includes(search.toLowerCase()),
                    );
                    if (match) setPage(match[1]);
                  }
                }}
                placeholder="Search anything..."
              />
              <kbd>⌘ K</kbd>
            </div>
            <button
              className="icon-btn notification"
              onClick={() => setNotice(!notice)}
            >
              <Bell size={17} />
              <i />
            </button>
            {notice && (
              <div className="notice-pop">
                <b>Notifications</b>
                <p>
                  <span className="green-dot" /> CampusNet stores a local configuration model.
                </p>
                <p>
                  <span className="amber-dot" /> No live alerts or maintenance feed is connected.
                </p>
              </div>
            )}
            <div className="avatar top-avatar">VK</div>
          </div>
        </header>
        <div className="page-content">
          {page === "Overview" && <Overview go={setPage} />}
          {page === "Network Designer" && <Designer notify={notify} />}
          {page === "VLAN Management" && <Vlans notify={notify} />}
          {page === "IP Addressing" && <Addressing />}
          {page === "Connectivity Lab" && <Connectivity />}
          {page === "Network Reports" && <Reports />}
          {page === "Settings" && <SettingsPage notify={notify} />}
          {page === "Documentation" && <Docs go={setPage} />}
        </div>
      </main>
      {toast && (
        <div className="toast">
          <Check size={16} />
          {toast}
        </div>
      )}
    </div>
  );
}
function Heading({
  eyebrow,
  title,
  sub,
  action,
}: {
  eyebrow?: string;
  title: string;
  sub: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      {action}
    </div>
  );
}
function Overview({ go }: { go: (p: Page) => void }) {
  const vlans = useNet((s) => s.vlans), nodes = useNet((s) => s.nodes), edges = useNet((s) => s.edges), diagnostics = useNet((s) => s.diagnostics);
  const issues = auditWorkspace(nodes, edges, vlans);
  return (
    <>
      <Heading
        eyebrow="VGU MAIN CAMPUS · LOCAL WORKSPACE"
        title="Campus network overview"
        sub="A current summary of the devices, links, VLANs, and simulated checks in this browser."
        action={
          <button
            className="primary-btn"
            onClick={() => go("Network Designer")}
          >
            <Plus size={16} />
            Create network
          </button>
        }
      />
      <div className="demo-banner">
        <Sparkles size={15} />
        <b>LOCAL DEMONSTRATION MODEL</b>
        <i /> Configuration counts are current; no device telemetry is connected.
      </div>
      <section className="stat-grid">
        {(
          [
            ["Modeled devices", String(nodes.length), "Saved in topology", Cpu, "#5d92ff", `${Math.min(nodes.length * 10, 100)}%`],
            ["Topology links", String(edges.length), "Saved connections", Cable, "#27cda0", `${Math.min(edges.length * 10, 100)}%`],
            ["Configured VLANs", String(vlans.length), `Across ${new Set(vlans.map((v) => v.department)).size} departments`, Layers3, "#a07bff", `${Math.min(vlans.length * 12, 100)}%`],
            ["Configuration findings", String(issues.length), issues.length ? "Review workspace audit" : "No model inconsistencies found", Activity, issues.length ? "#df9b35" : "#24c7d9", issues.length ? "70%" : "100%"],
          ] as [string, string, string, typeof Cpu, string, string][]
        ).map(([name, val, detail, Icon, color, percent]) => (
          <div className="stat-card" key={String(name)}>
            <div className="stat-top">
              <span>{name}</span>
              <div
                className="stat-icon"
                style={{ color: String(color), background: `${color}18` }}
              >
                <Icon size={17} />
              </div>
            </div>
            <strong>{val}</strong>
            <div className="stat-foot">
              <span>{detail}</span>
              <div className="mini-bar">
                <i
                  style={{ width: String(percent), background: String(color) }}
                />
              </div>
            </div>
          </div>
        ))}
      </section>
      <section className="overview-main">
        <div className="panel traffic-panel">
          <div className="panel-head">
            <div>
              <span className="section-kicker">CONFIGURATION AUDIT</span>
              <h2>Workspace integrity</h2>
            </div>
            <button className="text-btn" onClick={() => go("Network Designer")}>Review topology <ArrowRight size={14} /></button>
          </div>
          <div className="activity-list">{issues.length ? issues.map((issue) => <div className="activity-row" key={issue}><span className="activity-icon"><AlertTriangle size={15} /></span><div><b>Needs attention</b><small>{issue}</small></div></div>) : <div className="history-empty">No address, VLAN, or topology consistency issues were found in the saved model.</div>}<div className="chart-foot"><span><Cpu size={13} />{nodes.length} devices</span><span><Cable size={13} />{edges.length} links</span><span><Layers3 size={13} />{vlans.length} VLANs</span></div></div>
        </div>
        <div className="panel health-panel">
          <div className="panel-head">
            <div>
              <span className="section-kicker">LOCAL TEST HISTORY</span>
              <h2>Simulated diagnostics</h2>
            </div>
            <span className="live-badge">
              <i />
              {diagnostics.length} recent
            </span>
          </div>
          <div className="health-score">
            <div className="health-ring">
              <div>
              <strong>{diagnostics.length}</strong>
                <small>RECENT RUNS</small>
              </div>
            </div>
            <div className="health-label">
              <b>{diagnostics.length ? "Recorded locally" : "No runs yet"}</b>
              <span>Results evaluate the modeled topology only</span>
            </div>
          </div>
          <div className="device-breakdown">{diagnostics.length ? diagnostics.slice(0, 3).map((entry, index) => <div key={`${entry}-${index}`}><span><i className={entry.startsWith("FAIL") ? "dot-offline" : "dot-online"} />{entry.split(" · ")[0]}</span><b>{entry.split(" · ")[1] || "Check"}</b></div>) : <div className="history-empty">Diagnostic runs will appear here after you run a simulation.</div>}</div>
          <div className="health-footer">
            <Shield size={15} />
            Local simulation history <span>{diagnostics.length} saved</span>
          </div>
        </div>
      </section>
      <section className="section-block">
        <div className="section-title">
          <div>
            <span className="section-kicker">CAMPUS OVERVIEW</span>
            <h2>
              Departments <span className="count-pill">{vlans.length}</span>
            </h2>
          </div>
          <button className="text-btn" onClick={() => go("VLAN Management")}>
            View all VLANs <ArrowRight size={14} />
          </button>
        </div>
        <div className="department-grid">
          {vlans.map(({ department: name, id: vlan, subnet, color }) => (
            <button
              className="dept-card"
              key={String(name)}
              onClick={() => go("VLAN Management")}
            >
              <div className="dept-top">
                <span
                  className="dept-icon"
                  style={{ color: String(color), background: `${color}15` }}
                >
                  <Library size={17} />
                </span>
                <span className="status-pill">
                  <i />
                  Configured
                </span>
              </div>
              <b>{name}</b>
              <div className="dept-meta">
                <span>VLAN {vlan}</span>
                <span>{nodes.filter((node) => node.data.vlan === `VLAN ${vlan}`).length} modeled</span>
              </div>
              <div className="dept-subnet">
                <Network size={12} />
                {subnet}
                <ArrowRight size={13} />
              </div>
            </button>
          ))}
        </div>
      </section>
      <section className="bottom-grid">
        <div className="panel activity-panel">
          <div className="panel-head">
            <div>
              <span className="section-kicker">RECENT EVENTS</span>
              <h2>Network activity</h2>
            </div>
            <span className="icon-btn" aria-hidden="true">
              <MoreHorizontal size={17} />
            </span>
          </div>
          <div className="activity-list">{nodes.slice(0, 4).map((node) => <div className="activity-row" key={node.id}><span className="activity-icon"><Network size={15} /></span><div><b>{node.data.label}</b><small>{node.data.kind} · {node.data.ip} · {node.data.vlan || "No VLAN"}</small></div><time>Configured</time></div>)}</div>
        </div>
        <div className="panel quick-panel">
          <div className="panel-head">
            <div>
              <span className="section-kicker">GET STARTED</span>
              <h2>Quick actions</h2>
            </div>
            <Zap size={16} />
          </div>
          {(
            [
              [
                "Design topology",
                "Build your network map",
                "Network Designer",
                Network,
              ],
              [
                "Calculate subnet",
                "Plan your IP ranges",
                "IP Addressing",
                ArrowDownUp,
              ],
              [
                "Run diagnostics",
                "Test simulated connectivity",
                "Connectivity Lab",
                Activity,
              ],
            ] as [string, string, Page, typeof Network][]
          ).map(([a, b, p, Icon]) => (
            <button key={String(a)} onClick={() => go(p as Page)}>
              <span className="quick-action-icon">
                <Icon size={16} />
              </span>
              <span>
                <b>{a}</b>
                <small>{b}</small>
              </span>
              <ArrowRight size={15} />
            </button>
          ))}
        </div>
      </section>
    </>
  );
}

function Designer({ notify }: { notify: (s: string) => void }) {
  const storeNodes = useNet((s) => s.nodes),
    storeEdges = useNet((s) => s.edges),
    saveNodes = useNet((s) => s.setNodes),
    saveEdges = useNet((s) => s.setEdges);
  const { screenToFlowPosition, fitView } = useReactFlow<Node<Device>, Edge>();
  const [nodes, setFlowNodes, onNodesChange] = useNodesState(storeNodes),
    [edges, setFlowEdges, onEdgesChange] = useEdgesState(storeEdges),
    [selected, setSelected] = useState<Node<Device> | null>(null),
    [ipDraft, setIpDraft] = useState(""),
    [q, setQ] = useState(""),
    [deviceQ, setDeviceQ] = useState("");
  useEffect(() => saveNodes(nodes), [nodes, saveNodes]);
  useEffect(() => saveEdges(edges), [edges, saveEdges]);
  const connect = (c: Connection) =>
    setFlowEdges((es) => {
      const issue = connectionError(c.source, c.target, es);
      if (issue) {
        notify(issue);
        return es;
      }
      return addEdge(
        {
          ...c,
          label: "1 Gbps",
          style: { stroke: "#517ab9", strokeWidth: 1.6 },
          labelStyle: { fill: "#8294ad", fontSize: 10 },
        },
        es,
      );
    });
  const add = (kind: string, position?: { x: number; y: number }) => {
    let nextHost = 100;
    while (nextHost < 255 && nodes.some((item) => item.data.ip === `192.168.1.${nextHost}`)) nextHost++;
    if (nextHost >= 255) { notify("No demo IP addresses remain in 192.168.1.0/24"); return; }
    const id = `device-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      n = device(
        id,
        `${kind.toUpperCase().replace(/ /g, "-")}-${nodes.length + 1}`,
        kind,
        `192.168.1.${nextHost}`,
        position?.x ?? 330 + Math.random() * 200,
        position?.y ?? 260 + Math.random() * 150,
      );
    setFlowNodes((ns) => [...ns, n]);
    setSelected(n);
    window.setTimeout(() => void fitView({ padding: 0.2 }), 80);
    notify(`${kind} added to topology`);
  };
  const remove = () => {
    if (!selected) return;
    setFlowNodes((ns) => ns.filter((n) => n.id !== selected.id));
    setFlowEdges((es) =>
      es.filter((e) => e.source !== selected.id && e.target !== selected.id),
    );
    setSelected(null);
    notify("Device removed");
  };
  const updateDevice = (field: keyof Device, value: string) => {
    const segment = field === "vlan" ? useNet.getState().vlans.find((entry) => `VLAN ${entry.id}` === value) : undefined;
    const needsAddress = segment && !isUsableVlanIp(selected?.data.ip || "", segment);
    const nextIp = needsAddress && selected ? firstAvailableHost(segment!.subnet, segment!.gateway, nodes.filter((n) => n.id !== selected.id).map((n) => n.data.ip)) : null;
    if (needsAddress && !nextIp) { notify("No available host address in the selected VLAN subnet"); return; }
    const updates = { [field]: value, ...(nextIp ? { ip: nextIp } : {}) };
    setFlowNodes((current) => current.map((n) => n.id === selected?.id ? { ...n, data: { ...n.data, ...updates } } : n));
    if (selected) setSelected({ ...selected, data: { ...selected.data, ...updates } });
    if (nextIp) setIpDraft(nextIp);
  };
  useEffect(() => { setIpDraft(selected?.data.ip || ""); }, [selected?.id]);
  const autoLayout = () => {
    setFlowNodes((current) =>
      current.map((node, index) => {
        const template = initialNodes.find((item) => item.id === node.id);
        return {
          ...node,
          position: template?.position ?? {
            x: 80 + (index % 5) * 195,
            y: 800 + Math.floor(index / 5) * 120,
          },
        };
      }),
    );
    window.setTimeout(() => void fitView({ padding: 0.2 }), 80);
    notify("Topology arranged into campus layers");
  };
  const groups: { name: string; items: string[] }[] = [
    {
      name: "Infrastructure",
      items: [
        "Router",
        "Layer 2 Switch",
        "Layer 3 Switch",
        "Firewall",
        "Server",
      ],
    },
    { name: "Endpoints", items: ["Wireless AP", "Desktop", "Laptop", "Printer"] },
  ];
  return (
    <div className="designer-page">
      <div className="designer-heading">
        <div>
          <div className="eyebrow">WORKSPACE / TOPOLOGY</div>
          <h1>
            Network Designer{" "}
            <span className="saved-indicator">
              <i />
              All changes saved
            </span>
          </h1>
          <p>
            Design, connect and configure your campus network infrastructure.
          </p>
        </div>
        <div className="designer-heading-actions">
          <button
            className="outline-btn"
            onClick={() => {
              setFlowNodes(initialNodes);
              setFlowEdges(initialEdges);
              setSelected(null);
              window.setTimeout(() => void fitView({ padding: 0.2 }), 80);
              notify("Topology reset to campus template");
            }}
          >
            <ArrowDownUp size={15} />
            Reset
          </button>
          <button
            className="primary-btn"
            onClick={() => { useNet.setState({ nodes, edges }); notify("Topology saved locally"); }}
          >
            <Check size={15} />
            Save topology
          </button>
        </div>
      </div>
      <div className="designer-toolbar">
        <div className="toolbar-group">
          <span className="tool-label">CANVAS</span>
          <span className="tool-btn selected">
            <Network size={15} />
            Topology
          </span>
          <button className="tool-btn" onClick={autoLayout}>
            <Sparkles size={15} />
            Auto layout
          </button>
        </div>
        <div className="toolbar-right">
          <span className="canvas-count">
            <i />
            {nodes.length} devices · {edges.length} links
          </span>
          <button className="icon-btn" onClick={remove} title="Delete selected">
            <Trash2 size={15} />
          </button>
          <button className="primary-btn small" onClick={() => add("Router")}>
            <Plus size={15} />
            Add device
          </button>
        </div>
      </div>
      <div className="designer-workspace">
        <aside className="device-library">
          <div className="library-title">
            <div>
              <span className="section-kicker">COMPONENTS</span>
              <h3>Device library</h3>
            </div>
            <SlidersHorizontal size={15} />
          </div>
          <div className="device-search">
            <Search size={14} />
            <input
              placeholder="Find a device..."
              value={deviceQ}
              onChange={(e) => setDeviceQ(e.target.value)}
            />
          </div>
          <p className="drag-hint">Click to add, or drag onto canvas</p>
          {groups.map((group) => (
            <div className="device-group" key={group.name}>
              <div className="group-label">
                {group.name}
                <span>
                  {
                    group.items.filter((x) =>
                      x.toLowerCase().includes(deviceQ.toLowerCase()),
                    ).length
                  }
                </span>
              </div>
              {group.items
                .filter((x) => x.toLowerCase().includes(deviceQ.toLowerCase()))
                .map((kind) => (
                  <button
                    className="library-device"
                    key={kind}
                    draggable
                    onDragStart={(e) =>
                      e.dataTransfer.setData(
                        "application/campusnet-device",
                        kind,
                      )
                    }
                    onClick={() => add(kind)}
                  >
                    <span className="library-device-icon">{iconFor(kind)}</span>
                    <span>{kind}</span>
                    <Plus size={14} className="add-hover" />
                  </button>
                ))}
            </div>
          ))}
          <div className="library-tip">
            <Sparkles size={14} />
            Connect devices by dragging from one handle to another.
          </div>
        </aside>
        <div className="canvas-area">
          <div className="canvas-label">
            <span>
              <i />
              LIVE TOPOLOGY
            </span>
            <span>
              VGU MAIN CAMPUS <ChevronDown size={12} />
            </span>
          </div>
          <ReactFlow
            nodes={nodes.filter((n) =>
              `${n.data.label} ${n.data.kind} ${n.data.ip}`
                .toLowerCase()
                .includes(q.toLowerCase()),
            )}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={connect}
            onNodeClick={(_, n) => {
              setSelected(n as Node<Device>);
              window.setTimeout(() => void fitView({ padding: 0.2 }), 80);
            }}
            onPaneClick={() => setSelected(null)}
            nodeTypes={nodeTypes}
            fitView
            fitViewOptions={{ padding: 0.18 }}
            deleteKeyCode={["Backspace", "Delete"]}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
            }}
            onDrop={(e) => {
              e.preventDefault();
              const kind = e.dataTransfer.getData(
                "application/campusnet-device",
              );
              if (kind)
                add(kind, screenToFlowPosition({ x: e.clientX, y: e.clientY }));
            }}
          >
            <Background color="#d7dce0" gap={20} size={1} />
            <Controls position="bottom-right" />
            <MiniMap
              position="bottom-left"
              nodeColor={(n) =>
                (n.data as Device).kind === "Router"
                  ? "#7187a5"
                  : (n.data as Device).kind === "Firewall"
                    ? "#a77d79"
                    : (n.data as Device).kind.includes("Switch")
                      ? "#7b9a92"
                      : "#9aa8b3"
              }
              maskColor="rgba(223,228,232,.68)"
            />
            <div className="canvas-filter">
              <Search size={14} />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Find in topology"
              />
              <kbd>⌘ F</kbd>
            </div>
          </ReactFlow>
        </div>
        <aside className={`config-panel ${selected ? "" : "empty"}`}>
          {selected ? (
            <>
              <div className="config-head">
                <div>
                  <span className="section-kicker">DEVICE CONFIGURATION</span>
                  <h3>{selected.data.label}</h3>
                </div>
                <button className="icon-btn" onClick={() => setSelected(null)}>
                  <X size={15} />
                </button>
              </div>
              <div className="config-device-type">
                <span className="config-big-icon">
                  {iconFor(selected.data.kind)}
                </span>
                <div>
                  <b>{selected.data.kind}</b>
                  <span>
                    <i className="status-dot-inline" />
                    {selected.data.status || "Configured"} · Local model
                  </span>
                </div>
                <MoreHorizontal size={16} />
              </div>
              <div className="config-section">
                <span className="section-kicker">GENERAL</span>
                <label className="config-row"><span>Hostname</span><input aria-label="Device hostname" value={selected.data.label} onChange={(e) => updateDevice("label", e.target.value)} /></label>
                <label className="config-row"><span>IP address</span><input aria-label="Device IP address" value={ipDraft} onChange={(e) => setIpDraft(e.target.value)} onBlur={() => { const assignedVlan = useNet.getState().vlans.find((v) => `VLAN ${v.id}` === selected.data.vlan); if (ipv4ToNumber(ipDraft) === null || nodes.some((node) => node.id !== selected.id && node.data.ip === ipDraft.trim()) || (assignedVlan && !isUsableVlanIp(ipDraft.trim(), assignedVlan))) { setIpDraft(selected.data.ip); notify(assignedVlan ? "Enter a unique IPv4 host address inside the assigned VLAN" : "Enter a unique valid IPv4 address; previous value restored"); } else { setIpDraft(ipDraft.trim()); updateDevice("ip", ipDraft.trim()); } }} /></label>
                <label className="config-row"><span>Description</span><textarea aria-label="Device description" value={selected.data.description || ""} onChange={(e) => updateDevice("description", e.target.value)} /></label>
                <label className="config-row"><span>VLAN</span><select aria-label="Device VLAN" value={selected.data.vlan || ""} onChange={(e) => updateDevice("vlan", e.target.value)}><option value="">Trunk / Native</option>{useNet.getState().vlans.map((v) => <option key={v.id} value={`VLAN ${v.id}`}>VLAN {v.id} · {v.department}</option>)}</select></label>
                <div className="config-row"><span>MAC address</span><b>{selected.data.mac}</b></div>
              </div>
              <div className="config-section">
                <span className="section-kicker">
                  INTERFACES{" "}
                  <b className="count-pill">
                    {selected.data.kind === "Router" ? "4" : "24"}
                  </b>
                </span>
                <div className="connection-summary">{edges.filter((e) => e.source === selected.id || e.target === selected.id).map((edge) => {
                  const otherId = edge.source === selected.id ? edge.target : edge.source;
                  const other = nodes.find((n) => n.id === otherId);
                  return <div className="interface-row" key={edge.id}><span className="port-dot"/><b>{other?.data.label || "Unknown device"}</b><button className="icon-btn" title="Disconnect link" onClick={() => setFlowEdges((current) => current.filter((item) => item.id !== edge.id))}><X size={13}/></button></div>;
                })}</div>
              </div>
              <div className="config-section">
                <span className="section-kicker">CONNECTIONS</span>
                <div className="connection-summary">
                  <Cable size={15} />
                  <span>
                    {
                      edges.filter(
                        (e) =>
                          e.source === selected.id || e.target === selected.id,
                      ).length
                    }{" "}
                    active links
                  </span>
                </div>
              </div>
              <button className="outline-btn full" onClick={remove}>
                <Trash2 size={14} />
                Remove device
              </button>
            </>
          ) : (
            <div className="empty-config">
              <span className="empty-config-icon">
                <Network size={22} />
              </span>
              <b>Select a device</b>
              <p>
                Choose a node on the canvas to view configuration and
                interfaces.
              </p>
              <div className="shortcut">
                <kbd>Click</kbd> a device on canvas
              </div>
            </div>
          )}
        </aside>
      </div>
      <div className="designer-foot">
        <span>
          <i />
          Demo topology · Changes persist in this session
        </span>
        <span>Drag to pan · Scroll to zoom</span>
      </div>
    </div>
  );
}

function Vlans({ notify }: { notify: (s: string) => void }) {
  const vlans = useNet((s) => s.vlans),
    setVlans = useNet((s) => s.setVlans);
  const nodes = useNet((s) => s.nodes);
  const [q, setQ] = useState(""),
    [dept, setDept] = useState("All departments"),
    [sort, setSort] = useState("id"),
    [modal, setModal] = useState<Vlan | null | false>(false),
    [del, setDel] = useState<number | null>(null);
  const filtered = vlans.filter(
    (v) =>
      `${v.id} ${v.name} ${v.department} ${v.subnet}`
        .toLowerCase()
        .includes(q.toLowerCase()) &&
      (dept === "All departments" || v.department === dept),
  ).sort((a, b) => sort === "department" ? a.department.localeCompare(b.department) : sort === "name" ? a.name.localeCompare(b.name) : a.id - b.id);
  const save = (v: Vlan) => {
    const editing = Boolean(modal && vlans.some((x) => x.id === modal.id));
    const oldId = editing && modal ? modal.id : null;
    if (oldId !== null) {
      const nodes = useNet.getState().nodes;
      const assigned = nodes.filter((n) => n.data.vlan === `VLAN ${oldId}`);
      const occupied = new Set(nodes.filter((n) => !assigned.some((a) => a.id === n.id)).map((n) => n.data.ip));
      const updated = nodes.map((n) => {
        if (n.data.vlan !== `VLAN ${oldId}`) return n;
        let ip = n.data.ip;
        if (!isUsableVlanIp(ip, v)) ip = firstAvailableHost(v.subnet, v.gateway, [...occupied]) || "";
        if (!ip) return n;
        occupied.add(ip);
        return { ...n, data: { ...n.data, ip, vlan: `VLAN ${v.id}` } };
      });
      if (updated.some((n) => n.data.vlan === `VLAN ${oldId}` && !isUsableVlanIp(n.data.ip, v))) { notify("The updated subnet has no free host addresses for assigned devices"); return; }
      useNet.getState().setNodes(updated);
    }
    setVlans(editing ? vlans.map((x) => (x.id === oldId ? v : x)) : [...vlans, v]);
    setModal(false);
    notify(editing ? "VLAN updated" : "VLAN created");
  };
  return (
    <>
      <Heading
        eyebrow="NETWORK CONFIGURATION"
        title="VLAN Management"
        sub="Segment your campus network into secure, manageable virtual LANs."
        action={
          <button
            className="primary-btn"
            onClick={() =>
              setModal({
                id: Math.max(0, ...vlans.map((v) => v.id)) + 10,
                name: "",
                department: "Computer Science",
                subnet: "192.168.70.0/24",
                mask: "255.255.255.0",
                gateway: "192.168.70.1",
                devices: 0,
                color: "#5688ff",
                status: "Active",
                description: "",
              })
            }
          >
            <Plus size={16} />
            Create VLAN
          </button>
        }
      />
      <div className="vlan-summary">
        {[
          [vlans.length, "ACTIVE VLANs", "layers"],
          [
            nodes.length,
            "MODELED DEVICES",
            "devices",
          ],
          ["6", "DEPARTMENTS", "dept"],
          ["24", "AVAILABLE PORTS", "ports"],
        ].map(([n, t, kind]) => (
          <div className="summary-tile" key={String(t)}>
            <span className="summary-icon">
              {kind === "layers" ? (
                <Layers3 />
              ) : kind === "devices" ? (
                <Cpu />
              ) : kind === "dept" ? (
                <Library />
              ) : (
                <Cable />
              )}
            </span>
            <b>{n}</b>
            <small>{t}</small>
          </div>
        ))}
      </div>
      <div className="panel vlan-panel">
        <div className="table-toolbar">
          <div className="table-search">
            <Search size={15} />
            <input
              placeholder="Search VLANs, departments..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="toolbar-controls">
            <label className="filter-select">
              <Filter size={14} />
              <select value={dept} onChange={(e) => setDept(e.target.value)}>
                <option>All departments</option>
                {vlans.map((v) => (
                  <option key={v.id}>{v.department}</option>
                ))}
              </select>
              <ChevronDown size={13} />
            </label>
            <label className="filter-select"><span className="sr-only">Sort VLANs</span><select aria-label="Sort VLANs" value={sort} onChange={(e) => setSort(e.target.value)}><option value="id">Sort: VLAN ID</option><option value="name">Sort: name</option><option value="department">Sort: department</option></select><ChevronDown size={13} /></label>
            <button
              className="outline-btn"
              onClick={() =>
                downloadCsv("campusnet-vlans.csv", [
                  [
                    "VLAN ID",
                    "Name",
                    "Department",
                    "Network",
                    "Subnet mask",
                    "Gateway",
                    "Modeled devices",
                    "Estimated client capacity",
                    "Description",
                    "Status",
                  ],
                  ...vlans.map((v) => [
                    String(v.id),
                    v.name,
                    v.department,
                    v.subnet,
                    v.mask,
                    v.gateway,
                    String(nodes.filter((node) => node.data.vlan === `VLAN ${v.id}`).length),
                    String(v.devices),
                    v.description || "",
                    v.status,
                  ]),
                ])
              }
            >
              <Upload size={14} />
              Export
            </button>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>VLAN ID</th>
                <th>NAME</th>
                <th>DEPARTMENT</th>
                <th>NETWORK ADDRESS</th>
                <th>SUBNET MASK</th>
                <th>GATEWAY</th>
                <th>MODELED DEVICES</th>
                <th>STATUS</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((v) => (
                <tr key={v.id}>
                  <td>
                    <span className="id-chip">{v.id}</span>
                  </td>
                  <td>
                    <b className="mono-name">{v.name}</b>
                  </td>
                  <td>
                    <span className="department-cell">
                      <i style={{ background: v.color }} />
                      {v.department}
                    </span>
                  </td>
                  <td className="mono-cell">{v.subnet}</td>
                  <td className="mono-cell muted-cell">{v.mask}</td>
                  <td className="mono-cell">{v.gateway}</td>
                  <td>
                    <span className="device-count">
                      <Cpu size={13} />
                      {nodes.filter((node) => node.data.vlan === `VLAN ${v.id}`).length}
                    </span>
                  </td>
                  <td>
                    <span className="status-pill">
                      <i />
                      {v.status}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button className="icon-btn" onClick={() => setModal(v)}>
                        <Pencil size={14} />
                      </button>
                      <button
                        className="icon-btn danger-hover"
                        onClick={() => setDel(v.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && (
            <div className="no-results">No VLANs match your search.</div>
          )}
        </div>
        <div className="table-foot">
          <span>
            Showing <b>{filtered.length}</b> of <b>{vlans.length}</b> VLANs
          </span>
          <span>
            <i className="green-dot" />
            Counts reflect modeled topology assignments
          </span>
        </div>
      </div>
      {modal !== false && (
        <VlanModal
          initial={modal && vlans.some((v) => v.id === modal.id) ? modal : undefined}
          existing={vlans}
          close={() => setModal(false)}
          save={save}
        />
      )}
      {del !== null && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-head">
              <div>
                <span className="section-kicker">CONFIRM ACTION</span>
                <h2>Delete VLAN {del}?</h2>
              </div>
              <button className="icon-btn" onClick={() => setDel(null)}>
                <X />
              </button>
            </div>
            <p>
              {nodes.filter((node) => node.data.vlan === `VLAN ${del}`).length
                ? `Reassign or remove the ${nodes.filter((node) => node.data.vlan === `VLAN ${del}`).length} modeled device(s) assigned to this VLAN before deleting it.`
                : "This removes the VLAN from the local demo configuration. This action cannot be undone."}
            </p>
            <div className="modal-actions">
              <button className="outline-btn" onClick={() => setDel(null)}>
                Cancel
              </button>
              <button
                className="danger-btn"
                onClick={() => {
                  const assigned = useNet.getState().nodes.filter((node) => node.data.vlan === `VLAN ${del}`);
                  if (assigned.length) {
                    setDel(null);
                    notify(`Cannot delete VLAN ${del}: reassign or remove its ${assigned.length} assigned device(s) first`);
                    return;
                  }
                  setVlans(vlans.filter((v) => v.id !== del));
                  setDel(null);
                  notify("VLAN deleted");
                }}
              >
                <Trash2 size={14} />
                Delete VLAN
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
function VlanModal({
  initial,
  close,
  save,
  existing,
}: {
  initial?: Vlan;
  close: () => void;
  save: (v: Vlan) => void;
  existing: Vlan[];
}) {
  const [error, setError] = useState("");
  const [form, setForm] = useState<Vlan>(
    initial || {
      id: 70,
      name: "",
      department: "Computer Science",
      subnet: "192.168.70.0/24",
      mask: "255.255.255.0",
      gateway: "192.168.70.1",
      devices: 0,
      color: "#5688ff",
      status: "Active",
      description: "",
    },
  );
  const update = (k: keyof Vlan, v: string | number) =>
    setForm({ ...form, [k]: v });
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <form
        className="modal"
        onSubmit={(e) => {
          e.preventDefault();
          const validation = validateVlanConfig(form, existing, initial?.id);
          if (validation) return setError(validation);
          setError("");
          save(form);
        }}
      >
        <div className="modal-head">
          <div>
            <span className="section-kicker">NETWORK SEGMENT</span>
            <h2>{initial ? "Edit VLAN" : "Create VLAN"}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={close}>
            <X />
          </button>
        </div>
        <div className="form-grid">
          <label>
            VLAN ID
            <input
              type="number"
              min="1"
              max="4094"
              required
              value={form.id}
              onChange={(e) => update("id", +e.target.value)}
            />
          </label>
          <label>
            VLAN name
            <input
              required
              value={form.name}
              placeholder="e.g. CSE-STAFF"
              onChange={(e) => update("name", e.target.value)}
            />
          </label>
          <label>
            Department
            <select
              value={form.department}
              onChange={(e) => update("department", e.target.value)}
            >
              {[
                "Computer Science",
                "Information Technology",
                "Electronics",
                "Mechanical",
                "Administration",
                "Library",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Network address
            <input
              required
              value={form.subnet}
              onChange={(e) => update("subnet", e.target.value)}
            />
          </label>
          <label>
            Subnet mask
            <input
              required
              value={form.mask}
              onChange={(e) => update("mask", e.target.value)}
            />
          </label>
          <label>
            Gateway
            <input
              required
              value={form.gateway}
              onChange={(e) => update("gateway", e.target.value)}
            />
          </label>
          <label>Estimated client capacity<input type="number" min="0" value={form.devices} onChange={(e) => update("devices", Math.max(0, Number(e.target.value)))} /></label>
          <label className="form-wide">Description<textarea value={form.description || ""} rows={3} placeholder="Purpose and access notes for this segment" onChange={(e) => update("description", e.target.value)} /></label>
        </div>
        {error && <div className="validation-error" role="alert"><AlertTriangle size={13} />{error}</div>}
        <div className="modal-actions">
          <button type="button" className="outline-btn" onClick={close}>
            Cancel
          </button>
          <button className="primary-btn">
            <Check size={15} />
            {initial ? "Save changes" : "Create VLAN"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Addressing() {
  const [ip, setIp] = useState("192.168.10.42"),
    [prefix, setPrefix] = useState(24);
  const result = useMemo(() => cidrInfo(ip, prefix), [ip, prefix]),
    valid = ipv4ToNumber(ip) !== null,
    vlans = useNet((s) => s.vlans), nodes = useNet((s) => s.nodes);
  const alloc = vlans.map((v) => ({
    id: v.id,
    name: v.department,
    ip: v.subnet,
    gateway: v.gateway,
    used: nodes.filter((node) => node.data.vlan === `VLAN ${v.id}`).length,
    capacity: cidrInfo(v.subnet.split("/")[0], Number(v.subnet.split("/")[1]))?.usable ?? 0,
    color: v.color,
  }));
  return (
    <>
      <Heading
        eyebrow="IP PLAN / SUBNETTING"
        title="IP Addressing"
        sub="Calculate IPv4 subnets and manage address allocation across departments."
        action={
          <span className="demo-pill">
            <i />
            LOCAL CALCULATOR
          </span>
        }
      />
      <div className="address-grid">
        <div className="panel calc-panel">
          <div className="panel-head">
            <div>
              <span className="section-kicker">SUBNET CALCULATOR</span>
              <h2>Configure address range</h2>
            </div>
            <ArrowDownUp size={18} />
          </div>
          <div className="input-label">IPv4 ADDRESS</div>
          <div className={`ip-input-wrap ${!valid ? "invalid" : ""}`}>
            <Network size={16} />
            <input
              value={ip}
              onChange={(e) => setIp(e.target.value)}
              aria-label="IPv4 address"
            />
            <span>/</span>
            <select
              value={prefix}
              onChange={(e) => setPrefix(+e.target.value)}
              aria-label="CIDR prefix"
            >
              {Array.from({ length: 33 }, (_, i) => (
                <option key={i} value={i}>
                  /{i}
                </option>
              ))}
            </select>
          </div>
          {!valid && (
            <div className="validation-error">
              <AlertTriangle size={13} />
              Enter a valid IPv4 address.
            </div>
          )}
          <div className="result-grid">
            {[
              ["Subnet mask", result?.mask],
              ["Network address", result?.network],
              ["Broadcast address", result?.broadcast],
              ["First usable IP", result?.first],
              ["Last usable IP", result?.last],
              ["Total addresses", result?.total.toLocaleString()],
              ["Usable hosts", result?.usable.toLocaleString()],
            ].map(([k, v]) => (
              <div className="result-tile" key={String(k)}>
                <span>{k}</span>
                <b>{valid ? v : "—"}</b>
              </div>
            ))}
          </div>
          <div className="subnet-visual">
            <div className="subnet-visual-head">
              <span className="section-kicker">
                ADDRESS RANGE VISUALIZATION
              </span>
              <span className="range-label">
                {valid
                  ? `${result?.network} – ${result?.broadcast}`
                  : "Invalid address"}
              </span>
            </div>
            <div className="range-track">
              <span className="range-net">
                Network
                <br />
                <b>{valid ? result?.network : "—"}</b>
              </span>
              <div className="range-usable">
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
                <small>
                  {valid
                    ? `${result?.usable.toLocaleString()} usable host addresses`
                    : "—"}
                </small>
              </div>
              <span className="range-net broadcast">
                Broadcast
                <br />
                <b>{valid ? result?.broadcast : "—"}</b>
              </span>
            </div>
            <div className="range-legend">
              <span>
                <i className="legend-network" />
                Network / broadcast
              </span>
              <span>
                <i className="legend-host" />
                Usable host range
              </span>
            </div>
          </div>
        </div>
        <div className="panel allocation-panel">
          <div className="panel-head">
            <div>
              <span className="section-kicker">CAMPUS ADDRESS PLAN</span>
              <h2>Department allocations</h2>
            </div>
            <span className="count-pill">{alloc.length} subnets</span>
          </div>
          <div className="allocation-list">
            {alloc.map((a) => (
              <div className="allocation-row" key={a.id}>
                <div className="allocation-top">
                  <span
                    className="allocation-color"
                    style={{ background: a.color }}
                  />
                  <div>
                    <b>{a.name}</b>
                    <small>
                      VLAN {a.id} · {a.ip}
                    </small>
                  </div>
                  <span className="allocation-usage">
                    {a.used}
                    <small> / {a.capacity}</small>
                  </span>
                </div>
                <div className="allocation-bar">
                  <i
                    style={{
                      width: `${Math.min(100, (a.used / Math.max(1, a.capacity)) * 100)}%`,
                      background: a.color,
                    }}
                  />
                </div>
                <div className="allocation-bottom">
                  <span>
                    Gateway <b>{a.gateway}</b>
                  </span>
                  <span>
                    {a.capacity ? Math.round((a.used / a.capacity) * 100) : 0}% allocated
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="panel address-table">
        <div className="section-title">
          <div>
            <span className="section-kicker">ACTIVE ASSIGNMENTS</span>
            <h2>IP allocation table</h2>
          </div>
          <button
            className="outline-btn"
            onClick={() =>
              downloadCsv("campusnet-ip-allocation.csv", [
                [
                  "Department",
                  "VLAN",
                  "Subnet",
                  "Gateway",
                  "Allocated",
                  "Capacity",
                ],
                ...alloc.map((a) => [
                  a.name,
                  String(a.id),
                  a.ip,
                  a.gateway,
                  String(a.used),
                  String(a.capacity),
                ]),
              ])
            }
          >
            <Download size={14} />
            Export CSV
          </button>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>DEPARTMENT</th>
                <th>VLAN</th>
                <th>SUBNET</th>
                <th>GATEWAY</th>
                <th>ALLOCATED</th>
                <th>UTILIZATION</th>
              </tr>
            </thead>
            <tbody>
              {alloc.map((a) => (
                <tr key={a.id}>
                  <td>
                    <span className="department-cell">
                      <i style={{ background: a.color }} />
                      {a.name}
                    </span>
                  </td>
                  <td>
                    <span className="id-chip">{a.id}</span>
                  </td>
                  <td className="mono-cell">{a.ip}</td>
                  <td className="mono-cell">{a.gateway}</td>
                  <td>{a.used} / {a.capacity}</td>
                  <td>
                    <div className="util-cell">
                      <div className="allocation-bar">
                        <i
                          style={{
                            width: `${Math.min(100, (a.used / Math.max(1, a.capacity)) * 100)}%`,
                            background: a.color,
                          }}
                        />
                      </div>
                      {a.capacity ? Math.round((a.used / a.capacity) * 100) : 0}%
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function Connectivity() {
  const [tab, setTab] = useState("PING"),
    [source, setSource] = useState("RTR-EDGE-01"),
    [dest, setDest] = useState("192.168.10.10"),
    [running, setRunning] = useState(false),
    [done, setDone] = useState(false),
    [result, setResult] = useState<{ ok: boolean; message: string; path: Node<Device>[] } | null>(null);
  const nodes = useNet((s) => s.nodes), edges = useNet((s) => s.edges), vlans = useNet((s) => s.vlans), history = useNet((s) => s.diagnostics), setDiagnostics = useNet((s) => s.setDiagnostics);
  const run = () => {
    const evaluated = simulateConnectivity(nodes, edges, vlans, source, dest);
    const path = evaluated.path.map((id) => nodes.find((node) => node.id === id)!).filter(Boolean);
    const { ok, reason: message } = evaluated;
    setRunning(true);
    setDone(false);
    setResult({ ok, message, path });
    setTimeout(() => {
      setRunning(false);
      setDone(true);
      setDiagnostics([`${ok ? "PASS" : "FAIL"} · ${tab} · ${dest} · ${message}`, ...history].slice(0, 8));
    }, 1200);
  };
  return (
    <>
      <Heading
        eyebrow="TOOLS / DIAGNOSTICS"
        title="Connectivity Lab"
        sub="Run simulated diagnostics to understand paths across your campus network."
        action={
          <span className="demo-pill amber">
            <AlertTriangle size={13} />
            SIMULATION MODE
          </span>
        }
      />
      <div className="simulation-banner">
        <Activity size={18} />
        <span>
          <b>Frontend simulation</b>
          <small>
            Results evaluate the local topology model only. No real packets are
            transmitted.
          </small>
        </span>
        <span className="sim-tag">DEMO ONLY</span>
      </div>
      <div className="connectivity-grid">
        <div className="panel test-panel">
          <div className="tabs">
            {["PING", "TRACEROUTE", "CONNECTIVITY TEST"].map((t) => (
              <button
                key={t}
                className={tab === t ? "active" : ""}
                onClick={() => {
                  setTab(t);
                  setDone(false);
                }}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="test-form">
            <label>
              SOURCE DEVICE
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
              >
                {nodes.map((n) => (
                  <option key={n.id}>{n.data.label}</option>
                ))}
              </select>
            </label>
            <label>
              DESTINATION IP OR DEVICE
              <input
                value={dest}
                onChange={(e) => setDest(e.target.value)}
                placeholder="192.168.10.10"
                list="modeled-destinations"
              />
              <datalist id="modeled-destinations">{nodes.map((node) => <option key={node.id} value={node.data.label} />)}{nodes.map((node) => <option key={`${node.id}-ip`} value={node.data.ip} />)}{vlans.map((vlan) => <option key={vlan.id} value={vlan.gateway} />)}</datalist>
            </label>
            <button
              className="primary-btn run-btn"
              onClick={run}
              disabled={running || !dest}
            >
              <Play size={15} />
              {running ? "Running simulation…" : `Run ${tab.toLowerCase()}`}
            </button>
          </div>
          <div className="terminal">
            <div className="terminal-head">
              <div>
                <i />
                <i />
                <i />
              </div>
              <span>{tab.toLowerCase()} — simulated terminal</span>
              <span className="terminal-sim">SIMULATED</span>
            </div>
            <div className="terminal-body">
              <p className="terminal-muted">
                CampusNet Diagnostic Console <span>v1.0.0-demo</span>
              </p>
              <p className="terminal-muted">
                This console generates simulated output only.
              </p>
              {running && (
                <p>
                  <span className="terminal-prompt">$</span> {tab.toLowerCase()}{" "}
                  {dest} <span className="terminal-cursor" />
                </p>
              )}
              {done && result && (
                <>
                  <p>
                    <span className="terminal-prompt">$</span>{" "}
                    {tab.toLowerCase()} {dest}
                  </p>
                  <p className={result.ok ? "terminal-success" : "terminal-error"}>{result.ok ? "✓" : "✕"} {result.message}</p>
                  {(tab === "TRACEROUTE" && result.ok
                    ? result.path.map((node, index) => [String(index + 1), node.data.ip, node.data.label, ""])
                    : result.ok ? [["1", dest, "Modeled destination", ""]] : []
                  ).map(([n, ip, time, extra]) => (
                    <p className="terminal-result" key={n}>
                      <span>
                        {tab === "TRACEROUTE" ? `${n}  ` : "Modeled path: "}
                        {ip}
                      </span>
                      <span>
                        {time} {extra}
                      </span>
                    </p>
                  ))}
                  <p className="terminal-muted">
                    Simulation only · no packets were transmitted
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
        <div className="lab-side">
          <div className="panel packet-panel">
            <div className="panel-head">
              <div>
                <span className="section-kicker">PACKET FLOW</span>
                <h2>Simulated route</h2>
              </div>
              <span className="path-status">
                <i />
                  {done ? (result?.ok ? "Reachable" : "Failed") : "Ready"}
              </span>
            </div>
            <div className={`packet-path ${running ? "animate" : ""}`}>
              <div className="path-device">
                <span>
                  <Router />
                </span>
                <b>{source}</b>
                <small>Source</small>
              </div>
              <div className="path-line">
                <i />
                <span>
                  <b />
                </span>
                <i />
                  <small>Topology model</small>
              </div>
              <div className="path-device">
                <span className="dest-icon">
                  <Globe2 />
                </span>
                <b>{dest}</b>
                <small>Destination</small>
              </div>
            </div>
            <div className="latency-cards"><div><small>MODELED DEVICES</small><b>{done && result?.ok ? result.path.length : "—"}</b></div><div><small>MODELED LINKS</small><b>{done && result?.ok ? Math.max(0, result.path.length - 1) : "—"}</b></div></div>
            <div className="simulation-note">
              <Shield size={14} />
              Topology simulation only · no RTT or packet loss measured
            </div>
          </div>
          <div className="panel history-panel">
            <div className="panel-head">
              <div>
                <span className="section-kicker">RECENT RUNS</span>
                <h2>Test history</h2>
              </div>
              <Clock3 size={15} />
            </div>
            {history.length ? (
              history.map((h, i) => {
                const [status, kind, destination, ...reason] = h.split(" · ");
                return <div className="history-row" key={i}>
                  <span className={`history-check ${status === "FAIL" ? "failed" : ""}`}>{status === "PASS" ? <Check size={12} /> : <X size={12} />}</span>
                  <b>{status}</b><span>{kind} · {destination}</span><small title={reason.join(" · ")}>{status === "PASS" ? "Reachable" : "Failed"}</small>
                </div>;
              })
            ) : (
              <div className="history-empty">
                Run a simulation to see results here.
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function Reports() {
  const nodes = useNet((s) => s.nodes),
    edges = useNet((s) => s.edges),
    vlans = useNet((s) => s.vlans),
    diagnostics = useNet((s) => s.diagnostics),
    [generated, setGenerated] = useState(false);
  const reportDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "long" }).format(new Date());
  const download = () => {
    downloadCsv("campusnet-report.csv", [
      ["CampusNet Network Report", "VGU Main Campus"],
      ["Summary", "Devices", String(nodes.length), "Connections", String(edges.length), "VLANs", String(vlans.length)],
      [], ["Device inventory"], ["Hostname", "Type", "IP address", "VLAN", "Status"],
      ...nodes.map((n) => [n.data.label, n.data.kind, n.data.ip, n.data.vlan || "Trunk / Native", n.data.status]),
      [], ["Topology connections"], ["Source", "Destination", "Link"],
      ...edges.map((edge) => [nodes.find((n) => n.id === edge.source)?.data.label || edge.source, nodes.find((n) => n.id === edge.target)?.data.label || edge.target, String(edge.label || "Link")]),
      [], ["VLAN configuration"], ["VLAN ID", "Name", "Department", "Network", "Mask", "Gateway", "Modeled devices", "Estimated client capacity", "Description"],
      ...vlans.map((v) => [String(v.id), v.name, v.department, v.subnet, v.mask, v.gateway, String(nodes.filter((node) => node.data.vlan === `VLAN ${v.id}`).length), String(v.devices), v.description || ""]),
      [], ["Recent simulated diagnostics"], ["Result"], ...diagnostics.map((entry) => [entry]),
    ]);
  };
  return (
    <>
      <Heading
        eyebrow="INSIGHTS / EXPORTS"
        title="Network Reports"
        sub="A presentation-ready summary of your campus network architecture."
        action={
          <button className="primary-btn" onClick={() => setGenerated(true)}>
            <Sparkles size={15} />
            Generate report
          </button>
        }
      />
      <div className="report-actions">
        <span>
          <i className="green-dot" />
          Report data reflects current local configuration.
        </span>
        <div>
          <button className="outline-btn" onClick={() => window.print()}>
            <FileText size={14} />
            Print report
          </button>
          <button className="outline-btn" onClick={download}>
            <Download size={14} />
            Download report
          </button>
        </div>
      </div>
      {generated && (
        <div className="generated-note">
          <Check size={15} />
          Report preview refreshed from current topology and VLAN configuration.
        </div>
      )}
      <article className="report-preview">
        <div className="report-brand">
          <div className="brand-mark">
            <Network size={18} />
          </div>
          <div>
            <b>
              CAMPUSNET <span>/ NETWORK ARCHITECTURE</span>
            </b>
            <small>VGU MAIN CAMPUS · DEMONSTRATION REPORT</small>
          </div>
          <span className="report-date">{reportDate.toUpperCase()}</span>
        </div>
        <div className="report-cover">
          <div>
            <span className="section-kicker">NETWORK OVERVIEW · 2026</span>
            <h2>
              VGU Main Campus
              <br />
              <span>Network Architecture</span>
            </h2>
            <p>
              Infrastructure summary, segmentation plan and addressing overview
              for the university campus.
            </p>
            <div className="cover-status">
              <i />
              Local configuration <span>·</span> {diagnostics.length} simulated checks <span>·</span> No live monitoring
            </div>
          </div>
          <div className="report-orb">
            <Network size={65} />
            <div className="orb-ring one" />
            <div className="orb-ring two" />
          </div>
        </div>
        <div className="report-kpis">
          {[
            [nodes.length, "Network devices"],
            [edges.length, "Topology links"],
            [vlans.length, "VLAN segments"],
            [diagnostics.length, "Saved diagnostic runs"],
          ].map(([n, t]) => (
            <div key={String(t)}>
              <b>{n}</b>
              <span>{t}</span>
            </div>
          ))}
        </div>
        <div className="report-content-grid">
          <div className="report-section">
            <span className="section-kicker">01 · ARCHITECTURE SUMMARY</span>
            <h3>Campus core and distribution</h3>
            <p>
              The current campus map contains {nodes.length} configured devices and {edges.length} links across {vlans.length} VLAN segments. Device inventory, adjacent links, department subnets and gateways below are generated from the saved local workspace. Diagnostic paths are simulated from this topology.
            </p>
            <div className="architecture-list">
              {[
                ["WAN edge", nodes.find((n) => n.data.kind === "Router") ? `${nodes.find((n) => n.data.kind === "Router")!.data.label} · ${nodes.find((n) => n.data.kind === "Router")!.data.ip}` : "Not configured"],
                ["Security perimeter", nodes.find((n) => n.data.kind === "Firewall") ? `${nodes.find((n) => n.data.kind === "Firewall")!.data.label} · ${nodes.find((n) => n.data.kind === "Firewall")!.data.ip}` : "Not configured"],
                ["Campus core", nodes.find((n) => n.data.kind === "Layer 3 Switch") ? `${nodes.find((n) => n.data.kind === "Layer 3 Switch")!.data.label} · ${nodes.find((n) => n.data.kind === "Layer 3 Switch")!.data.ip}` : "Not configured"],
                ["Shared services", `${nodes.filter((n) => n.data.kind === "Server" || n.data.kind === "Wireless AP").length} server / wireless devices`],
              ].map(([a, b]) => (
                <div key={a}>
                  <Check size={14} />
                  <span>
                    <b>{a}</b>
                    <small>{b}</small>
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="report-section">
            <span className="section-kicker">02 · DEVICE INVENTORY</span>
            <h3>Infrastructure at a glance</h3>
            <div className="inventory-list">
              {(
                [
                  [
                    "Routers",
                    nodes.filter((n) => n.data.kind === "Router").length,
                    Router,
                  ],
                  [
                    "Switches",
                    nodes.filter((n) => n.data.kind.includes("Switch")).length,
                    Network,
                  ],
                  [
                    "Security",
                    nodes.filter((n) => n.data.kind === "Firewall").length,
                    Shield,
                  ],
                  [
                    "Servers & wireless",
                    nodes.filter((n) =>
                      ["Server", "Wireless AP"].includes(n.data.kind),
                    ).length,
                    Server,
                  ],
                ] as [string, number, typeof Router][]
              ).map(([k, n, Icon]) => (
                <div key={String(k)}>
                  <Icon size={15} />
                  <span>{k}</span>
                  <b>{n}</b>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="report-section report-vlans">
          <span className="section-kicker">03 · DEVICE INVENTORY & TOPOLOGY</span>
          <h3>Configured devices and links</h3>
          <div className="table-scroll">
            <table><thead><tr><th>DEVICE</th><th>TYPE</th><th>IP ADDRESS</th><th>VLAN</th><th>CONNECTED TO</th></tr></thead>
              <tbody>{nodes.map((node) => <tr key={node.id}><td>{node.data.label}</td><td>{node.data.kind}</td><td className="mono-cell">{node.data.ip}</td><td>{node.data.vlan || "Trunk / Native"}</td><td>{edges.filter((edge) => edge.source === node.id || edge.target === node.id).map((edge) => nodes.find((n) => n.id === (edge.source === node.id ? edge.target : edge.source))?.data.label || "Unknown").join(", ") || "No links"}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
        <div className="report-section report-vlans">
          <span className="section-kicker">
            04 · VLAN CONFIGURATION & ADDRESS PLAN
          </span>
          <h3>Department segmentation</h3>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>VLAN</th>
                  <th>DEPARTMENT</th>
                  <th>NETWORK</th>
                  <th>GATEWAY</th>
                  <th>DEVICES</th>
                </tr>
              </thead>
              <tbody>
                {vlans.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <span className="id-chip">{v.id}</span>
                    </td>
                    <td>{v.department}</td>
                    <td className="mono-cell">{v.subnet}</td>
                    <td className="mono-cell">{v.gateway}</td>
                    <td>{nodes.filter((node) => node.data.vlan === `VLAN ${v.id}`).length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="report-section report-vlans">
          <span className="section-kicker">05 · SIMULATED DIAGNOSTICS</span>
          <h3>Recent connectivity checks</h3>
          {diagnostics.length ? <ul className="report-diagnostic-list">{diagnostics.map((entry, index) => <li key={`${entry}-${index}`}>{entry}</li>)}</ul> : <p>No diagnostic checks have been run in this workspace.</p>}
        </div>
        <div className="report-disclaimer">
          <Shield size={14} />
          Generated from the current browser workspace. Connectivity results are topology simulations; no live telemetry or packet transmission is included.
        </div>
      </article>
    </>
  );
}
function SettingsPage({ notify }: { notify: (s: string) => void }) {
  const defaults = { "Campus name": "VGU Main Campus", "Workspace region": "Jaipur, India", "Time zone": "Asia / Kolkata", Environment: "Demonstration" };
  const [settings, setSettings] = useState<Record<string, string>>(() => {
    try { return { ...defaults, ...JSON.parse(localStorage.getItem("campusnet-settings-v1") || "{}") }; }
    catch { localStorage.removeItem("campusnet-settings-v1"); return defaults; }
  });
  return (
    <>
      <Heading
        eyebrow="SYSTEM / PREFERENCES"
        title="Settings"
        sub="Manage your local CampusNet workspace preferences."
      />
      <div className="settings-grid">
        <div className="panel settings-card">
          <div className="panel-head">
            <div>
              <span className="section-kicker">WORKSPACE</span>
              <h2>Campus configuration</h2>
            </div>
            <Settings size={17} />
          </div>
          {Object.entries(settings).map(([a, b]) => (
            <label className="setting-row" key={a}>
              <span>{a}</span>
              <input value={b} onChange={(e) => setSettings((current) => ({ ...current, [a]: e.target.value }))} />
            </label>
          ))}
          <button
            className="primary-btn"
            onClick={() => { localStorage.setItem("campusnet-settings-v1", JSON.stringify(settings)); notify("Workspace settings saved locally"); }}
          >
            <Check size={15} />
            Save preferences
          </button>
          <button className="outline-btn" onClick={() => { localStorage.removeItem("campusnet-settings-v1"); setSettings(defaults); notify("Preferences restored to defaults"); }}>Restore default preferences</button>
        </div>
        <div className="panel settings-card">
          <div className="panel-head">
            <div>
              <span className="section-kicker">DATA & PRIVACY</span>
              <h2>Local demo data</h2>
            </div>
            <Shield size={17} />
          </div>
          <p className="settings-description">
            Your topology, VLANs, and diagnostic history are saved in this browser and persist after refresh.
            This prototype does not connect to a backend or external network
            devices.
          </p>
          <div className="setting-row">
            <span>Demo mode</span>
            <span className="live-badge">
              <i />
              Enabled
            </span>
          </div>
          <div className="setting-row">
            <span>Device telemetry</span>
            <span className="muted">Not connected</span>
          </div>
        </div>
      </div>
    </>
  );
}
function Docs({ go }: { go: (p: Page) => void }) {
  return (
    <>
      <Heading
        eyebrow="HELP / LEARN"
        title="Documentation"
        sub="A quick guide to presenting and exploring CampusNet."
      />
      <div className="docs-grid">
        {[
          [
            "01",
            "Design a topology",
            "Add modeled devices, drag them to position, select one to edit its hostname, IPv4, VLAN and description, and connect ports from one node handle to another. The topology is saved in this browser.",
            "Network Designer",
          ],
          [
            "02",
            "Segment with VLANs",
            "Create or edit VLAN IDs, department, subnet, mask, gateway and description. Device counts come from actual node assignments; estimated client capacity is separate.",
            "VLAN Management",
          ],
          [
            "03",
            "Plan IP addressing",
            "Enter IPv4 and a prefix from /0 through /32. The calculator reports masks, boundaries, usable ranges and host totals, including /31 and /32 edge cases.",
            "IP Addressing",
          ],
          [
            "04",
            "Run diagnostics",
            "Choose a modeled source and a device label, device IP or configured gateway. Results check saved links and VLAN routing assumptions; they do not send packets.",
            "Connectivity Lab",
          ],
        ].map(([n, title, body, link]) => (
          <button className="doc-card" key={n} onClick={() => go(link as Page)}>
            <span className="doc-num">{n}</span>
            <div>
              <h3>{title}</h3>
              <p>{body}</p>
              <span className="text-btn">
                Open workspace <ArrowRight size={13} />
              </span>
            </div>
          </button>
        ))}
      </div>
      <div className="simulation-banner docs-banner">
        <BookOpen size={18} />
        <span>
          <b>Prototype notes</b>
          <small>
            All data is for demonstration. Topology, VLAN and diagnostic actions
            run locally in the browser.
          </small>
        </span>
      </div>
    </>
  );
}
