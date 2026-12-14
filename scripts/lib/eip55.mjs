/**
 * An EVM address with its EIP-55 checksum, as the network files write one.
 * Keccak-256 is here because Node's crypto has only SHA3-256, whose padding
 * differs. It's for the scripts and the tests: the package publishes no
 * hashing.
 */

/** The round constants, as the Keccak reference gives them. */
const ROUND_CONSTANTS = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an,
  0x8000000080008000n, 0x000000000000808bn, 0x0000000080000001n,
  0x8000000080008081n, 0x8000000000008009n, 0x000000000000008an,
  0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n,
  0x8000000000008003n, 0x8000000000008002n, 0x8000000000000080n,
  0x000000000000800an, 0x800000008000000an, 0x8000000080008081n,
  0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];

/** Bytes absorbed per block: 1600 bits less twice the 256-bit output. */
const RATE = 136;

const LANE = (1n << 64n) - 1n;

/** @param {bigint} lane @param {number} n */
const rotate = (lane, n) => ((lane << BigInt(n)) | (lane >> BigInt(64 - n))) & LANE;

/**
 * Keccak-f[1600] on a state of 25 lanes, lane (x, y) at x + 5y.
 *
 * @param {bigint[]} s
 */
function permute(s) {
  for (const constant of ROUND_CONSTANTS) {
    // Theta: each column's parity, folded into its neighbours.
    const c = [0, 1, 2, 3, 4].map((x) => s[x] ^ s[x + 5] ^ s[x + 10] ^ s[x + 15] ^ s[x + 20]);

    for (let i = 0; i < 25; i++) s[i] ^= c[(i + 4) % 5] ^ rotate(c[(i + 1) % 5], 1);

    // Rho and pi: from (1, 0), each lane moves to (y, 2x + 3y), rotated by
    // the next triangular number.
    let [x, y, lane] = [1, 0, s[1]];

    for (let t = 0; t < 24; t++) {
      [x, y] = [y, (2 * x + 3 * y) % 5];
      [s[x + 5 * y], lane] = [rotate(lane, (((t + 1) * (t + 2)) / 2) % 64), s[x + 5 * y]];
    }

    // Chi: each lane with the two after it in its row.
    for (let row = 0; row < 25; row += 5) {
      const b = s.slice(row, row + 5);

      for (let i = 0; i < 5; i++) s[row + i] = b[i] ^ (~b[(i + 1) % 5] & b[(i + 2) % 5]);
    }

    // Iota.
    s[0] ^= constant;
  }
}

/**
 * @param {Uint8Array} bytes
 * @returns {Uint8Array} 32 bytes
 */
function keccak256(bytes) {
  // The message, then the padding: 0x01, zeros, and 0x80 in the last byte of
  // the last block (both in one byte when there's room for only one).
  const padded = new Uint8Array((Math.floor(bytes.length / RATE) + 1) * RATE);

  padded.set(bytes);
  padded[bytes.length] ^= 0x01;
  padded[padded.length - 1] ^= 0x80;

  const view = new DataView(padded.buffer);
  const state = new Array(25).fill(0n);

  for (let at = 0; at < padded.length; at += RATE) {
    for (let lane = 0; lane < RATE / 8; lane++) state[lane] ^= view.getBigUint64(at + 8 * lane, true);

    permute(state);
  }

  const out = new DataView(new ArrayBuffer(32));

  for (let lane = 0; lane < 4; lane++) out.setBigUint64(8 * lane, state[lane], true);

  return new Uint8Array(out.buffer);
}

/**
 * @param {string} address 0x and 40 hex digits, in any case
 * @returns {string}
 */
export function checksumAddress(address) {
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) {
    throw new TypeError("An EVM address is 0x and 20 bytes in hex");
  }

  const lower = address.slice(2).toLowerCase();
  const hash = keccak256(new TextEncoder().encode(lower));

  // A letter is upper case where its nibble of the hash is 8 or more.
  return `0x${Array.from(lower, (c, i) =>
    ((hash[i >> 1] >> (i % 2 ? 0 : 4)) & 0xf) >= 8 ? c.toUpperCase() : c
  ).join("")}`;
}
