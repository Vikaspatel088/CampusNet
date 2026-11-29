import test from "node:test";
import assert from "node:assert/strict";
import { auditWorkspace, cidrInfo, connectionError, firstAvailableHost, ipv4ToNumber, isIpv4InCidr, simulateConnectivity, topologyPath, toCsv, validateVlanConfig } from "../src/network.ts";

test("strict IPv4 validation", () => {
  assert.equal(ipv4ToNumber("192.168.10.42"), 3232238122);
  for (const value of ["256.1.1.1", "1.2.3", "1.2.3.4.5", "1.2.3.x", " 1.2.3.4x"]) assert.equal(ipv4ToNumber(value), null);
});

test("calculates /24 and /0 boundaries", () => {
  assert.deepEqual(cidrInfo("192.168.10.42", 24), {
    mask: "255.255.255.0", network: "192.168.10.0", broadcast: "192.168.10.255",
    first: "192.168.10.1", last: "192.168.10.254", total: 256, usable: 254,
  });
  assert.equal(cidrInfo("1.2.3.4", 0).network, "0.0.0.0");
  assert.equal(cidrInfo("1.2.3.4", 0).broadcast, "255.255.255.255");
});

test("calculates /8 and /16 boundaries", () => {
  assert.deepEqual([cidrInfo("192.168.10.42", 8).network, cidrInfo("192.168.10.42", 8).broadcast, cidrInfo("192.168.10.42", 8).usable], ["192.0.0.0", "192.255.255.255", 16777214]);
  assert.deepEqual([cidrInfo("192.168.10.42", 16).network, cidrInfo("192.168.10.42", 16).broadcast, cidrInfo("192.168.10.42", 16).usable], ["192.168.0.0", "192.168.255.255", 65534]);
});

test("/30, /31, /32 host rules", () => {
  assert.deepEqual([cidrInfo("10.0.0.3", 30).first, cidrInfo("10.0.0.3", 30).last, cidrInfo("10.0.0.3", 30).usable], ["10.0.0.1", "10.0.0.2", 2]);
  assert.deepEqual([cidrInfo("10.0.0.3", 31).first, cidrInfo("10.0.0.3", 31).last, cidrInfo("10.0.0.3", 31).usable], ["10.0.0.2", "10.0.0.3", 2]);
  assert.deepEqual([cidrInfo("10.0.0.3", 32).network, cidrInfo("10.0.0.3", 32).broadcast, cidrInfo("10.0.0.3", 32).usable], ["10.0.0.3", "10.0.0.3", 1]);
  assert.equal(cidrInfo("10.0.0.1", 33), null);
});

test("CIDR membership includes network and broadcast boundaries", () => {
  assert.equal(isIpv4InCidr("192.168.10.255", "192.168.10.0/24"), true);
  assert.equal(isIpv4InCidr("192.168.11.1", "192.168.10.0/24"), false);
  assert.equal(isIpv4InCidr("not-an-ip", "192.168.10.0/24"), false);
});

test("topology paths are undirected, shortest, and ignore stale links", () => {
  const nodes = ["router", "core", "access", "isolated"].map((id) => ({ id }));
  const edges = [{ source: "router", target: "core" }, { source: "core", target: "access" }, { source: "router", target: "access" }, { source: "ghost", target: "isolated" }];
  assert.deepEqual(topologyPath(nodes, edges, "router", "access"), ["router", "access"]);
  assert.deepEqual(topologyPath(nodes, edges, "access", "router"), ["access", "router"]);
  assert.equal(topologyPath(nodes, edges, "router", "isolated"), null);
});

test("CSV fields escape quotes and retain commas safely", () => {
  assert.equal(toCsv([["Department", "Name"], ["Research, Lab", 'Campus "North"']]), '"Department","Name"\n"Research, Lab","Campus ""North"""');
});

