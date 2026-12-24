#!/usr/bin/env node
// Turns a short description of a diagram (JSON) into an .excalidraw file, and
// reports layout problems. No packages to install.
//   node draw.mjs diagram.json [-o diagram.excalidraw]
import { readFileSync, writeFileSync } from "node:fs";

import { pictureFor, shapeNames } from "./pictures.mjs";

const PLAIN = ["box", "service", "ellipse", "diamond", "text", "servers"];

const FONT = 20;
const SMALL = 16;
const LINE = 1.25;
const COLORS = {
  white: "transparent",
  blue: "#a5d8ff",
  green: "#b2f2bb",
  yellow: "#ffec99",
  red: "#ffc9c9",
  purple: "#d0bfff",
  orange: "#ffd8a8",
  gray: "#e9ecef",
};
const INK = "#1e1e1e";
const MUTED = "#868e96";

const fail = (message) => {
  console.error(`Error: ${message}`);
  process.exit(1);
};

// --- text -------------------------------------------------------------------

/** Widths of the characters from space to ~ in Excalidraw's font, at size 100. */
const WIDTHS = `
  40 31 37 78 72 93 72 22 44 40 53 55 26 41 27 56 66 43 70 61 59 62 64 56 64 63
  26 30 55 55 55 47 83 68 76 63 78 71 66 78 57 55 57 61 54 77 63 77 70 77 74 62
  86 73 59 79 63 56 83 47 59 50 51 67 60 58 56 50 61 54 50 56 57 24 33 53 23 66
  53 60 54 54 41 54 55 55 53 69 59 53 57 50 30 54 67`
  .trim()
  .split(/\s+/)
  .map((width) => Number(width) / 100);

const charWidth = (char) =>
  WIDTHS[char.codePointAt(0) - 32] ??
  (/[\u1100-\uffff]/.test(char) ? 1.05 : 0.7);
const lineWidth = (line, size) =>
  [...line].reduce((sum, char) => sum + charWidth(char), 0) * size;

const wrap = (text, size, max) =>
  String(text)
    .split("\n")
    .flatMap((paragraph) => {
      const lines = [];
      let line = "";
      for (const word of paragraph.split(" ")) {
        const next = line ? `${line} ${word}` : word;
        if (line && lineWidth(next, size) > max) {
          lines.push(line);
          line = word;
        } else {
          line = next;
        }
      }
      return [...lines, line];
    })
    .join("\n");

const measure = (text, size) => {
  const lines = text.split("\n");
  return {
    width: Math.ceil(
      Math.max(...lines.map((line) => lineWidth(line, size))) + size * 0.2,
    ),
    height: Math.ceil(lines.length * size * LINE),
  };
};

// --- Excalidraw elements ----------------------------------------------------

/** Same input, same file: keeps version control changes small. */
const hash = (text) => {
  let value = 2166136261;
  for (const char of text) {
    value = Math.imul(value ^ char.codePointAt(0), 16777619);
  }
  return value >>> 1;
};

const element = (id, type, box, extra = {}) => ({
  id,
  type,
  x: Math.round(box.x),
  y: Math.round(box.y),
  width: Math.round(box.width),
  height: Math.round(box.height),
  angle: 0,
  strokeColor: INK,
  backgroundColor: "transparent",
  fillStyle: "solid",
  strokeWidth: 2,
  strokeStyle: "solid",
  roughness: 1,
  opacity: 100,
  groupIds: [],
  frameId: null,
  roundness: null,
  seed: hash(id),
  version: 1,
  versionNonce: hash(`${id}!`),
  isDeleted: false,
  boundElements: [],
  updated: 1,
  link: null,
  locked: false,
  ...extra,
});

const textElement = (id, text, center, size, extra = {}) => {
  const { width, height } = measure(text, size);
  return element(
    id,
    "text",
    { x: center.x - width / 2, y: center.y - height / 2, width, height },
    {
      strokeWidth: 1,
      text,
      originalText: text,
      fontSize: size,
      fontFamily: 5,
      textAlign: "center",
      verticalAlign: "middle",
      containerId: null,
      autoResize: true,
      lineHeight: LINE,
      ...extra,
    },
  );
};

