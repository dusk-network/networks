# @dusk-network/networks

> [!IMPORTANT]
> **Moved & Archived:** As of `0.6.0`, `@dusk-network/networks` (npm) and `@dusk/networks` (JSR) are developed and published from [`dusk-network/app-core`](https://github.com/dusk-network/app-core/tree/main/packages/networks). This standalone repository is archived for historical reference (through `0.5.0`).

What the Dusk apps need to know about each Dusk network, in one place: endpoints, contract IDs, bridge routes, labels and the recipient blocklist, one JSON file per network, with the lookups the apps make in them. It holds data only: the rules the apps share (Sozu, DuskEVM's bridge calls, accounts, gas, reward-rate estimates and formats) are in [`@dusk-network/app-core`](https://github.com/dusk-network/app-core).

The web wallet, the wallet extension, the explorer and the bridge use it.

## Install

From npm:

```sh
npm i @dusk-network/networks
```

From JSR, where it's `@dusk/networks`:

```sh
npx jsr add @dusk/networks
deno add jsr:@dusk/networks
```

The entry points are the same on both, under each registry's name: `@dusk-network/networks/schema.json` on npm is `@dusk/networks/schema.json` on JSR.

## Entry points

| Import | What it gives |
|---|---|
| `@dusk-network/networks` | `networks`, `networkFor(chainId)`, `labelFor(net, id)`, `isBlocked(net, account)`, `blockedReason(net, account)`, `routes(net)`, `routeForAccount(net, account, direction)` |
| `@dusk-network/networks/networks/<name>.json` | `mainnet`, `testnet` or `devnet` as data |
| `@dusk-network/networks/schema.json` | The files' JSON Schema |

The root and the network files have their `.d.ts`. There are no runtime dependencies and no Node built-ins: the code imports only its own files. The networks are frozen.

## Using it

- Pin an exact version, and import it at build time. The extension bundles it like any other module, so nothing is fetched at runtime.
- Find the network by the chain ID the node gives in `/on/node/info` (0 local, 1 mainnet, 2 testnet, 3 devnet), never by hostname. A custom node then gets its network's contracts and labels.

```js
import { isBlocked, labelFor, networkFor, routeForAccount, routes } from "@dusk-network/networks";

const net = networkFor(info.chain_id); // null for a chain there's no file for
labelFor(net, contractId); // "Sozu relayer", or null
isBlocked(net, recipient); // the apps don't send to it
routes(net).filter((route) => route.running);
routeForAccount(net, transfer.to, "out"); // the route a transfer to one of the bridge's accounts is on, or null
```

`networkFor` gives null for a chain there's no file for. The other lookups take a network or its chain ID, and throw a TypeError for anything else.

## Read at runtime, not from here

The files hold the IDs an app starts from. These change without a release, so the apps read them live:

- Sozu's contracts behind its hub (`hub.contract(name)`): the guardian can name others at any time. The files' Sozu IDs are fallbacks until the hub answers.
- Sozu's fee rates and switches, from its substrate.
- DuskEVM's dispute games, and the portal's delays and respected game type.
- Dusk Domains' contracts, through its lens and its release manifest. The files only point at the manifest, with its sha256.

## Formats

Dusk contract IDs are lower-case hex without 0x. EVM addresses carry their EIP-55 checksum. Lux is a decimal string in the files, and a bigint in `routes`.

## Updating

1. Edit `networks/<name>.json`. `npm run validate` checks it against the schema, and `npm test` runs the rest.
2. DuskEVM's contracts come from [duskevm-genesis](https://github.com/dusk-network/duskevm-genesis): `node scripts/gen-duskevm.mjs <checkout>` writes them, and their labels. The name, endpoints, predeploys and drivers stay as written.
3. `node scripts/check-chain.mjs` reads each network once, through Multicall for Dusk: the hub must name the Sozu fallbacks, every other contract in the file must exist, and the Dusk Domains manifest must match its sha256. It asks the chain a route pays out on whether its payout address is an account that has sent transactions there. It sends nothing.
4. Release it, as below. The apps then bump their pin.

CI runs the version check, the schema, the tests, the type check (`npm run typecheck`), JSR's dry run (`npm run check:jsr`) and the genesis comparison on every push, and `check-chain` every week.

## Releasing

1. Set the new version in both `package.json` and `jsr.json`, and give it a section in `CHANGELOG.md`.
2. Tag the commit `vX.Y.Z` and push the tag.
3. The Publish workflow does the rest. It checks the tag against both versions, runs the tests, and publishes to JSR and to npm with provenance. Then it creates the GitHub release, from the version's CHANGELOG section and generated notes. Run again, it skips a registry that already has the version.

## Licence

MPL-2.0.
