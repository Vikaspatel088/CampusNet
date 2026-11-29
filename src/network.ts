export function ipv4ToNumber(ip: string): number | null {
  const octets = ip.trim().split(".");
  if (octets.length !== 4 || octets.some((part) => !/^\d{1,3}$/.test(part))) return null;
  const values = octets.map(Number);
  if (values.some((part) => part > 255)) return null;
  return values.reduce((value, part) => value * 256 + part, 0);
}

export function numberToIpv4(value: number): string {
  return [24, 16, 8, 0].map((shift) => Math.floor(value / 2 ** shift) % 256).join(".");
}

export function cidrInfo(ip: string, prefix: number) {
  const value = ipv4ToNumber(ip);
  if (value === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) return null;
  const total = 2 ** (32 - prefix);
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const network = (value & mask) >>> 0;
  const broadcast = (network + total - 1) >>> 0;
  const usable = prefix <= 30 ? total - 2 : prefix === 31 ? 2 : 1;
  return {
    mask: numberToIpv4(mask),
    network: numberToIpv4(network),
    broadcast: numberToIpv4(broadcast),
    first: numberToIpv4(prefix <= 30 ? network + 1 : network),
    last: numberToIpv4(prefix <= 30 ? broadcast - 1 : broadcast),
    total,
    usable,
  };
}

export function isIpv4InCidr(ip: string, cidr: string): boolean {
  const [network, rawPrefix] = cidr.split("/");
  const prefix = Number(rawPrefix);
  const address = ipv4ToNumber(ip);
  const info = cidrInfo(network, prefix);
  return address !== null && info !== null && address >= ipv4ToNumber(info.network)! && address <= ipv4ToNumber(info.broadcast)!;
}

export function isUsableHostInCidr(ip: string, cidr: string, gateway?: string): boolean {
  const [network, rawPrefix] = cidr.split("/");
  const prefix = Number(rawPrefix), info = cidrInfo(network, prefix);
  return Boolean(info && isIpv4InCidr(ip, cidr) && ip !== gateway && (prefix > 30 || (ip !== info.network && ip !== info.broadcast)));
}

export type VlanDraftLike = { id: number; subnet: string; mask: string; gateway: string; devices: number };
export function validateVlanConfig(vlan: VlanDraftLike, existing: Array<Pick<VlanDraftLike, "id" | "subnet">>, editingId?: number): string | null {
  if (!Number.isInteger(vlan.id) || vlan.id < 1 || vlan.id > 4094) return "VLAN ID must be between 1 and 4094.";
  if (existing.some((entry) => entry.id === vlan.id && entry.id !== editingId)) return "That VLAN ID is already in use.";
  const [network, rawPrefix, extra] = vlan.subnet.trim().split("/");
  const prefix = Number(rawPrefix), info = extra === undefined ? cidrInfo(network, prefix) : null;
  if (!info || info.network !== network) return "Enter a valid network address in CIDR notation, such as 192.168.70.0/24.";
  if (vlan.mask.trim() !== info.mask) return `Subnet mask must match ${info.mask} for ${vlan.subnet}.`;
  if (!Number.isInteger(vlan.devices) || vlan.devices < 0 || vlan.devices > info.usable) return `This subnet supports ${info.usable} usable hosts, fewer than the ${vlan.devices} currently allocated.`;
  const start = ipv4ToNumber(info.network)!, end = ipv4ToNumber(info.broadcast)!;
  for (const entry of existing) {
    if (entry.id === editingId) continue;
    const [otherNetwork, otherPrefix, otherExtra] = entry.subnet.split("/");
    const other = otherExtra === undefined ? cidrInfo(otherNetwork, Number(otherPrefix)) : null;
    if (other && start <= ipv4ToNumber(other.broadcast)! && end >= ipv4ToNumber(other.network)!) return "This subnet overlaps an existing VLAN network.";
  }
  if (!isIpv4InCidr(vlan.gateway, vlan.subnet) || (prefix <= 30 && [info.network, info.broadcast].includes(vlan.gateway))) return "Gateway must be a usable address inside this subnet.";
  return null;
}

export function connectionError(source: string | null | undefined, target: string | null | undefined, edges: Array<{ source: string; target: string }>): string | null {
  if (!source || !target || source === target || edges.some((edge) => (edge.source === source && edge.target === target) || (edge.source === target && edge.target === source))) {
    return "Choose two different devices without an existing link";
  }
  return null;
}