const arrowElement = (id, points, { from, to, dashed }) => {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return element(
    id,
    "arrow",
    {
      x: points[0].x,
      y: points[0].y,
      width: Math.max(...xs) - Math.min(...xs),
      height: Math.max(...ys) - Math.min(...ys),
    },
    {
      points: points.map((point) => [
        Math.round(point.x - points[0].x),
        Math.round(point.y - points[0].y),
      ]),
      strokeStyle: dashed ? "dashed" : "solid",
      lastCommittedPoint: null,
      startBinding: from ? { elementId: from, focus: 0, gap: 4 } : null,
      endBinding: to ? { elementId: to, focus: 0, gap: 4 } : null,
      startArrowhead: null,
      endArrowhead: "arrow",
      elbowed: false,
    },
  );
};

const bind = (target, id, type) => target.boundElements.push({ id, type });

// --- geometry ---------------------------------------------------------------

const grow = (box, by) => ({
  x: box.x - by,
  y: box.y - by,
  width: box.width + 2 * by,
  height: box.height + 2 * by,
});
const overlaps = (a, b) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

/** Does the segment from a to b touch the box? */
const hits = (a, b, box) => {
  let start = 0;
  let end = 1;
  for (const [p, d, min, max] of [
    [a.x, b.x - a.x, box.x, box.x + box.width],
    [a.y, b.y - a.y, box.y, box.y + box.height],
  ]) {
    if (d === 0) {
      if (p <= min || p >= max) {
        return false;
      }
    } else {
      const [t1, t2] = [(min - p) / d, (max - p) / d].sort((m, n) => m - n);
      start = Math.max(start, t1);
      end = Math.min(end, t2);
    }
  }
  return start < end;
};

const segments = (path) => path.slice(1).map((b, i) => [path[i], b]);

/** "reads" or "then the replicas", but not "reads and writes". */
const isRead = (label) =>
  /\b(read|replicas?\b|quer)/i.test(label) && !/\bwrit/i.test(label);

/** Do two paths cross, or run on top of each other? */
const clash = (first, second) => {
  let cost = 0;
  for (const [a, b] of segments(first)) {
    for (const [c, d] of segments(second)) {
      const side = (p, q, r) =>
        Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
      if (
        side(a, b, c) * side(a, b, d) < 0 &&
        side(c, d, a) * side(c, d, b) < 0
      ) {
        cost += 80;
      }
      for (const [along, across] of [
        ["x", "y"],
        ["y", "x"],
      ]) {
        const flat = a[across] === b[across] && c[across] === d[across];
        if (flat && Math.abs(a[across] - c[across]) < 10) {
          const shared =
            Math.min(
              Math.max(a[along], b[along]),
              Math.max(c[along], d[along]),
            ) -
            Math.max(
              Math.min(a[along], b[along]),
              Math.min(c[along], d[along]),
            );
          if (shared > 4) {
            cost += 600;
          }
        }
      }
    }
  }
  return cost;
};

/** The middle of a path, where Excalidraw puts an arrow's label. */
const middle = (path) => {
  if (path.length % 2) {
    return path[(path.length - 1) / 2];
  }
  const a = path[path.length / 2 - 1];
  const b = path[path.length / 2];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
};

// --- boxes and arrows -------------------------------------------------------

/** How far the copies behind a "servers" box stick out. */
const STACK = 12;

/**
 * A node's size, and how far below its top the row's center line runs.
 * A picture has its text below it, and the line runs through the picture.
 * Other shapes have their text inside.
 */
const sizeOf = (shape, picture, inner) => {
  if (picture) {
    return {
      width: Math.max(picture.width, inner.width),
      height: picture.height + 6 + inner.height,
      middle: picture.height / 2,
    };
  }
  const room = { ellipse: 1.35, diamond: 1.75 }[shape] ?? 1;
  const stack = shape === "servers" ? STACK : 0;
  const width = Math.max(shape === "text" ? 0 : 130, inner.width * room + 40);
  const height = Math.max(shape === "text" ? 0 : 66, inner.height * room + 32);
  return {
    width: width + stack,
    height: height + stack,
    middle: (height + stack) / 2,
  };
};

