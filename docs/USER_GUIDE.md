# CampusNet user guide

## Start the application

Install dependencies and run the Vite development server:

```bash
npm install
npm run dev
```

Open the localhost URL printed in the terminal. The default browser workspace demonstrates VGU Main Campus with 12 modeled devices, 11 links and six VLANs.

## Edit the topology

1. Open **Network Designer**.
2. Choose a device from the library to add it to the canvas, or drag it onto the canvas.
3. Drag devices to reposition them. Positions are stored with the topology.
4. Select a device to edit its hostname, IP address, description and VLAN assignment. IPv4 values must be valid and unique; a VLAN assignment requires a usable IP in that subnet.
5. Drag a source handle to another device's target handle to create a link. Self-links and duplicate links are rejected.
6. Select a linked device and use its interface list to disconnect a link. Removing a device also removes its links.
7. Use **Auto layout** to arrange nodes while retaining their links. **Reset** restores the demonstration topology.

## Manage VLANs

Open **VLAN Management** to create, edit, search, sort, export or delete VLANs. A VLAN requires a unique ID from 1 to 4094, a canonical network address in CIDR form, a matching subnet mask, a usable gateway and a non-overlapping subnet. Estimated client capacity must fit the subnet.

Modeled device counts come from actual node assignments. Estimated client capacity is planning input, not a count of configured nodes. To delete a VLAN that has assigned devices, reassign or remove those devices first. Editing a VLAN subnet updates assigned devices to available host addresses in that subnet.

## Calculate IPv4 subnets

Open **IP Addressing**, enter an IPv4 address and choose a prefix from `/0` through `/32`. Results include the subnet mask, network and broadcast addresses, first/last address, total addresses and usable hosts. `/31` counts both point-to-point addresses as usable, and `/32` represents one host address.

## Run connectivity simulations

In **Connectivity Lab**, choose a source device and enter a modeled device name, its IP address, or a configured VLAN gateway. Select Ping, Traceroute or Connectivity Test.

Results evaluate the saved topology path and VLAN configuration. Unmodeled IPs in a VLAN are reported as unowned addresses. Cross-VLAN reachability requires a modeled Layer 3 device on the path. The output is simulated; it does not send packets or report measured RTT or packet loss.

## Generate reports and CSVs

**Network Reports** uses the current local workspace for inventory, topology links, VLAN configuration and diagnostic history. Use **Print report** to open the browser print dialog, or **Download report** for a CSV. VLAN Management and IP Addressing also export their current tables as CSV.

## Local data

CampusNet stores workspace state and preferences in this browser profile. Refreshing the page preserves those values. Clearing site data resets the workspace to its built-in demonstration state. There is no server synchronization or account backup.
