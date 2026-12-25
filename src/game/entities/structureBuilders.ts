import type { StructureBuilding } from '../data/arena';
import type { Stone } from './Masonry';
import { addBlock, addColumn, addRubble, COLUMN_DRUMS, FOUNDATION, random } from './Site';
import type { Site } from './Site';

/** What of the structures in `data/structures.ts` never moves. Their front faces +Z. */
export const STRUCTURE_BUILDERS: Readonly<Record<StructureBuilding, (site: Site) => void>> = {
  moai: buildMoai,
  pedestal: buildPedestal,
  cage: buildCage,
  thicket: buildThicket,
  shrine: buildShrine,
  grove: buildGrove,
  oasis: buildOasis,
  pyramid: buildPyramid,
  stormTemple: buildStormTemple,
  crypt: buildCrypt,
  counter: buildCounter,
};

/** A large head on a low base. `StructureView` adds its eyes. */
function buildMoai(site: Site): void {
  addBlock(site, 0, -FOUNDATION, 0, 2.7, FOUNDATION + 0.35);
  const head: readonly Stone[] = [
    // The neck and the chin, which sticks out.
    { x: 0, y: 0.35, z: 0, width: 1.5, depth: 1.2, height: 0.8, topWidth: 1.6 },
    { x: 0, y: 0.95, z: 0.16, width: 1.4, depth: 1.35, height: 0.7, topWidth: 1.55 },
    // The cheeks, and the forehead above the hollows of the eyes.
    { x: 0, y: 1.65, z: 0, width: 1.6, depth: 1.2, height: 1.15, topWidth: 1.5 },
    { x: 0, y: 2.72, z: 0.1, width: 1.62, depth: 1.45, height: 0.32 },
    { x: 0, y: 3, z: 0, width: 1.5, depth: 1.2, height: 0.75, topWidth: 1.3, topDepth: 1 },
    // Nose, lips and ears.
    { x: 0, y: 1.6, z: 0.7, width: 0.46, depth: 0.5, height: 1.2, topWidth: 0.3, topDepth: 0.2 },
    { x: 0, y: 1.22, z: 0.84, width: 0.86, depth: 0.16, height: 0.2 },
    { x: 0.84, y: 1.5, z: -0.05, width: 0.2, depth: 0.42, height: 1.35 },
    { x: -0.84, y: 1.5, z: -0.05, width: 0.2, depth: 0.42, height: 1.35 },
    // The hat.
    { x: 0, y: 3.72, z: 0, width: 1.55, depth: 1.45, height: 0.6, sides: 9, color: 0x9c4a34 },
    { x: 0, y: 4.3, z: 0, width: 0.8, depth: 0.8, height: 0.3, sides: 9, color: 0x9c4a34 },
  ];
  for (const stone of head) {
    site.addStone(stone);
  }
  site.block(0, 0, 1.45);
  addRubble(site, 5);
}

/** Below something that floats. */
function buildPedestal(site: Site): void {
  site.addStone({
    x: 0,
    y: -FOUNDATION,
    z: 0,
    width: 1.5,
    depth: 1.5,
    height: FOUNDATION + 0.25,
    sides: 8,
  });
  site.addStone({
    x: 0,
    y: 0.25,
    z: 0,
    width: 0.85,
    depth: 0.85,
    topWidth: 0.7,
    topDepth: 0.7,
    height: 0.4,
    sides: 8,
  });
  site.block(0, 0, 0.6);
}

/** The floor of a cage, whose bars come from `StructureView`. */
function buildCage(site: Site): void {
  site.addStone({
    x: 0,
    y: -FOUNDATION,
    z: 0,
    width: 3.7,
    depth: 3.7,
    height: FOUNDATION + 0.3,
    sides: 10,
  });
  site.block(0, 0, 1.75);
  for (const [x, z] of [
    [2.1, -1.4],
    [-2.2, -1.1],
    [0.4, -2.4],
  ] as const) {
    site.addStone({
      x,
      y: -0.2,
      z,
      width: 0.7,
      depth: 0.7,
      height: random(0.9, 1.5),
      yaw: random(-0.4, 0.4),
      roll: random(-0.12, 0.12),
    });
    site.block(x, z, 0.45);
  }
}

/** Nothing to see but a few stones around a bush. */
function buildThicket(site: Site): void {
  addRubble(site, 6);
}