const drawBoxes = (spec, problems) => {
  const nodes = new Map();
  for (const node of spec.nodes ?? []) {
    if (!node.id || nodes.has(node.id)) {
      fail(`every node needs its own id (${JSON.stringify(node.id)})`);
    }
    if (
      !Array.isArray(node.at) ||
      node.at.length !== 2 ||
      !node.at.every((n) => Number.isFinite(n) && n >= 0 && n <= 50)
    ) {
      fail(`node "${node.id}" needs "at": [column, row], each from 0 to 50`);
    }
    if (node.items !== undefined && !Array.isArray(node.items)) {
      fail(`node "${node.id}": items must be a list, like ["A", "B"]`);
    }
    if (node.color && !(node.color in COLORS)) {
      fail(
        `node "${node.id}": color must be ${Object.keys(COLORS).join(", ")}`,
      );
    }
    const shape = String(node.shape ?? "box");
    const picture = pictureFor(shape, node.items);
    if (!picture && !PLAIN.includes(shape)) {
      fail(
        `node "${node.id}": there is no shape "${shape}". Use one of: ${[...PLAIN, ...shapeNames].join(", ")}`,
      );
    }
    const label = wrap(node.label ?? picture?.name ?? node.id, FONT, 220);
    const note = node.note ? wrap(node.note, SMALL, 230) : "";
    const text = measure(label, FONT);
    const noteSize = note ? measure(note, SMALL) : { width: 0, height: 0 };
    const inner = {
      width: Math.max(text.width, noteSize.width),
      height: text.height + (note ? noteSize.height + 6 : 0),
    };
    nodes.set(node.id, {
      ...node,
      shape,
      label,
      note,
      text,
      noteSize,
      inner,
      picture,
      ...sizeOf(shape, picture, inner),
    });
  }
  if (!nodes.size) {
    fail('the diagram needs "nodes"');
  }

  const arrows = (spec.arrows ?? []).map((arrow, index) => {
    for (const end of ["from", "to"]) {
      if (!nodes.has(arrow[end])) {
        fail(`arrow ${index + 1}: there is no node "${arrow[end]}"`);
      }
    }
    const label = arrow.label ? wrap(arrow.label, SMALL, 170) : "";
    return { ...arrow, label, size: label ? measure(label, SMALL) : null };
  });
  const groups = spec.groups ?? [];
  for (const group of groups) {
    if (!Array.isArray(group.nodes) || !group.nodes.length) {
      fail(`group "${group.label}" needs "nodes": a list of node ids`);
    }
    for (const id of group.nodes ?? []) {
      if (!nodes.has(id)) {
        fail(`group "${group.label}": there is no node "${id}"`);
      }
    }
  }

  // Columns are as wide as their widest node, rows as tall as their tallest.
  // Gaps leave room for arrow labels and group borders.
  const tracks = (axis, size, base) => {
    const all = [...nodes.values()];
    const first = Math.min(...all.map((n) => Math.floor(n.at[axis])));
    const last = Math.max(...all.map((n) => Math.ceil(n.at[axis])));
    /** Room a node needs before and after its center line. */
    const before = (n) => (axis === 0 ? n.width / 2 : n.middle);
    const after = (n) => (axis === 0 ? n.width / 2 : n.height - n.middle);
    const roomOf = (track, side) =>
      Math.max(20, ...all.filter((n) => n.at[axis] === track).map(side));
    const borderBetween = (track) =>
      groups.some((group) => {
        const at = group.nodes.map((id) => nodes.get(id).at[axis]);
        return (
          Math.ceil(Math.max(...at)) === track ||
          Math.floor(Math.min(...at)) === track + 1
        );
      });
    const centers = new Map();
    const gaps = [];
    let edge = 0;
    for (let i = first; i <= last; i += 1) {
      const span = roomOf(i, before) + roomOf(i, after);
      centers.set(i, edge + roomOf(i, before));
      const labels = arrows
        .filter(({ from, to, size: s }) => {
          const [a, b] = [nodes.get(from).at, nodes.get(to).at];
          const low = Math.min(a[axis], b[axis]);
          const high = Math.max(a[axis], b[axis]);
          return s && low < i + 1 && high > i && (axis === 0 || a[0] === b[0]);
        })
        .map(({ from, to, size: s }) => {
          const reach = Math.abs(
            nodes.get(from).at[axis] - nodes.get(to).at[axis],
          );
          return (s[size] + (axis === 0 ? 64 : 56)) / Math.max(1, reach);
        });
      // Nodes at a half position need room from their neighbors on each side.
      const halves = all
        .filter((n) => n.at[axis] > i && n.at[axis] < i + 1)
        .flatMap((n) =>
          all
            .filter(
              (other) =>
                (other.at[axis] === i || other.at[axis] === i + 1) &&
                Math.abs(other.at[1 - axis] - n.at[1 - axis]) < 1,
            )
            .map((other) => {
              const low = other.at[axis] === i;
              const part = Math.abs(n.at[axis] - other.at[axis]);
              const need = low
                ? after(other) + before(n) + 40
                : after(n) + before(other) + 40;
              return need / part - roomOf(i, after) - roomOf(i + 1, before);
            }),
        );
      const gap = Math.max(
        base + (borderBetween(i) ? (axis === 0 ? 40 : 60) : 0),
        ...labels,
        ...halves,
      );
      gaps.push(edge + span + gap / 2);
      edge += span + gap;
    }
    const at = (value) => {
      const low = Math.floor(value);
      const a = centers.get(low);
      const b = centers.get(low + 1) ?? a;
      return a + (b - a) * (value - low);
    };
    return { at, channels: [-55, ...gaps] };
  };
  const columns = tracks(0, "width", 80);
  const rows = tracks(1, "height", 70);
  for (const node of nodes.values()) {
    node.x = Math.round(columns.at(node.at[0]) - node.width / 2);
    node.y = Math.round(rows.at(node.at[1]) - node.middle);
  }

  const all = [...nodes.values()];
  all.forEach((a, i) =>
    all.slice(i + 1).forEach((b) => {
      if (overlaps(a, b)) {
        problems.push(
          `"${a.id}" and "${b.id}" overlap. Give them different "at" cells.`,
        );
      }
    }),
  );

  // Group borders go around their nodes, with a label on top.
  const borders = groups.map((group, index) => {
    const members = group.nodes.map((id) => nodes.get(id));
    const x = Math.min(...members.map((n) => n.x)) - 26;
    const y = Math.min(...members.map((n) => n.y)) - 48;
    const border = {
      id: `group-${index + 1}`,
      label: group.label ?? "",
      color: group.color,
      x,
      y,
      width: Math.max(...members.map((n) => n.x + n.width)) + 26 - x,
      height: Math.max(...members.map((n) => n.y + n.height)) + 26 - y,
    };
    for (const node of all) {
      if (!group.nodes.includes(node.id) && overlaps(border, node)) {
        problems.push(
          `"${node.id}" sits inside the group "${group.label}" but isn't in it. Move it, or add it to the group.`,
        );
      }
    }
    return border;
  });

  const pictureBox = (node) =>
    node.picture
      ? {
          x: node.x + (node.width - node.picture.width) / 2,
          y: node.y,
          width: node.picture.width,
          height: node.picture.height,
        }
      : node;

  /** One part of a node's picture, such as the primary, where it is drawn. */
  const partBox = (node, part) => {
    const { x, y } = pictureBox(node);
    return { ...part, x: x + part.x, y: y + part.y };
  };

  // Each arrow takes the cheapest path that stays clear of other nodes.
  const routed = [];
  const usedPorts = new Map();
  /** Where an arrow meets a node, `offset` along that side. */
  const port = (node, side, offset, primary) => {
    if (primary) {
      const x = primary.x + (0.5 + offset) * primary.width;
      const y = primary.y + (0.5 + offset) * primary.height;
      return {
        left: { x: primary.x - 4, y },
        right: { x: primary.x + primary.width + 4, y },
        top: { x, y: primary.y - 4 },
        bottom: { x, y: node.y + node.height + 4 },
      }[side];
    }
    const width = node.picture?.width ?? node.width;
    const height = node.middle * 2;
    const x = node.x + node.width / 2;
    const y = node.y + node.middle;
    return {
      left: { x: x - width / 2 - 4, y: y + offset * height },
      right: { x: x + width / 2 + 4, y: y + offset * height },
      top: { x: x + offset * width, y: node.y - 4 },
      bottom: { x: x + offset * width, y: node.y + node.height + 4 },
    }[side];
  };
  const out = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] };
  const leaves = (side, a, b) =>
    (b.x - a.x) * out[side][0] + (b.y - a.y) * out[side][1] > 0;
  const slides = (side, a, b) =>
    Math.abs((b.x - a.x) * out[side][0] + (b.y - a.y) * out[side][1]) <
    0.4 * Math.hypot(b.x - a.x, b.y - a.y);
  const paths = (p, q, s, t) => {
    const sideways = (side) => side === "left" || side === "right";
    const found = [[p, q]];
    if (sideways(s) && sideways(t)) {
      for (const x of columns.channels) {
        found.push([p, { x, y: p.y }, { x, y: q.y }, q]);
      }
    } else if (!sideways(s) && !sideways(t)) {
      for (const y of rows.channels) {
        found.push([p, { x: p.x, y }, { x: q.x, y }, q]);
      }
    } else {
      found.push([p, sideways(s) ? { x: q.x, y: p.y } : { x: p.x, y: q.y }, q]);
    }
    return found
      .map((path) =>
        path.filter(
          (point, i) =>
            !i || point.x !== path[i - 1].x || point.y !== path[i - 1].y,
        ),
      )
      .filter(
        (path) =>
          path.length > 1 &&
          leaves(s, path[0], path[1]) &&
          leaves(t, path.at(-1), path.at(-2)),
      );
  };

  for (const arrow of arrows) {
    const from = nodes.get(arrow.from);
    const to = nodes.get(arrow.to);
    if (from === to) {
      problems.push(
        `An arrow goes from "${from.id}" to itself. Use a note instead.`,
      );
      continue;
    }
    const offsets = (node) =>
      ["ellipse", "diamond"].includes(node.shape) ? [0] : [0, -0.25, 0.25];
    // Writes go to the primary. A read can go to any copy.
    const primary =
      to.picture?.primary && !isRead(arrow.label)
        ? partBox(to, to.picture.primary)
        : null;
    const solid = (node) =>
      node === to && primary
        ? [primary, partBox(to, to.picture.copies)]
        : [pictureBox(node)];
    let best = null;
    for (const s of Object.keys(out)) {
      for (const t of primary?.sides ?? Object.keys(out)) {
        for (const so of offsets(from)) {
          for (const to_ of offsets(to)) {
            const ports = [`${from.id}:${s}:${so}`, `${to.id}:${t}:${to_}`];
            const taken = ports.reduce(
              (n, key) => n + (usedPorts.get(key) ?? 0),
              0,
            );
            for (const path of paths(
              port(from, s, so),
              port(to, t, to_, primary),
              s,
              t,
            )) {
              const blocked = all.filter((node) =>
                segments(path).some(([a, b]) =>
                  node === from || node === to
                    ? solid(node).some((box) => hits(a, b, grow(box, -2)))
                    : hits(a, b, grow(node, 12)),
                ),
              );
              const [a, b] = [path[0], path.at(-1)];
              const diagonal = path.length === 2 && a.x !== b.x && a.y !== b.y;
              const at = middle(path);
              const label = arrow.size && {
                x: at.x - arrow.size.width / 2,
                y: at.y - arrow.size.height / 2,
                ...arrow.size,
              };
              const cost =
                blocked.length * 5000 +
                segments(path).reduce(
                  (sum, [m, n]) => sum + Math.hypot(n.x - m.x, n.y - m.y),
                  0,
                ) +
                path.length * 30 +
                // No tiny stubs: an arrowhead needs room.
                segments(path).filter(
                  ([m, n]) => Math.hypot(n.x - m.x, n.y - m.y) < 30,
                ).length *
                  400 +
                (diagonal ? 60 : 0) +
                // Meet a side head on, rather than sliding along it.
                (diagonal && (slides(s, a, b) || slides(t, b, a)) ? 500 : 0) +
                (Math.abs(so) + Math.abs(to_)) * 60 +
                // From below, the name is between the arrow and the primary.
                (primary && t === "bottom" ? 200 : 0) +
                taken * 150 +
                routed.reduce(
                  (sum, other) => sum + clash(path, other.path),
                  0,
                ) +
                (label
                  ? all.filter((node) => overlaps(grow(label, 4), node))
                      .length *
                      900 +
                    routed.filter(
                      (o) => o.box && overlaps(grow(label, 6), o.box),
                    ).length *
                      900
                  : 0);
              if (!best || cost < best.cost) {
                best = { cost, path, blocked, ports, box: label };
              }
            }
          }
        }
      }
    }
    if (!best) {
      problems.push(
        `No room for the arrow from "${from.id}" to "${to.id}". Move one of them.`,
      );
      continue;
    }
    if (best.blocked.length) {
      problems.push(
        `The arrow from "${from.id}" to "${to.id}" goes through "${best.blocked[0].id}". Move one of the three.`,
      );
    }
    if (best.box && all.some((node) => overlaps(best.box, node))) {
      problems.push(
        `The label "${arrow.label.replaceAll("\n", " ")}" covers a node. Shorten it, or leave an empty column or row there.`,
      );
    }
    best.ports.forEach((key) =>
      usedPorts.set(key, (usedPorts.get(key) ?? 0) + 1),
    );
    routed.push({ ...arrow, ...best, primary });
  }

  // Back to front: groups, arrows, nodes.
  const elements = [];
  for (const border of borders) {
    elements.push(
      element(border.id, "rectangle", border, {
        strokeColor: MUTED,
        strokeStyle: "dashed",
        strokeWidth: 1,
        roundness: { type: 3 },
        ...(border.color && COLORS[border.color] !== undefined
          ? { backgroundColor: COLORS[border.color], opacity: 40 }
          : {}),
      }),
    );
    if (border.label) {
      const size = measure(border.label, SMALL);
      elements.push(
        textElement(
          `${border.id}-label`,
          border.label,
          {
            x: border.x + 14 + size.width / 2,
            y: border.y + 10 + size.height / 2,
          },
          SMALL,
          { strokeColor: MUTED, textAlign: "left", verticalAlign: "top" },
        ),
      );
    }
  }
  const shapes = new Map();
  const nodeElements = [];
  for (const node of all) {
    // The box arrows hold on to: a picture without its text, or a "servers"
    // box without the copies behind it.
    const stack = node.shape === "servers" ? STACK : 0;
    const body = node.picture
      ? pictureBox(node)
      : {
          x: node.x,
          y: node.y + stack,
          width: node.width - stack,
          height: node.height - stack,
        };
    const center = { x: body.x + body.width / 2, y: body.y + body.height / 2 };
    const top = node.picture
      ? node.y + node.picture.height + 6
      : center.y - node.inner.height / 2;
    const groupIds =
      node.note || node.picture || node.shape === "servers"
        ? [`${node.id}-group`]
        : [];
    const id = `node-${node.id}`;
    if (node.shape === "text") {
      const shape = textElement(id, node.label, center, FONT);
      shapes.set(node.id, shape);
      nodeElements.push(shape);
      continue;
    }
    const type =
      { ellipse: "ellipse", diamond: "diamond" }[node.shape] ?? "rectangle";
    if (node.picture) {
      node.picture.parts.forEach((part, index) =>
        nodeElements.push(
          element(
            `${id}-part-${index + 1}`,
            part.type,
            { ...part, x: body.x + part.x, y: body.y + part.y },
            { ...part, x: body.x + part.x, y: body.y + part.y, groupIds },
          ),
        ),
      );
    }
    if (node.shape === "servers") {
      for (const back of [STACK, STACK / 2]) {
        nodeElements.push(
          element(
            `${id}-back-${back}`,
            "rectangle",
            { ...body, x: body.x + back, y: body.y - back },
            {
              backgroundColor:
                COLORS[node.color ?? "white"] === "transparent"
                  ? "#ffffff"
                  : COLORS[node.color],
              roundness: { type: 3 },
              groupIds,
            },
          ),
        );
      }
    }
    const shape = element(id, type, body, {
      backgroundColor:
        node.shape === "servers" && !node.color
          ? "#ffffff"
          : COLORS[node.color ?? "white"],
      roundness: type === "rectangle" ? { type: 3 } : null,
      groupIds,
      // An invisible box over a picture, for arrows to hold on to.
      ...(node.picture
        ? { opacity: 0, backgroundColor: "#ffffff", roundness: null }
        : {}),
    });
    shapes.set(node.id, shape);
    nodeElements.push(shape);
    if (node.note || node.picture) {
      // Excalidraw keeps one text in a shape, so text below a picture, and a
      // title with a note, are separate texts in the same group.
      nodeElements.push(
        textElement(
          `${id}-label`,
          node.label,
          { x: center.x, y: top + node.text.height / 2 },
          FONT,
          { groupIds },
        ),
      );
      if (node.note) {
        nodeElements.push(
          textElement(
            `${id}-note`,
            node.note,
            {
              x: center.x,
              y: top + node.text.height + 6 + node.noteSize.height / 2,
            },
            SMALL,
            { groupIds, strokeColor: "#495057" },
          ),
        );
      }
    } else {
      nodeElements.push(
        textElement(`${id}-label`, node.label, center, FONT, {
          containerId: id,
        }),
      );
      bind(shape, `${id}-label`, "text");
    }
  }
  /** An invisible box over the primary, for arrows to hold on to. */
  const primaryShape = (nodeId, box) => {
    const id = `node-${nodeId}:primary`;
    if (!shapes.has(id)) {
      const shape = element(id, "rectangle", box, {
        backgroundColor: "#ffffff",
        opacity: 0,
        groupIds: [`${nodeId}-group`],
      });
      shapes.set(id, shape);
      nodeElements.push(shape);
    }
    return shapes.get(id);
  };
  routed.forEach((arrow, index) => {
    const id = `arrow-${index + 1}`;
    const from = shapes.get(arrow.from);
    const to = arrow.primary
      ? primaryShape(arrow.to, arrow.primary)
      : shapes.get(arrow.to);
    const shape = arrowElement(id, arrow.path, {
      from: from.id,
      to: to.id,
      dashed: arrow.dashed,
    });
    bind(from, id, "arrow");
    bind(to, id, "arrow");
    elements.push(shape);
    if (arrow.label) {
      bind(shape, `${id}-label`, "text");
      elements.push(
        textElement(`${id}-label`, arrow.label, middle(arrow.path), SMALL, {
          containerId: id,
        }),
      );
    }
  });
  return [...elements, ...nodeElements];
};

