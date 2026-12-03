// Thursday Ledger — entry for make.fun, news-image-20261203.
//
// The whole entry is one picture: entry.png, a newspaper front page
// for Thursday 3 December 2026. Kyiv counts 24 dead as strikes hit
// the German embassy; Kim Jong Un heads home by train after his
// first state visit in 44 years; November is the first month above
// 2C at +2.05C. Fourteen stories are drawn, thirty-six more are
// listed, and a date check closes the page.
//
// This program has a single duty: place that picture in the folder
// the grader names and show the copy is identical to the original.
// It reads nothing from the network, keeps no time, and draws
// nothing, so two runs in a row produce the same bytes.
//
// Run by hand with:
//   MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const MAX_SIDE = 1024;
const MAX_BYTES = 1024 * 1024;

// A short fingerprint of some bytes, for the log line at the end.
function fingerprint(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

// True when the bytes open with the eight bytes every PNG opens with.
function opensAsPng(bytes) {
  if (bytes.length < PNG_MAGIC.length) return false;
  return PNG_MAGIC.every((byte, i) => bytes[i] === byte);
}

// The picture's width and height sit in its IHDR chunk: width is the
// four big-endian bytes at offset 16, height the four at offset 20.
// The four bytes just before them, at offset 12, must spell IHDR;
// anything else is not a PNG header, even with the right magic.
function pngDimensions(bytes) {
  if (bytes.length < 24) return null;
  const chunkType = String.fromCharCode(
    bytes[12],
    bytes[13],
    bytes[14],
    bytes[15],
  );
  if (chunkType !== "IHDR") return null;
  const read32 = (at) =>
    ((bytes[at] << 24) |
      (bytes[at + 1] << 16) |
      (bytes[at + 2] << 8) |
      bytes[at + 3]) >>>
    0;
  return { width: read32(16), height: read32(20) };
}

// A whole PNG ends with its IEND chunk: four zero bytes for the
// length, then the letters IEND, then its checksum. A file cut short
// has no such ending, so demand it before trusting the picture.
function endsWithIend(bytes) {
  if (bytes.length < 12) return false;
  const tail = bytes.subarray(-12);
  return (
    tail[0] === 0 &&
    tail[1] === 0 &&
    tail[2] === 0 &&
    tail[3] === 0 &&
    tail[4] === 0x49 &&
    tail[5] === 0x45 &&
    tail[6] === 0x4e &&
    tail[7] === 0x44
  );
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function main() {
  const here = dirname(fileURLToPath(import.meta.url));
  const source = join(here, "entry.png");
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

  let picture;
  try {
    picture = readFileSync(source);
  } catch {
    fail(`Cannot read the front page image at ${source}`);
  }

  if (!opensAsPng(picture)) {
    fail(`${source} does not start with a PNG signature`);
  }

  const dims = pngDimensions(picture);
  if (dims === null) {
    fail(`${source} has no readable PNG header`);
  }
  if (!endsWithIend(picture)) {
    fail(`${source} is cut short: no IEND chunk at its end`);
  }
  if (dims.width > MAX_SIDE || dims.height > MAX_SIDE) {
    fail(
      `${source} is ${dims.width}x${dims.height}, past the ${MAX_SIDE}x${MAX_SIDE} cap`,
    );
  }

  const sizeOnDisk = statSync(source).size;
  if (sizeOnDisk > MAX_BYTES) {
    fail(`${source} is ${sizeOnDisk} bytes, past the 1 MiB cap`);
  }

  mkdirSync(outDir, { recursive: true });
  const landed = join(outDir, "entry.png");
  writeFileSync(landed, picture);

  // Read the delivered copy back and demand it be byte for byte the
  // picture that was sent: same length, same bytes throughout.
  const delivered = readFileSync(landed);
  if (!delivered.equals(picture)) {
    fail(`Delivered copy ${landed} differs from ${source}`);
  }

  console.log(
    `Delivered entry.png (${dims.width}x${dims.height}, ${picture.length} bytes, sha256 ${fingerprint(delivered)}) to ${landed}`,
  );
}

main();