/** Six columns around an altar. */
function buildShrine(site: Site): void {
  const columns = 6;
  const radius = 3.9;
  site.addFloorStone({
    x: 0,
    y: -FOUNDATION,
    z: 0,
    width: 9.4,
    depth: 9.4,
    height: FOUNDATION + 0.05,
    sides: 16,
  });
  for (let i = 0; i < columns; i++) {
    // Turned by half a step, so that the front is open.
    const angle = ((i + 0.5) / columns) * Math.PI * 2;
    addColumn(site, Math.sin(angle) * radius, Math.cos(angle) * radius, {
      width: 0.9,
      height: 4.4,
      drums: i === 2 ? 2 : COLUMN_DRUMS,
    });
  }
  addBlock(site, 0, 0, 0, 1.7, 0.35);
  addBlock(site, 0, 0.35, 0, 1.05, 0.65);
  addBlock(site, 0, 1, 0, 1.35, 0.2);
  site.block(0, 0, 0.95);
  addRubble(site, 9);
}

/** Of the giant mushrooms: the stem, and the cap with its lighter underside. */
const CAPS = [
  { cap: 0x9a4fd0, under: 0xd9b8f0 },
  { cap: 0x4a8fd8, under: 0xb8daf4 },
  { cap: 0xc84a78, under: 0xf4bcd0 },
] as const;

/** Mushrooms as tall as trees around a clearing. */
function buildGrove(site: Site): void {
  const count = 7;
  for (let i = 0; i < count; i++) {
    const angle = ((i + random(-0.2, 0.2)) / count) * Math.PI * 2;
    const distance = random(4.9, 6.2);
    const isLarge = i % 2 === 0;
    const height = isLarge ? random(3, 4.4) : random(1.3, 2);
    addMushroom(site, Math.sin(angle) * distance, Math.cos(angle) * distance, height, i);
  }
  for (let i = 0; i < 9; i++) {
    const angle = random(0, Math.PI * 2);
    const distance = random(2.4, 6.6);
    const height = random(0.3, 0.6);
    addMushroom(site, Math.sin(angle) * distance, Math.cos(angle) * distance, height, i);
  }
}

function addMushroom(site: Site, x: number, z: number, height: number, index: number): void {
  const { cap, under } = CAPS[index % CAPS.length] ?? CAPS[0];
  const width = height * 0.95;
  const ground = site.groundAt(x, z, width * 0.2);
  const common = { x, z, sides: 9 };
  const stemWidth = width * 0.3;
  site.addStone({
    ...common,
    y: ground - 0.2,
    width: stemWidth,
    depth: stemWidth,
    topWidth: stemWidth * 0.7,
    topDepth: stemWidth * 0.7,
    height: height * 0.72 + 0.2,
    color: 0xe4d8c0,
  });
  const layers = [
    { y: 0.66, height: 0.08, lower: 0.72, upper: 1, color: under },
    { y: 0.74, height: 0.12, lower: 1, upper: 0.92, color: cap },
    { y: 0.86, height: 0.12, lower: 0.92, upper: 0.5, color: cap },
  ];
  for (const layer of layers) {
    site.addStone({
      ...common,
      y: ground + height * layer.y,
      height: height * layer.height,
      width: width * layer.lower,
      depth: width * layer.lower,
      topWidth: width * layer.upper,
      topDepth: width * layer.upper,
      color: layer.color,
    });
  }
  // The small ones are no more in the way than flowers.
  if (height > 1) {
    site.block(x, z, stemWidth * 0.6);
  }
}

/** Rocks and palms around the water, which comes from `StructureView`. */
function buildOasis(site: Site): void {
  const stones = 13;
  for (let i = 0; i < stones; i++) {
    const angle = ((i + random(-0.25, 0.25)) / stones) * Math.PI * 2;
    const distance = random(3.7, 4.2);
    const width = random(0.5, 1.1);
    site.addStone({
      x: Math.sin(angle) * distance,
      y: -0.2,
      z: Math.cos(angle) * distance * 0.9,
      width,
      depth: width * random(0.7, 1),
      topWidth: width * 0.7,
      topDepth: width * 0.6,
      height: random(0.35, 0.6),
      sides: 6,
      yaw: random(0, Math.PI),
    });
  }
  const palms = 5;
  for (let i = 0; i < palms; i++) {
    const angle = ((i + 0.5 + random(-0.2, 0.2)) / palms) * Math.PI * 2;
    const x = Math.sin(angle) * 5.5;
    const z = Math.cos(angle) * 5.2;
    site.addModel('palm', x, z, random(1, 1.4));
    site.block(x, z, 0.45);
  }
}

