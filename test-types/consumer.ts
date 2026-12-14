// Types only: `tsc -p test-types` checks that the .d.ts files give an app
// what the code returns. It isn't run.
import { blockedReason, isBlocked, labelFor, networkFor, networks, routeForAccount, routes, type Network, type NetworkRef, type Route } from "@dusk-network/networks";
import testnet from "@dusk-network/networks/networks/testnet.json" with { type: "json" };

const net: Network | null = networkFor(2);
const same: Network = testnet;
const ref: NetworkRef[] = [networks.mainnet, 1, 1n, "dusk:1"];
const label: string | null = labelFor(1, "0100");
const blocked: boolean = isBlocked(networks.mainnet, "x");
const reason: "compromised" | "scam" | null = blockedReason(1n, "x");
const list: ReadonlyArray<Route> = routes(networks.mainnet);
for (const route of list) {
  if (route.kind === "service") { const fee: bigint = route.feeLux; void fee; }
  if (route.kind === "migration") { const c: `0x${string}` = route.contract; void c; }
}
const duskEvmChain: number | undefined = net?.duskEvm?.chainId;
const duskEvmName: string | undefined = net?.duskEvm?.name;
const adapter: string | undefined = net?.duskEvm?.l1AdapterUrl;
const hub: string | undefined = net?.sozu?.hub;
const route: Route | null = routeForAccount(1, "x", "out");
const payout: `0x${string}` | null | undefined = route?.kind === "service" ? route.payoutAddress : undefined;
void [same, ref, label, blocked, reason, duskEvmChain, duskEvmName, adapter, hub, payout];
// @ts-expect-error a direction is "in" or "out"
routeForAccount(1, "x", "self");
// @ts-expect-error the networks are frozen
networks.mainnet.chainId = 2;