type DeviceLike = { id: string; data: { label: string; kind: string; ip: string; vlan?: string } };
type VlanLike = { id: number; subnet: string; gateway: string };

export type ConnectivityResult = {
  ok: boolean;
  reason: string;
  path: string[];
};

export function simulateConnectivity(
  nodes: DeviceLike[],
  edges: Array<{ source: string; target: string }>,
  vlans: VlanLike[],
  sourceLabel: string,
  destination: string,
): ConnectivityResult {
  const source = nodes.find((node) => node.data.label === sourceLabel);
  if (!source) return { ok: false, reason: "Select a source device that exists in the topology.", path: [] };
  const sourceIp = ipv4ToNumber(source.data.ip);
  if (sourceIp === null) return { ok: false, reason: `${source.data.label} has an invalid or missing IPv4 address.`, path: [] };
  const sourceVlanId = source.data.vlan?.match(/\d+/)?.[0];
  const sourceVlan = sourceVlanId ? vlans.find((vlan) => vlan.id === Number(sourceVlanId)) : undefined;
  if (sourceVlanId && (!sourceVlan || !isUsableHostInCidr(source.data.ip, sourceVlan.subnet, sourceVlan.gateway))) {
    return { ok: false, reason: `${source.data.label} has an invalid IP or missing VLAN ${sourceVlanId} configuration.`, path: [] };
  }
  if (["Desktop", "Laptop", "Printer", "Wireless AP"].includes(source.data.kind) && !sourceVlan) {
    return { ok: false, reason: `${source.data.label} has no VLAN assignment.`, path: [] };
  }
  const target = nodes.find((node) => node.data.label.toLowerCase() === destination.trim().toLowerCase() || node.data.ip === destination.trim());
  let targetAnchor = target;
  let targetVlanId = target?.data.vlan?.match(/\d+/)?.[0];
  let targetVlan = targetVlanId ? vlans.find((vlan) => vlan.id === Number(targetVlanId)) : undefined;
  if (target) {
    if (ipv4ToNumber(target.data.ip) === null) return { ok: false, reason: `${target.data.label} has an invalid or missing IPv4 address.`, path: [] };
    if (targetVlanId && (!targetVlan || !isUsableHostInCidr(target.data.ip, targetVlan.subnet, targetVlan.gateway))) {
      return { ok: false, reason: `${target.data.label} has an invalid IP or missing VLAN ${targetVlanId} configuration.`, path: [] };
    }
    if (["Desktop", "Laptop", "Printer", "Wireless AP"].includes(target.data.kind) && !targetVlan) {
      return { ok: false, reason: `${target.data.label} has no VLAN assignment.`, path: [] };
    }
  } else {
    if (ipv4ToNumber(destination.trim()) === null) {
      return { ok: false, reason: `No device named “${destination.trim()}” exists in this topology.`, path: [] };
    }
    targetVlan = vlans.find((vlan) => vlan.gateway === destination.trim());
    if (targetVlan) {
      targetVlanId = String(targetVlan.id);
      targetAnchor = nodes.find((node) => node.data.kind === "Layer 3 Switch");
      if (!targetAnchor) return { ok: false, reason: `VLAN ${targetVlanId} gateway is configured, but no Layer 3 switch is modeled.`, path: [] };
    } else {
      const containingVlan = vlans.find((vlan) => isIpv4InCidr(destination.trim(), vlan.subnet));
      if (containingVlan) {
        const info = cidrInfo(containingVlan.subnet.split("/")[0], Number(containingVlan.subnet.split("/")[1]));
        if (!info || !isUsableHostInCidr(destination.trim(), containingVlan.subnet)) {
          return { ok: false, reason: `${destination.trim()} is a network or broadcast address, not a usable host.`, path: [] };
        }
        return { ok: false, reason: `${destination.trim()} is inside VLAN ${containingVlan.id}, but no modeled device owns that address.`, path: [] };
      }
      return { ok: false, reason: `${destination.trim()} is not assigned to a modeled device or configured VLAN gateway.`, path: [] };
    }
  }
  const path = topologyPath(nodes, edges, source.id, targetAnchor!.id);
  if (!path) return { ok: false, reason: `No topology path connects ${source.data.label} to ${targetAnchor!.data.label}.`, path: [] };
  if (targetVlanId && sourceVlanId && targetVlanId !== sourceVlanId && !path.some((id) => {
    const kind = nodes.find((node) => node.id === id)?.data.kind;
    return kind === "Router" || kind === "Layer 3 Switch";
  })) {
    return { ok: false, reason: `VLAN ${sourceVlanId} and VLAN ${targetVlanId} are isolated; no Layer 3 device is on the path.`, path };
  }
  return { ok: true, reason: `Modeled path found across ${Math.max(0, path.length - 1)} link(s).`, path };
}