/** Steps with a golden tip, and a dark gate that leads nowhere. */
function buildPyramid(site: Site): void {
  const steps = 6;
  const width = 11.5;
  const stepHeight = 1.15;
  // Leaves room for the chest in front of it.
  const z = -3.4;
  for (let i = 0; i < steps; i++) {
    const lower = width * (1 - i / (steps + 0.6));
    site.addStone({
      x: 0,
      y: i === 0 ? -FOUNDATION : i * stepHeight,
      z,
      width: lower,
      depth: lower,
      topWidth: lower - 0.5,
      topDepth: lower - 0.5,
      height: i === 0 ? FOUNDATION + stepHeight : stepHeight,
    });
  }
  site.addStone({
    x: 0,
    y: steps * stepHeight,
    z,
    width: 1.1,
    depth: 1.1,
    topWidth: 0.05,
    topDepth: 0.05,
    height: 1.1,
    color: 0xffc93a,
  });
  const front = z + width / 2;
  site.addStone({ x: 0, y: 0, z: front - 0.2, width: 2.6, depth: 0.9, height: 2.6 });
  site.addStone({
    x: 0,
    y: 0,
    z: front + 0.12,
    width: 1.5,
    depth: 0.4,
    height: 1.9,
    color: 0x1c1512,
  });
  site.block(0, z, width / 2);
  const corner = width / 2 - 1;
  for (const x of [-corner, corner]) {
    for (const side of [-corner, corner]) {
      site.block(x, z + side, 1.35);
    }
  }
  for (const x of [-3, 3]) {
    addColumn(site, x, 4.6, { width: 0.8, height: 2.6, drums: x < 0 ? 2 : COLUMN_DRUMS });
  }
  addRubble(site, 8);
}

/** A ring of needles that lean toward an orb. */
function buildStormTemple(site: Site): void {
  const needles = 7;
  site.addFloorStone({
    x: 0,
    y: -FOUNDATION,
    z: 0,
    width: 9.6,
    depth: 9.6,
    height: FOUNDATION + 0.05,
    sides: 14,
  });
  for (let i = 0; i < needles; i++) {
    const angle = ((i + 0.5) / needles) * Math.PI * 2;
    const x = Math.sin(angle) * 5.9;
    const z = Math.cos(angle) * 5.9;
    // Its own X axis points outward, so that the roll leads inward.
    const lean = { x, z, yaw: angle - Math.PI / 2, roll: 0.14 };
    const height = i === 3 ? 2.2 : random(4.4, 5.4);
    site.addStone({
      ...lean,
      y: -0.4,
      width: 1.15,
      depth: 1.15,
      topWidth: 0.72,
      topDepth: 0.72,
      height,
    });
    site.block(x, z, 0.75);
  }
  addBlock(site, 0, 0, 0, 1.5, 0.4);
  site.addStone({
    x: 0,
    y: 0.4,
    z: 0,
    width: 1,
    depth: 1,
    topWidth: 0.6,
    topDepth: 0.6,
    height: 0.9,
    sides: 8,
  });
  site.block(0, 0, 0.85);
  addRubble(site, 8);
}

/** A small house for the dead, with its door toward +Z. */
function buildCrypt(site: Site): void {
  const dark = 0x15131c;
  const z = -0.9;
  site.addStone({ x: 0, y: -FOUNDATION, z, width: 5, depth: 4.6, height: FOUNDATION + 0.3 });
  site.addStone({ x: 0, y: 0.3, z, width: 4.1, depth: 3.7, height: 2.5 });
  site.addStone({ x: 0, y: 2.8, z, width: 4.7, depth: 4.3, height: 0.35 });
  site.addStone({
    x: 0,
    y: 3.15,
    z,
    width: 4.5,
    depth: 4,
    topWidth: 0.4,
    topDepth: 3.8,
    height: 1.3,
  });
  const front = z + 1.85;
  site.addStone({ x: 0, y: 0.3, z: front, width: 1.5, depth: 0.12, height: 1.95, color: dark });
  for (const side of [-1, 1]) {
    addColumn(site, side * 1.35, front + 0.55, { width: 0.42, height: 2.75 });
    // Lanterns in front of the steps.
    addBlock(site, side * 2.5, -0.2, 2.6, 0.6, 0.95);
    site.addStone({
      x: side * 2.5,
      y: 0.75,
      z: 2.6,
      width: 0.34,
      depth: 0.34,
      height: 0.34,
      color: 0xa8c4ff,
    });
    site.block(side * 2.5, 2.6, 0.4);
  }
  site.block(0, z, 2.35);
  site.block(1.5, z - 1.2, 1.1);
  site.block(-1.5, z - 1.2, 1.1);
  addRubble(site, 7);
}

/** A stone table. */
function buildCounter(site: Site): void {
  addBlock(site, 0, -FOUNDATION, 0, 1.1, FOUNDATION + 0.55);
  site.addStone({ x: 0, y: 0.55, z: 0, width: 1.6, depth: 1.25, height: 0.2 });
  site.block(0, 0, 0.8);
}