test("VLAN address allocation skips gateways, network boundaries, and assigned IPs", () => {
  assert.equal(firstAvailableHost("192.168.1.0/30", "192.168.1.1", ["192.168.1.2"]), null);
  assert.equal(firstAvailableHost("192.168.1.0/30", "192.168.1.1"), "192.168.1.2");
  assert.equal(firstAvailableHost("10.0.0.0/31", "10.0.0.0"), "10.0.0.1");
  assert.equal(firstAvailableHost("10.0.0.1/32", "10.0.0.1"), null);
});

test("VLAN validation rejects duplicate IDs, invalid masks, gateways, and overlapping networks", () => {
  const existing = [{ id: 10, subnet: "192.168.10.0/24" }];
  const draft = { id: 70, subnet: "192.168.70.0/24", mask: "255.255.255.0", gateway: "192.168.70.1", devices: 0 };
  assert.equal(validateVlanConfig(draft, existing), null);
  assert.match(validateVlanConfig({ ...draft, id: 10 }, existing), /already in use/);
  assert.match(validateVlanConfig({ ...draft, mask: "255.255.0.0" }, existing), /Subnet mask must match/);
  assert.match(validateVlanConfig({ ...draft, gateway: "192.168.71.1" }, existing), /Gateway must be a usable address/);
  assert.match(validateVlanConfig({ ...draft, subnet: "192.168.10.0/24", gateway: "192.168.10.1" }, existing), /overlaps/);
  assert.equal(validateVlanConfig({ ...draft, id: 10, subnet: existing[0].subnet, gateway: "192.168.10.1" }, existing, 10), null);
});

test("connection validation rejects self-links, missing endpoints, and duplicate undirected links", () => {
  const edges = [{ source: "a", target: "b" }];
  assert.equal(connectionError("a", "c", edges), null);
  assert.match(connectionError("a", "a", edges), /different devices/);
  assert.match(connectionError(null, "b", edges), /different devices/);
  assert.match(connectionError("b", "a", edges), /existing link/);
});

test("connectivity only succeeds for modeled devices or configured gateways on a valid path", () => {
  const vlans = [{ id: 10, subnet: "192.168.10.0/24", gateway: "192.168.10.1" }];
  const nodes = [
    { id: "router", data: { label: "RTR", kind: "Router", ip: "10.0.0.1" } },
    { id: "core", data: { label: "CORE", kind: "Layer 3 Switch", ip: "10.0.0.2" } },
    { id: "access", data: { label: "ACCESS", kind: "Layer 2 Switch", ip: "192.168.10.2", vlan: "VLAN 10" } },
    { id: "pc", data: { label: "PC-01", kind: "Desktop", ip: "192.168.10.10", vlan: "VLAN 10" } },
  ];
  const edges = [{ source: "router", target: "core" }, { source: "core", target: "access" }, { source: "access", target: "pc" }];
  assert.equal(simulateConnectivity(nodes, edges, vlans, "RTR", "192.168.10.10").ok, true);
  assert.equal(simulateConnectivity(nodes, edges, vlans, "RTR", "192.168.10.1").ok, true);
  assert.match(simulateConnectivity(nodes, edges, vlans, "RTR", "192.168.10.11").reason, /no modeled device/);
  assert.match(simulateConnectivity(nodes, edges.slice(0, 2), vlans, "RTR", "PC-01").reason, /No topology path/);
  assert.match(simulateConnectivity(nodes, edges, vlans, "PC-01", "bad-ip").reason, /No device named/);
});

test("workspace audit reports duplicate addresses, invalid assignments, and broken links", () => {
  const nodes = [
    { id: "a", data: { label: "A", kind: "Router", ip: "10.0.0.1" } },
    { id: "b", data: { label: "B", kind: "Router", ip: "10.0.0.1", vlan: "VLAN 90" } },
  ];
  const issues = auditWorkspace(nodes, [{ source: "a", target: "gone" }], []);
  assert.equal(issues.length, 3);
  assert.match(issues.join(" "), /duplicate IPv4/);
  assert.match(issues.join(" "), /VLAN\/IP assignment/);
  assert.match(issues.join(" "), /invalid or duplicate topology link/);
});