// --- sequence diagrams ------------------------------------------------------

const drawSequence = (spec) => {
  if (!Array.isArray(spec.actors) || !spec.actors.length) {
    fail('a sequence diagram needs at least one entry in "actors"');
  }
  const actors = spec.actors.map((actor) =>
    typeof actor === "string"
      ? { id: actor, label: actor }
      : { label: actor.id, ...actor },
  );
  const order = new Map(actors.map((actor, index) => [actor.id, index]));
  const messages = (spec.messages ?? []).map((message, index) => {
    for (const end of ["from", "to"]) {
      if (!order.has(message[end])) {
        fail(`message ${index + 1}: there is no actor "${message[end]}"`);
      }
    }
    const label = wrap(message.label ?? "", SMALL, 260);
    return { ...message, label, size: measure(label, SMALL) };
  });
  for (const actor of actors) {
    if (actor.color && !(actor.color in COLORS)) {
      fail(
        `actor "${actor.id}": color must be ${Object.keys(COLORS).join(", ")}`,
      );
    }
    actor.label = wrap(actor.label, FONT, 200);
    actor.text = measure(actor.label, FONT);
    actor.width = Math.max(130, actor.text.width + 40);
  }
  const height = Math.max(60, ...actors.map((actor) => actor.text.height + 30));
  // Push actors apart until every label fits between its two lines.
  actors.forEach((actor, i) => {
    actor.x = i
      ? actors[i - 1].x + (actors[i - 1].width + actor.width) / 2 + 50
      : 0;
    for (const { from, to, size } of messages) {
      const [low, high] = [order.get(from), order.get(to)].sort(
        (a, b) => a - b,
      );
      if (high === i && low < high) {
        actor.x = Math.max(actor.x, actors[low].x + size.width + 40);
      }
      if (low === high && low === i - 1) {
        actor.x = Math.max(actor.x, actors[low].x + 60 + size.width + 30);
      }
    }
  });

  const lines = [];
  let y = height + 30;
  messages.forEach((message, index) => {
    const id = `message-${index + 1}`;
    const from = actors[order.get(message.from)];
    const to = actors[order.get(message.to)];
    y += message.size.height + 12;
    if (from === to) {
      const points = [
        { x: from.x, y },
        { x: from.x + 44, y },
        { x: from.x + 44, y: y + 30 },
        { x: from.x + 4, y: y + 30 },
      ];
      lines.push(
        arrowElement(id, points, { dashed: message.reply }),
        textElement(
          `${id}-label`,
          message.label,
          { x: from.x + 56 + message.size.width / 2, y: y + 15 },
          SMALL,
        ),
      );
      y += 54;
      return;
    }
    const step = Math.sign(to.x - from.x);
    lines.push(
      arrowElement(
        id,
        [
          { x: from.x + 4 * step, y },
          { x: to.x - 4 * step, y },
        ],
        { dashed: message.reply },
      ),
      textElement(
        `${id}-label`,
        message.label,
        { x: (from.x + to.x) / 2, y: y - message.size.height / 2 - 6 },
        SMALL,
      ),
    );
    y += 24;
  });
  const heads = actors.flatMap((actor) => {
    const id = `actor-${actor.id}`;
    const box = {
      x: actor.x - actor.width / 2,
      y: 0,
      width: actor.width,
      height,
    };
    const shape = element(id, "rectangle", box, {
      backgroundColor: COLORS[actor.color ?? "blue"],
      roundness: { type: 3 },
    });
    bind(shape, `${id}-label`, "text");
    return [
      element(
        `${id}-line`,
        "line",
        { x: actor.x, y: height, width: 0, height: y + 20 - height },
        {
          points: [
            [0, 0],
            [0, Math.round(y + 20 - height)],
          ],
          strokeColor: MUTED,
          strokeStyle: "dashed",
          strokeWidth: 1,
          startArrowhead: null,
          endArrowhead: null,
          startBinding: null,
          endBinding: null,
          lastCommittedPoint: null,
        },
      ),
      shape,
      textElement(
        `${id}-label`,
        actor.label,
        { x: actor.x, y: height / 2 },
        FONT,
        { containerId: id },
      ),
    ];
  });
  return [...heads, ...lines];
};