export function auditWorkspace(nodes: DeviceLike[], edges: Array<{ id?: string; source: string; target: string }>, vlans: VlanLike[]) {
  const ids = new Set(nodes.map((node) => node.id));
  const issues: string[] = [];
  const seenIps = new Set<string>();
  let invalidIps = 0, duplicateIps = 0, invalidVlans = 0, invalidLinks = 0;
  for (const node of nodes) {
    if (ipv4ToNumber(node.data.ip) === null) invalidIps++;
    if (seenIps.has(node.data.ip)) duplicateIps++;
    seenIps.add(node.data.ip);
    const vlanId = node.data.vlan?.match(/\d+/)?.[0];
    if (["Desktop", "Laptop", "Printer", "Wireless AP"].includes(node.data.kind) && !vlanId) invalidVlans++;
    if (vlanId) {
      const vlan = vlans.find((entry) => entry.id === Number(vlanId));
      if (!vlan || !isUsableHostInCidr(node.data.ip, vlan.subnet, vlan.gateway)) invalidVlans++;
    }
  }
  const edgeKeys = new Set<string>();
  for (const edge of edges) {
    const key = [edge.source, edge.target].sort().join("|");
    if (!ids.has(edge.source) || !ids.has(edge.target) || edge.source === edge.target || edgeKeys.has(key)) invalidLinks++;
    edgeKeys.add(key);
  }
  if (invalidIps) issues.push(`${invalidIps} device${invalidIps === 1 ? " has" : "s have"} invalid IPv4 configuration`);
  if (duplicateIps) issues.push(`${duplicateIps} duplicate IPv4 address${duplicateIps === 1 ? "" : "es"}`);
  if (invalidVlans) issues.push(`${invalidVlans} device VLAN/IP assignment${invalidVlans === 1 ? " is" : "s are"} inconsistent`);
  if (invalidLinks) issues.push(`${invalidLinks} invalid or duplicate topology link${invalidLinks === 1 ? "" : "s"}`);
  return issues;
}

export function topologyPath(
  nodes: Array<{ id: string }>,
  edges: Array<{ source: string; target: string }>,
  from: string,
  to: string,
): string[] | null {
  const validIds = new Set(nodes.map((node) => node.id));
  if (!validIds.has(from) || !validIds.has(to)) return null;
  const queue = [from], previous = new Map<string, string | null>([[from, null]]);
  while (queue.length) {
    const current = queue.shift()!;
    if (current === to) break;
    for (const edge of edges) {
      const next = edge.source === current ? edge.target : edge.target === current ? edge.source : null;
      if (next && validIds.has(next) && !previous.has(next)) { previous.set(next, current); queue.push(next); }
    }
  }
  if (!previous.has(to)) return null;
  const path: string[] = [];
  for (let id: string | null = to; id; id = previous.get(id) ?? null) path.unshift(id);
  return path;
}

export function toCsv(rows: string[][]): string {
  return rows.map((row) => row.map((value) => `"${value.replace(/"/g, '""')}"`).join(",")).join("\n");
}

export function firstAvailableHost(cidr: string, gateway: string, blocked: string[] = []): string | null {
  const [network, rawPrefix] = cidr.split("/");
  const prefix = Number(rawPrefix), info = cidrInfo(network, prefix);
  if (!info) return null;
  const start = ipv4ToNumber(info.network)!, end = ipv4ToNumber(info.broadcast)!;
  const first = prefix <= 30 ? start + 1 : start;
  const last = prefix <= 30 ? end - 1 : end;
  const unavailable = new Set([gateway, ...blocked]);
  for (let value = first; value <= last; value++) {
    const candidate = numberToIpv4(value);
    if (!unavailable.has(candidate)) return candidate;
  }
  return null;
}
