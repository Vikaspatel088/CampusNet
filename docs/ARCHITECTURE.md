# CampusNet architecture

## Runtime structure

CampusNet is a single-page React application built with Vite. The browser owns all application state; there is no backend API or physical network integration.

```mermaid
flowchart TB
    Screens[Overview · Designer · VLANs · Addressing · Lab · Reports]
    Store[Zustand store]
    Storage[(localStorage)]
    Helpers[src/network.ts]
    Screens --> Store
    Store <--> Storage
    Screens --> Helpers
    Helpers --> Screens
```

`src/App.tsx` defines the screen components, device and VLAN types, default VGU demonstration model, persisted store, navigation and UI interactions. The state store contains:

- **Nodes:** React Flow device nodes, including identity, type, IPv4 address, VLAN, description, status metadata and canvas position.
- **Edges:** undirected topology links between node IDs, with presentation labels such as link rate or trunk marker.
- **VLANs:** VLAN ID, name, department, CIDR subnet, mask, gateway, estimated client capacity and description.
- **Diagnostics:** a short history of simulated outcomes.

The Zustand persistence layer uses a versioned `localStorage` entry and migration logic to update older demo state. Invalid persisted JSON is recovered to the demonstration workspace.

## Network helpers

`src/network.ts` holds pure logic shared by the screens and tests:

- Strict IPv4 parsing and number/string conversion.
- CIDR mask, network, broadcast, host-range and capacity calculations.
- Usable-host checks and VLAN address allocation.
- VLAN configuration and undirected connection validation.
- Breadth-first topology paths and model-based connectivity diagnostics.
- Workspace consistency findings and escaped CSV serialization.

`tests/network.test.mjs` covers these helpers with Node's built-in test runner. UI behavior remains in the React screens.

## Default topology model

```mermaid
flowchart TD
    Internet[Campus uplink] --> Router[RTR-EDGE-01]
    Router --> Firewall[FW-CORE-01]
    Firewall --> Core[SW-CORE-L3]
    Core --> Server[SRV-DHCP-01]
    Core --> AP[WAP-LIB-01 · VLAN 60]
    Core --> CSE[SW-CSE-01 · VLAN 10]
    Core --> IT[SW-IT-01 · VLAN 20]
    Core --> ECE[SW-ECE-01 · VLAN 30]
    Core --> MECH[SW-MECH-01 · VLAN 40]
    Core --> ADMIN[SW-ADMIN-01 · VLAN 50]
    CSE --> PC[PC-CSE-LAB-01 · VLAN 10]
```

The model has 12 nodes and 11 links. Links are undirected for path finding. A simulated inter-VLAN path requires a Router or Layer 3 Switch on the path. A destination IP inside a configured subnet is not considered reachable unless a modeled device owns it or it is the configured gateway and a Layer 3 Switch exists.

## Persistence and exports

Topology positions, nodes, links, VLANs and diagnostic history are stored in the browser. Settings use a separate local-storage key. CSV is generated on demand from current application state; reports include current device inventory, links, VLAN configuration and recent diagnostics.

## Trust boundary and limitations

All displayed configuration is a teaching model. No packet is emitted, no telemetry is collected, and no configuration is sent to network equipment. The model does not simulate ACLs, complete route tables, ARP, interface state or real packet timing. See [USER_GUIDE.md](USER_GUIDE.md) for operational interpretation.
