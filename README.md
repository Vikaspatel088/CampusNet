# CampusNet — Smart Campus Network Designer

A light-first campus network planning and teaching application for designing network topologies, managing department VLANs, calculating IPv4 subnets, and exploring modeled connectivity.

![License](https://img.shields.io/badge/license-ISC-365FAD)
![React](https://img.shields.io/badge/React-19-438C83)
![TypeScript](https://img.shields.io/badge/TypeScript-7.0.2-24282D)
![Build](https://img.shields.io/badge/build-Vite-646CFF)

CampusNet ships with a VGU Main Campus example: **12 modeled devices, 11 links, and six department VLANs**. Its configuration and diagnostics run in the browser. It does not connect to campus hardware or transmit packets.

<p>
  <img src="docs/screenshots/01-overview.png" alt="CampusNet dashboard showing the VGU Main Campus modeled topology" width="100%">
</p>

## Project overview

CampusNet brings common computer-network planning exercises into one interactive workspace. Students can edit a visual network, assign devices to VLANs, inspect address ranges, and reason about connectivity from the saved topology. Reports and CSV exports reflect the current local workspace.

The project is a frontend demonstration, not a network monitoring or device-management platform. See [Technical limitations](#technical-limitations) before interpreting diagnostic results.

## Features

| Workspace | What it does |
| --- | --- |
| Overview | Shows current device, link and VLAN counts, configuration audit findings, and saved simulated checks. |
| Network Designer | Add, configure, move and remove modeled devices; connect devices from their handles; inspect and disconnect links; arrange the topology; persist changes in browser storage. |
| VLAN Management | Create, edit, search, sort, export and delete VLANs. Validates IDs, CIDR network, subnet mask, gateway, host capacity and overlap. Blocks deleting VLANs with assigned devices. |
| IP Addressing | Calculate masks, network and broadcast boundaries, first/last usable addresses, address totals and usable host counts for CIDR prefixes `/0` through `/32`. |
| Connectivity Lab | Simulate ping, traceroute and connectivity checks from modeled devices and links, VLAN assignments and layer-3 devices. Failure reasons are shown. |
| Network Reports | Summarize current inventory, topology links, VLAN configuration and saved simulated checks. Print through the browser or download CSV. |
| Settings and Documentation | Manage browser-local workspace preferences and read the in-app workflow guide. |

## Screenshots

Captured from the running application using a consistent 16:10 desktop viewport.

### Topology and device configuration

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/02-network-topology.png" alt="CampusNet interactive network topology canvas" width="100%">
      <strong>Interactive topology canvas</strong>
    </td>
    <td width="50%">
      <img src="docs/screenshots/03-device-inspector.png" alt="CampusNet router device inspector" width="100%">
      <strong>Device inspector and connection management</strong>
    </td>
  </tr>
</table>

### VLAN and IP addressing

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/04-vlan-management.png" alt="CampusNet VLAN management table" width="100%">
      <strong>Department VLAN management</strong>
    </td>
    <td width="50%">
      <img src="docs/screenshots/05-ip-addressing.png" alt="CampusNet IPv4 subnet calculator" width="100%">
      <strong>IPv4 subnet calculator and allocation</strong>
    </td>
  </tr>
</table>

### Diagnostics and reporting

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/06-connectivity-lab.png" alt="CampusNet modeled connectivity lab" width="100%">
      <strong>Modeled connectivity diagnostics</strong>
    </td>
    <td width="50%">
      <img src="docs/screenshots/07-network-reports.png" alt="CampusNet network reports workspace" width="100%">
      <strong>Inventory and network reports</strong>
    </td>
  </tr>
</table>

<p>
  <img src="docs/screenshots/08-settings.png" alt="CampusNet local workspace settings" width="100%">
</p>

The default VLAN plan is:

| VLAN | Department | Network | Gateway |
| ---: | --- | --- | --- |
| 10 | Computer Science | `192.168.10.0/24` | `192.168.10.1` |
| 20 | Information Technology | `192.168.20.0/24` | `192.168.20.1` |
| 30 | Electronics | `192.168.30.0/24` | `192.168.30.1` |
| 40 | Mechanical | `192.168.40.0/24` | `192.168.40.1` |
| 50 | Administration | `192.168.50.0/24` | `192.168.50.1` |
| 60 | Library | `192.168.60.0/24` | `192.168.60.1` |

## Technology

- React 19 and TypeScript
- Vite 6
- React Flow (`@xyflow/react`) for the topology canvas
- Zustand with browser `localStorage` persistence
- Recharts and Lucide React
- Node.js built-in test runner for pure network calculations and validation

## Architecture

```mermaid
flowchart LR
    U[User] --> UI[React workspaces]
    UI --> S[Zustand application state]
    S <--> L[(Browser localStorage)]
    UI --> N[Network calculation and validation helpers]
    N --> D[Modeled diagnostics and reports]
    D --> UI
```

There is no server tier. The Zustand store is the source of truth for the topology, VLANs and diagnostic history. Pure helpers in `src/network.ts` handle IPv4/CIDR math, connection paths, VLAN form validation, audit findings and CSV escaping. `src/App.tsx` contains the workspace screens, initial demonstration model and interactive flows.

For implementation details, see [Architecture](docs/ARCHITECTURE.md). For presentation and user workflows, see the [User guide](docs/USER_GUIDE.md).

## Run locally

Requirements: Node.js 20.19+ or 22.12+ and npm.

```bash
git clone https://github.com/Vikaspatel088/CampusNet.git
cd CampusNet
npm install
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

## Build and test

```bash
npm test
npm run build
npm run preview
```

`npm test` runs Node's test runner against IPv4 calculations, topology paths, VLAN and connection validation, address allocation, diagnostics and CSV formatting. `npm run build` runs TypeScript checking before creating the Vite production bundle in `dist/`.

## Project structure

```text
.
├── docs/
│   ├── ARCHITECTURE.md
│   └── USER_GUIDE.md
├── src/
│   ├── App.tsx
│   ├── network.ts
│   ├── light.css
│   ├── extras.css
│   └── styles.css
├── tests/
│   └── network.test.mjs
├── package.json
└── vite.config.ts
```

## Technical limitations

- Workspace data is local to the browser profile. There is no account system, server backup, or multi-user synchronization.
- Diagnostics are educational simulations. They do not transmit packets or measure real latency or packet loss.
- Connectivity uses saved links, VLAN assignments and modeled Layer 3 devices. It does not implement complete routing tables, ACLs, ARP, link-state protocols or hardware behavior.
- Device statuses are configuration labels, not live telemetry.
- VLAN client capacity is an estimate; the actual device count is derived from modeled node assignments.

## Future scope

Potential extensions include import/export of complete workspace snapshots, richer route and ACL modeling, and optional real-device integration behind an explicitly configured backend. These are not currently implemented.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for local development and review expectations. Keep network results honest about what is calculated or simulated, and add automated coverage for new calculation and validation rules.

## License

CampusNet is provided under the ISC license. See [LICENSE](LICENSE).

## Author

Vikas Kumar Patel