// --- main -------------------------------------------------------------------

const args = process.argv.slice(2);
const outFlag = args.indexOf("-o");
const output = outFlag >= 0 ? args.splice(outFlag, 2)[1] : null;
const input = args[0];
if (!input) {
  fail("usage: node draw.mjs diagram.json [-o diagram.excalidraw]");
}
let spec;
try {
  spec = JSON.parse(readFileSync(input, "utf8"));
} catch (error) {
  fail(`can't read ${input}: ${error.message}`);
}
const problems = [];
const elements = spec.actors ? drawSequence(spec) : drawBoxes(spec, problems);
if (spec.title) {
  const left = Math.min(...elements.map((e) => e.x));
  const top = Math.min(...elements.map((e) => e.y));
  const size = measure(spec.title, 28);
  elements.push(
    textElement(
      "title",
      spec.title,
      { x: left + size.width / 2, y: top - 40 - size.height / 2 },
      28,
      {
        textAlign: "left",
        verticalAlign: "top",
      },
    ),
  );
}
if (spec.notes !== undefined && !Array.isArray(spec.notes)) {
  fail('"notes" must be a list of texts');
}
if (spec.notes?.length) {
  // Side by side below the drawing, as wide as it is.
  const boxes = elements.filter((e) => e.opacity !== 0);
  const left = Math.min(...boxes.map((e) => e.x));
  const right = Math.max(...boxes.map((e) => e.x + e.width));
  const bottom = Math.max(...boxes.map((e) => e.y + e.height));
  const across = Math.min(
    spec.notes.length,
    Math.max(1, Math.floor((right - left) / 300)),
  );
  const width = Math.min(420, (right - left) / across - 30);
  let y = bottom + 50;
  for (let i = 0; i < spec.notes.length; i += across) {
    const row = spec.notes.slice(i, i + across).map((note) => {
      const text = wrap(note, SMALL, Math.max(260, width));
      return { text, size: measure(text, SMALL) };
    });
    row.forEach(({ text, size }, column) => {
      const x = left + column * (Math.max(260, width) + 30);
      elements.push(
        textElement(
          `note-${i + column + 1}`,
          text,
          { x: x + size.width / 2, y: y + size.height / 2 },
          SMALL,
          { textAlign: "left", verticalAlign: "top" },
        ),
      );
    });
    y += Math.max(...row.map(({ size }) => size.height)) + 24;
  }
}
const file = output ?? input.replace(/(\.json)?$/, ".excalidraw");
writeFileSync(
  file,
  `${JSON.stringify(
    {
      type: "excalidraw",
      version: 2,
      source: "https://scenedraw.app",
      elements,
      appState: { viewBackgroundColor: "#ffffff", gridSize: null },
      files: {},
    },
    null,
    1,
  )}\n`,
);
console.log(`Saved ${file}`);
console.log(
  problems.length
    ? `Fix these, then run it again:\n${problems.map((p) => `- ${p}`).join("\n")}`
    : "Layout checked: no overlaps, and no arrows through boxes.",
);
