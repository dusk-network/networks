import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const NAMES = ["mainnet", "testnet", "devnet"];
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

describe("the package", () => {
  it("is an ES module with no runtime dependencies, under MPL-2.0", () => {
    assert.equal(pkg.name, "@dusk-network/networks");
    assert.equal(pkg.type, "module");
    assert.equal(pkg.license, "MPL-2.0");
    assert.equal(pkg.dependencies, undefined);
    assert.equal(pkg.devDependencies, undefined);
  });

  it("imports only its own files: no packages and no Node built-ins", () => {
    for (const file of readdirSync(new URL("../src/", import.meta.url)).filter((name) => name.endsWith(".js"))) {
      const source = readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8");
      const imported = [...source.matchAll(/\b(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map((match) => match[1]);

      assert.ok(imported.length > 0, file);

      for (const specifier of imported) {
        assert.match(specifier, /^\.\/(?:index|networks)\.js$|^\.\.\/networks\/[a-z]+\.json$/, `${file} imports ${specifier}`);
      }
    }
  });

  it("exports the networks and their lookups, with types, and the data", async () => {
    assert.deepEqual(Object.keys(pkg.exports), [".", "./networks/*.json", "./schema.json", "./package.json"]);

    for (const [entry, target] of Object.entries(pkg.exports)) {
      const paths = typeof target === "string" ? [target] : Object.values(target);

      for (const path of paths) {
        for (const file of path.includes("*") ? NAMES.map((name) => path.replace("*", name)) : [path]) {
          assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), `${entry}: ${file}`);
        }
      }
    }

    assert.match(pkg.exports["."].types, /\.d\.ts$/);

    // The package resolves itself by its own name, as an app would.
    const entry = await import("@dusk-network/networks");
    const { default: testnet } = await import("@dusk-network/networks/networks/testnet.json", { with: { type: "json" } });
    const { default: schema } = await import("@dusk-network/networks/schema.json", { with: { type: "json" } });

    assert.deepEqual(Object.keys(entry).sort(), [
      "blockedReason",
      "isBlocked",
      "labelFor",
      "networkFor",
      "networks",
      "routeForAccount",
      "routes",
    ]);
    // The declarations name what the code exports, and nothing more.
    assert.deepEqual(
      [...readFileSync(new URL("../src/index.d.ts", import.meta.url), "utf8").matchAll(/^export declare (?:const|function) (\w+)/gm)]
        .map((match) => match[1])
        .sort(),
      Object.keys(entry).sort()
    );
    assert.deepEqual(entry.networkFor(2), testnet);
    assert.equal(schema.title, "A Dusk network");
  });

  it("is the same package on JSR, as @dusk/networks, with the same entry points", () => {
    const jsr = JSON.parse(readFileSync(new URL("../jsr.json", import.meta.url), "utf8"));
    /** @type {Record<string, string>} */
    const npmExports = {};

    for (const [entry, target] of Object.entries(pkg.exports)) {
      if (entry === "./package.json") continue;

      const file = typeof target === "string" ? target : target.default;

      if (entry.includes("*")) {
        for (const name of NAMES) {
          npmExports[entry.replace("*", name)] = file.replace("*", name);
        }
      } else {
        npmExports[entry] = file;
      }
    }

    assert.equal(jsr.name, "@dusk/networks");
    assert.equal(jsr.version, pkg.version);
    assert.equal(jsr.license, pkg.license);
    assert.deepEqual(jsr.exports, npmExports);
    assert.deepEqual(
      [...jsr.publish.include].sort(),
      [...pkg.files.map((/** @type {string} */ f) => f.replace(/\/$/, "")), "LICENSE", "README.md"].sort()
    );
  });

  it("gives JSR the declarations npm uses", () => {
    const { default: file, types } = pkg.exports["."];
    const first = readFileSync(new URL(`../${file}`, import.meta.url), "utf8").split("\n")[0];

    assert.equal(first, `/* @ts-self-types="./${types.split("/").pop()}" */`);
  });

  it("packs only the code, the data, the types and the docs", () => {
    // npm 11 prints an array of packages, newer npm an object keyed by name.
    const report = JSON.parse(
      execFileSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], { cwd: root, encoding: "utf8" })
    );
    const packed = Array.isArray(report) ? report[0] : report[pkg.name];

    assert.deepEqual(packed.files.map((/** @type {{ path: string }} */ f) => f.path).sort(), [
      "CHANGELOG.md",
      "LICENSE",
      "README.md",
      "networks/devnet.json",
      "networks/mainnet.json",
      "networks/testnet.json",
      "package.json",
      "schema.json",
      "src/index.d.ts",
      "src/index.js",
      "src/network-file.d.ts",
      "src/networks.js",
    ]);
  });
});
