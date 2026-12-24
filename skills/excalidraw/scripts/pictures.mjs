// Pictures for system design parts. Each one returns its size and its parts,
// as Excalidraw elements placed from its top left corner.
import { readFileSync } from "node:fs";

/** From the "System Design Components" library: see SHAPES-LICENSE.txt. */
const LIBRARY = JSON.parse(
  readFileSync(new URL("shapes.json", import.meta.url), "utf8"),
);

const LIGHT = "#e9ecef";
const GRAY = "#ced4da";
const DARK = "#868e96";
const BLUE = "#a5d8ff";
const ORANGE = "#ffc078";
const thin = { strokeWidth: 1, roughness: 0.7 };
const round = { roundness: { type: 3 } };

const rect = (x, y, width, height, backgroundColor = LIGHT, extra = {}) => ({
  type: "rectangle",
  x,
  y,
  width,
  height,
  backgroundColor,
  ...thin,
  ...extra,
});
const circle = (x, y, radius, backgroundColor = LIGHT, extra = {}) => ({
  type: "ellipse",
  x: x - radius,
  y: y - radius,
  width: radius * 2,
  height: radius * 2,
  backgroundColor,
  ...thin,
  ...extra,
});
const path = (points, extra = {}) => {
  const [x, y] = points[0];
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return {
    type: "line",
    x,
    y,
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
    points: points.map((p) => [p[0] - x, p[1] - y]),
    startArrowhead: null,
    endArrowhead: null,
    ...thin,
    ...extra,
  };
};
const arrow = (points, extra = {}) =>
  path(points, { type: "arrow", endArrowhead: "triangle", ...extra });
/** A size at which the text fits the width. */
const fit = (text, size, width) =>
  Math.min(size, Math.max(7, width / (String(text).length * 0.6)));
/** Text centered on a point. */
const words = (text, x, y, fontSize = 12, extra = {}) => {
  const width = Math.ceil(String(text).length * fontSize * 0.64) + 2;
  return {
    type: "text",
    x: x - width / 2,
    y: y - fontSize * 0.625,
    width,
    height: fontSize * 1.25,
    text: String(text),
    originalText: String(text),
    fontSize,
    fontFamily: 5,
    textAlign: "center",
    verticalAlign: "middle",
    lineHeight: 1.25,
    strokeWidth: 1,
    ...extra,
  };
};
const cylinder = (x, y, width, height, fill = GRAY) => {
  const cap = width * 0.1;
  const bottom = Array.from({ length: 9 }, (_, i) => {
    const angle = (Math.PI * i) / 8;
    return [
      x + width / 2 + (Math.cos(angle) * width) / 2,
      y + height - cap + Math.sin(angle) * cap,
    ];
  });
  return [
    path([[x, y + cap], [x + width, y + cap], ...bottom, [x, y + cap]], {
      backgroundColor: fill,
    }),
    {
      type: "ellipse",
      x,
      y,
      width,
      height: cap * 2,
      backgroundColor: "#ffffff",
      ...thin,
    },
  ];
};

/** Up to `most` names given by the diagram, or the usual ones. */
const names = (items, usual, most) =>
  (items?.length ? items : usual).slice(0, most).map(String);

/** A log of events. New ones go on the right. */
const stream = () => ({
  width: 150,
  height: 46,
  parts: [
    ...[0, 1, 2, 3, 4].map((i) =>
      rect(i * 25, 0, 25, 46, i === 4 ? BLUE : LIGHT),
    ),
    rect(125, 0, 25, 46, "transparent", { strokeStyle: "dashed" }),
  ],
});

/** Named topics, each a log of its own. */
const streamTopics = (items) => {
  const topics = names(items, ["topic 1", "topic 2", "topic N"], 6);
  return {
    width: 160,
    height: topics.length * 32 - 6,
    parts: topics.flatMap((name, row) => [
      rect(0, row * 32, 106, 26, LIGHT),
      words(name, 53, row * 32 + 13, fit(name, 14, 98)),
      rect(106, row * 32, 18, 26, "#ffffff"),
      rect(124, row * 32, 18, 26, BLUE),
      rect(142, row * 32, 18, 26, "transparent", { strokeStyle: "dashed" }),
    ]),
  };
};

/** The same log, split into numbered partitions. */
const streamPartitions = (items) => {
  const rows = names(items, ["P0", "P1", "Pn"], 5);
  const lengths = [6, 4, 5, 6, 4];
  const parts = rows.flatMap((name, row) => {
    const y = row * 30;
    const count = lengths[row];
    return [
      words(name, 14, y + 12, fit(name, 12, 28)),
      ...Array.from({ length: count }, (_, i) => [
        rect(30 + i * 22, y, 22, 24, i === count - 1 ? BLUE : LIGHT),
        words(i, 41 + i * 22, y + 12, 11),
      ]).flat(),
      rect(30 + count * 22, y, 22, 24, "transparent", {
        strokeStyle: "dashed",
      }),
    ];
  });
  return { width: 184, height: rows.length * 30 - 6, parts };
};

/** Consistent hashing: each key goes clockwise to the next server. */
const hashRing = (items) => {
  const servers = names(items, ["A", "B", "C", "D"], 6);
  const center = 86;
  const radius = 64;
  const at = (turn, r = radius) => [
    center + r * Math.sin(turn * 2 * Math.PI),
    center - r * Math.cos(turn * 2 * Math.PI),
  ];
  const step = 1 / servers.length;
  const parts = [
    circle(center, center, radius, "transparent", {
      strokeColor: DARK,
      strokeWidth: 2,
    }),
  ];
  servers.forEach((name, i) => {
    // A key a third of the way to the next server, and where it goes.
    const from = (i + 0.34) * step;
    const to = (i + 1) * step - 0.055;
    parts.push(
      arrow(
        [0, 0.5, 1].map((part) => at(from + (to - from) * part, radius - 17)),
        { strokeColor: "#e8590c", roundness: { type: 2 } },
      ),
      circle(...at(from), 6, ORANGE),
    );
  });
  servers.forEach((name, i) => {
    const [x, y] = at(i * step);
    parts.push(circle(x, y, 17, BLUE), words(name, x, y, fit(name, 14, 30)));
  });
  return { width: center * 2, height: center * 2, parts };
};

/** Rows with their own number of columns, like Cassandra or HBase. */
const wideColumnTable = () => ({
  width: 150,
  height: 88,
  parts: [5, 3, 4].flatMap((count, row) => [
    rect(0, row * 30, 38, 26, DARK),
    words("key", 19, row * 30 + 13, 12, { strokeColor: "#ffffff" }),
    ...Array.from({ length: count }, (_, i) => [
      rect(42 + i * 22, row * 30, 20, 26, GRAY),
      words(`c${i + 1}`, 52 + i * 22, row * 30 + 13, 11),
    ]).flat(),
  ]),
});

/** A table found by partition key and sort key, like DynamoDB. */
const keyValueTable = () => ({
  width: 150,
  height: 92,
  parts: [
    [0, 40, "PK", "u1", "u1", "u2"],
    [42, 40, "SK", "01", "02", "01"],
    [84, 66, "item", "{ }", "{ }", "{ }"],
  ].flatMap(([x, width, title, ...cells]) => [
    rect(x, 0, width, 22, DARK),
    words(title, x + width / 2, 11, 12, { strokeColor: "#ffffff" }),
    ...cells.flatMap((cell, i) => [
      rect(x, 24 + i * 23, width, 22, title === "item" ? GRAY : LIGHT),
      words(cell, x + width / 2, 35 + i * 23, 11),
    ]),
  ]),
});

/** Rows that differ in length. */
const wideColumn = () => ({
  width: 84,
  height: 98,
  parts: [
    ...cylinder(0, 0, 84, 98),
    ...[5, 3, 4].flatMap((count, row) =>
      Array.from({ length: count }, (_, i) =>
        rect(12 + i * 12, 34 + row * 16, 12, 11, i === 0 ? DARK : "#ffffff"),
      ),
    ),
  ],
});

/** Items found by their key. */
const keyValue = () => ({
  width: 84,
  height: 98,
  parts: [
    ...cylinder(0, 0, 84, 98),
    rect(34, 53, 34, 7, DARK),
    rect(52, 60, 5, 8, DARK),
    rect(62, 60, 5, 10, DARK),
    circle(26, 56, 13, DARK),
    circle(23, 56, 4, "#ffffff"),
  ],
});

/** Data kept close by, so it comes back fast. */
const cache = () => ({
  width: 84,
  height: 84,
  parts: [
    rect(0, 0, 84, 84, LIGHT, round),
    path(
      [
        [47, 12],
        [22, 47],
        [39, 47],
        [34, 72],
        [62, 34],
        [44, 34],
        [47, 12],
      ],
      { backgroundColor: YELLOW },
    ),
  ],
});

/** One data set split over several databases. */
const shards = (items) => {
  const parts = names(items, ["1", "2", "N"], 5);
  return {
    width: parts.length * 62 - 8,
    height: 74,
    parts: parts.flatMap((name, i) => [
      ...cylinder(i * 62, 0, 54, 74),
      words(name, i * 62 + 27, 42, fit(name, 14, 48)),
    ]),
  };
};

/**
 * A database that takes writes and copies them to others. Arrows into it go to
 * `primary`, from one of its `sides`, and keep clear of the `copies`.
 */
const replicas = (items) => {
  const [first, ...rest] = names(
    items,
    ["primary", "replica 1", "replica N"],
    4,
  );
  const step = 62;
  const height = Math.max(rest.length * step - 8, 74);
  const middle = height / 2;
  return {
    width: 182,
    height,
    primary: {
      x: 0,
      y: middle - 37,
      width: 70,
      height: 74,
      sides: ["left", "top", "bottom"],
    },
    copies: { x: 74, y: 0, width: 108, height },
    parts: [
      ...cylinder(0, middle - 37, 70, 74, BLUE),
      words(first, 35, middle + 6, fit(first, 13, 64)),
      ...rest.flatMap((name, i) => {
        const y = height / 2 + (i - (rest.length - 1) / 2) * step;
        return [
          arrow([
            [74, middle + (y - middle) * 0.3],
            [108, y],
          ]),
          ...cylinder(114, y - 27, 68, 54),
          words(name, 148, y + 4, fit(name, 13, 62)),
        ];
      }),
    ],
  };
};

/** Shards that each have a primary and a replica. */
const shardedReplicas = (items) => {
  const shardNames = names(items, ["shard 1", "shard 2", "shard N"], 5);
  const width = shardNames.length * 74 - 8;
  return {
    width,
    height: 142,
    primary: { x: 0, y: 0, width, height: 62, sides: ["left", "top", "right"] },
    copies: { x: 0, y: 64, width, height: 78 },
    parts: shardNames.flatMap((name, i) => [
      ...cylinder(i * 74, 0, 66, 62, BLUE),
      words(name, i * 74 + 33, 36, fit(name, 13, 60)),
      arrow([
        [i * 74 + 33, 64],
        [i * 74 + 33, 82],
      ]),
      ...cylinder(i * 74, 86, 66, 56),
      words("replica", i * 74 + 33, 119, 13),
    ]),
  };
};

/** Tables in one big store. It shows no internals: products differ inside. */
const warehouse = () => ({
  width: 120,
  height: 92,
  parts: [
    ...cylinder(0, 0, 120, 92),
    ...[0, 1, 2, 3].flatMap((column) => [
      rect(24 + column * 18, 34, 18, 12, BLUE),
      rect(24 + column * 18, 46, 18, 12, "#ffffff"),
      rect(24 + column * 18, 58, 18, 12, "#ffffff"),
    ]),
  ],
});

/** Separate compute for each kind of work, on top of shared storage. */
const warehouseCompute = (items) => {
  const groups = names(items, ["compute 1", "compute 2", "compute N"], 4);
  const width = groups.length * 84 - 8;
  return {
    width,
    height: 122,
    parts: [
      ...groups.flatMap((name, i) => [
        rect(i * 84, 0, 76, 34, BLUE, round),
        words(name, i * 84 + 38, 17, fit(name, 13, 68)),
        path(
          [
            [i * 84 + 38, 35],
            [i * 84 + 38, 53],
          ],
          { strokeColor: DARK },
        ),
      ]),
      rect(0, 54, width, 68, LIGHT),
      words("storage", width / 2, 68, 13),
      ...Array.from({ length: Math.floor((width - 12) / 21) }, (_, i) =>
        rect(
          (width - Math.floor((width - 12) / 21) * 21 + 5) / 2 + i * 21,
          82,
          16,
          32,
          GRAY,
        ),
      ),
    ],
  };
};

/** Change data capture: each change to a database, in order. */
const changeCapture = () => ({
  width: 132,
  height: 74,
  parts: [
    ...cylinder(0, 0, 58, 74),
    arrow([
      [62, 38],
      [84, 38],
    ]),
    ...[8, 29, 50].map((y, i) => rect(90, y, 42, 17, i === 2 ? BLUE : LIGHT)),
  ],
});

/** A store you search by words. */
const searchIndex = () => ({
  width: 84,
  height: 98,
  parts: [
    ...cylinder(0, 0, 84, 98),
    path(
      [
        [49, 65],
        [62, 79],
      ],
      { strokeWidth: 4 },
    ),
    circle(39, 53, 16, "#ffffff", { strokeWidth: 2 }),
  ],
});

/** A bucket of tokens: each request takes one. */
const rateLimiter = () => ({
  width: 96,
  height: 104,
  parts: [
    circle(48, 8, 8, ORANGE),
    arrow([
      [48, 19],
      [48, 34],
    ]),
    path(
      [
        [0, 30],
        [14, 104],
        [82, 104],
        [96, 30],
      ],
      { strokeWidth: 2 },
    ),
    path(
      [
        [6, 62],
        [14, 104],
        [82, 104],
        [90, 62],
        [6, 62],
      ],
      { backgroundColor: LIGHT, strokeColor: DARK },
    ),
    ...[
      [30, 74],
      [50, 72],
      [68, 76],
      [28, 93],
      [48, 92],
      [67, 94],
    ].map(([x, y]) => circle(x, y, 8, ORANGE)),
  ],
});

/**
 * These are our own drawings. AWS's guidelines ask others not to copy its
 * product icons, so keep the looks and colors different from them.
 */

/** A tile with something drawn on it, for services without a data structure. */
const tile = (parts, fill = LIGHT) => ({
  width: 92,
  height: 92,
  parts: [rect(0, 0, 92, 92, fill, { roundness: { type: 3 } }), ...parts],
});
const bold = { strokeWidth: 4, roughness: 0.7 };

/** Code that runs on demand, like Lambda: the letter lambda. */
const functionTile = () =>
  tile(
    [
      path(
        [
          [28, 22],
          [38, 22],
          [66, 72],
        ],
        bold,
      ),
      path(
        [
          [47, 40],
          [28, 72],
        ],
        bold,
      ),
    ],
    "#96f2d7",
  );

/** One door for every request. */
const apiGateway = () => ({
  width: 84,
  height: 84,
  parts: [
    rect(0, 28, 84, 28, DARK),
    rect(11, 0, 62, 84, BLUE, round),
    words("API", 42, 42, 22),
  ],
});

/** One message goes to every subscriber. */
const pubSub = () => ({
  width: 120,
  height: 92,
  parts: [
    ...[12, 46, 80].flatMap((y) => [
      arrow([
        [36, 46 + (y - 46) * 0.3],
        [90, y],
      ]),
      circle(106, y, 12, GRAY),
    ]),
    circle(21, 46, 21, "#96f2d7"),
    words("topic", 21, 46, 12),
  ],
});

const containers = () => ({
  width: 116,
  height: 84,
  parts: [
    rect(0, 0, 116, 84, "#ffffff", { strokeStyle: "dashed" }),
    ...[0, 1].flatMap((row) =>
      [0, 1, 2].flatMap((column) => [
        rect(10 + column * 34, 10 + row * 34, 28, 28, "#96f2d7"),
        ...[8, 14, 20].map((x) =>
          path([
            [10 + column * 34 + x, 15 + row * 34],
            [10 + column * 34 + x, 33 + row * 34],
          ]),
        ),
      ]),
    ),
  ],
});

/** A single server or virtual machine. */
const server = () => ({
  width: 84,
  height: 92,
  parts: [0, 32, 64].flatMap((y) => [
    rect(0, y, 84, 28, LIGHT),
    circle(14, y + 14, 4, DARK),
    circle(27, y + 14, 4, DARK),
    path([
      [42, y + 14],
      [74, y + 14],
    ]),
  ]),
});

const workflow = () => ({
  width: 132,
  height: 84,
  parts: [
    arrow([
      [30, 42],
      [42, 42],
    ]),
    arrow([
      [66, 32],
      [96, 14],
    ]),
    arrow([
      [66, 52],
      [96, 70],
    ]),
    rect(0, 30, 28, 24, "#96f2d7"),
    { ...rect(44, 26, 32, 32, "#ffec99"), type: "diamond" },
    rect(100, 2, 28, 24, "#96f2d7"),
    rect(100, 58, 28, 24, "#96f2d7"),
  ],
});

const metrics = () =>
  tile([
    path([
      [16, 14],
      [16, 76],
      [80, 76],
    ]),
    path(
      [
        [22, 62],
        [36, 46],
        [48, 54],
        [62, 26],
        [76, 36],
      ],
      { strokeColor: "#e03131", strokeWidth: 2 },
    ),
  ]);

// --- AI agents ---------------------------------------------------------------

const GREEN = "#b2f2bb";
const PURPLE = "#d0bfff";
const YELLOW = "#ffec99";

/** A small robot face, `size` wide. */
const robot = (x, y, size, fill = PURPLE) => {
  const at = (n) => (n * size) / 80;
  return [
    path([
      [x + at(40), y],
      [x + at(40), y + at(14)],
    ]),
    circle(x + at(40), y + at(4), at(5), ORANGE),
    rect(x, y + at(14), size, at(58), fill, round),
    circle(x + at(25), y + at(38), at(7), "#ffffff"),
    circle(x + at(55), y + at(38), at(7), "#ffffff"),
    path([
      [x + at(28), y + at(58)],
      [x + at(52), y + at(58)],
    ]),
  ];
};
const agent = () => ({ width: 80, height: 74, parts: robot(0, 0, 80) });

/** One agent hands work to others. */
const agentTeam = () => ({
  width: 164,
  height: 122,
  parts: [
    ...robot(54, 0, 56),
    ...[0, 58, 116].flatMap((x) => [
      arrow([
        [82 + (x - 58) * 0.35, 54],
        [x + 24, 76],
      ]),
      ...robot(x, 78, 48, LIGHT),
    ]),
  ],
});

/** The network of a language model. */
const model = () => {
  const layers = [
    [16, [24, 46, 68]],
    [46, [16, 36, 56, 76]],
    [76, [24, 46, 68]],
  ];
  return tile(
    [
      ...layers.slice(1).flatMap(([x, ys], i) =>
        layers[i][1].flatMap((from) =>
          ys.map((to) =>
            path(
              [
                [layers[i][0], from],
                [x, to],
              ],
              { strokeColor: DARK, roughness: 0 },
            ),
          ),
        ),
      ),
      ...layers.flatMap(([x, ys]) => ys.map((y) => circle(x, y, 6, PURPLE))),
    ],
    "#ffffff",
  );
};

/** Think, act, look at the result, repeat. */
const agentLoop = (items) => {
  const steps = names(items, ["think", "act", "observe"], 4);
  const center = 82;
  const at = (turn, r = 56) => [
    center + r * 1.05 * Math.sin(turn * 2 * Math.PI),
    center - r * Math.cos(turn * 2 * Math.PI),
  ];
  const step = 1 / steps.length;
  return {
    width: center * 2,
    height: steps.length === 3 ? 146 : 156,
    parts: steps.flatMap((name, i) => {
      const [x, y] = at(i * step);
      return [
        arrow(
          [0.32, 0.5, 0.7].map((part) => at((i + part) * step)),
          { strokeColor: "#e8590c", strokeWidth: 2, roundness: { type: 2 } },
        ),
        rect(x - 33, y - 15, 66, 30, [YELLOW, BLUE, GREEN, LIGHT][i], round),
        words(name, x, y, fit(name, 14, 60)),
      ];
    }),
  };
};

/** Functions the model can call. */
const tools = (items) => {
  const rows = names(items, ["tool 1", "tool 2", "tool N"], 5);
  return {
    width: 128,
    height: rows.length * 30 - 4,
    parts: rows.flatMap((name, i) => [
      rect(0, i * 30, 128, 26, YELLOW, round),
      words(name, 64, i * 30 + 13, fit(name, 13, 120)),
    ]),
  };
};

/** A plug: tools and data behind one standard connection. */
const mcpServer = () => ({
  width: 128,
  height: 76,
  parts: [
    path(
      [
        [0, 38],
        [26, 38],
      ],
      { strokeWidth: 3 },
    ),
    rect(26, 16, 26, 44, DARK, round),
    ...[26, 46].map((y) => rect(52, y, 14, 5, "#ffffff")),
    rect(74, 0, 54, 76, YELLOW, round),
    ...[24, 44].map((y) => rect(74, y, 14, 9, DARK)),
    words("MCP", 107, 38, 14),
  ],
});

/** What fills the model's context, and the room left. */
const contextWindow = (items) => {
  const rows = names(
    items,
    ["system prompt", "tools", "history", "results"],
    6,
  );
  const colors = [PURPLE, YELLOW, BLUE, GREEN, ORANGE, GRAY];
  return {
    width: 132,
    height: rows.length * 25 + 30,
    parts: [
      ...rows.flatMap((name, i) => [
        rect(0, i * 25, 132, 25, colors[i]),
        words(name, 66, i * 25 + 13, fit(name, 13, 124)),
      ]),
      rect(0, rows.length * 25, 132, 30, "transparent", {
        strokeStyle: "dashed",
      }),
      words("free", 66, rows.length * 25 + 15, 13, { strokeColor: DARK }),
    ],
  };
};

/** Notes that last between conversations. */
const memory = () => ({
  width: 84,
  height: 92,
  parts: [
    rect(0, 0, 84, 92, GREEN, round),
    rect(8, 0, 6, 92, DARK),
    ...[24, 40, 56, 72].map((y, i) =>
      path([
        [26, y],
        [i % 2 ? 60 : 72, y],
      ]),
    ),
  ],
});

/** Points that sit close together mean similar things. */
const vectorDb = () => ({
  width: 88,
  height: 100,
  parts: [
    ...cylinder(0, 0, 88, 100),
    ...[
      [22, 42, PURPLE],
      [31, 36, PURPLE],
      [29, 49, PURPLE],
      [62, 40, ORANGE],
      [70, 48, ORANGE],
      [60, 52, ORANGE],
      [40, 74, BLUE],
      [50, 79, BLUE],
      [47, 68, BLUE],
    ].map(([x, y, color]) => circle(x, y, 4.5, color)),
  ],
});

/** Text turned into numbers. */
const embeddings = () => ({
  width: 160,
  height: 74,
  parts: [
    rect(0, 10, 54, 54, "#ffffff"),
    ...[24, 36, 48].map((y, i) =>
      path([
        [9, y],
        [i === 2 ? 32 : 45, y],
      ]),
    ),
    arrow([
      [60, 37],
      [84, 37],
    ]),
    ...["0.12", "0.87", "0.05"].flatMap((number, i) => [
      rect(92, i * 25, 68, 24, PURPLE),
      words(number, 126, i * 25 + 12, 13),
    ]),
  ],
});

const documents = () => ({
  width: 82,
  height: 92,
  parts: [
    rect(16, 0, 66, 76, LIGHT),
    rect(8, 8, 66, 76, LIGHT),
    rect(0, 16, 66, 76, "#ffffff"),
    ...[32, 44, 56, 68].map((y, i) =>
      path([
        [11, y],
        [i === 3 ? 36 : 55, y],
      ]),
    ),
  ],
});

/** Checks on what goes in and comes out. */
const guardrails = () => ({
  width: 80,
  height: 92,
  parts: [
    path(
      [
        [40, 0],
        [80, 14],
        [76, 54],
        [40, 92],
        [4, 54],
        [0, 14],
        [40, 0],
      ],
      { backgroundColor: GREEN, strokeWidth: 2 },
    ),
    path(
      [
        [22, 44],
        [36, 58],
        [60, 30],
      ],
      bold,
    ),
  ],
});

/** Someone who uses the system. With a tick: someone who approves a step. */
const person = (tick) => ({
  width: tick ? 78 : 68,
  height: 92,
  parts: [
    circle(34, 20, 19, ORANGE),
    path(
      [
        [0, 92],
        [4, 60],
        [20, 46],
        [48, 46],
        [64, 60],
        [68, 92],
        [0, 92],
      ],
      { backgroundColor: ORANGE },
    ),
    ...(tick
      ? [
          circle(62, 72, 15, GREEN),
          path(
            [
              [54, 72],
              [60, 78],
              [70, 66],
            ],
            { strokeWidth: 2 },
          ),
        ]
      : []),
  ],
});

/** A closed-off place to run code. */
const sandbox = () => ({
  width: 124,
  height: 84,
  parts: [
    rect(0, 0, 124, 84, "transparent", { strokeStyle: "dashed", ...round }),
    rect(11, 11, 102, 62, "#343a40", round),
    path(
      [
        [24, 28],
        [35, 38],
        [24, 48],
      ],
      { strokeColor: "#ffffff", strokeWidth: 2 },
    ),
    path(
      [
        [42, 50],
        [62, 50],
      ],
      { strokeColor: "#ffffff", strokeWidth: 2 },
    ),
  ],
});

/** Test cases that pass or fail. */
const evals = () => ({
  width: 104,
  height: 92,
  parts: [
    rect(0, 0, 104, 92, "#ffffff", round),
    ...[true, true, false].flatMap((passed, i) => {
      const y = 21 + i * 25;
      return [
        circle(20, y, 8, passed ? GREEN : "#ffc9c9"),
        path(
          passed
            ? [
                [16, y],
                [19, y + 3],
                [25, y - 4],
              ]
            : [
                [17, y - 3],
                [23, y + 3],
                [20, y],
                [23, y - 3],
                [17, y + 3],
              ],
        ),
        path([
          [38, y],
          [i === 1 ? 74 : 90, y],
        ]),
      ];
    }),
  ],
});

/** Each step of a run, and how long it took. */
const trace = () => ({
  width: 140,
  height: 86,
  parts: [
    [0, 140, PURPLE],
    [8, 40, BLUE],
    [50, 52, YELLOW],
    [104, 32, BLUE],
  ].map(([x, width, color], i) => rect(x, i * 22, width, 19, color)),
});

/** Several agents working side by side, with nobody in charge. */
const agents = () => ({
  width: 156,
  height: 48,
  parts: [0, 54, 108].flatMap((x) => robot(x, 0, 48)),
});

/** A gear: a process that takes jobs off a queue, or any plain service. */
const worker = () => {
  const teeth = 8;
  const outline = Array.from({ length: teeth * 4 + 1 }, (_, i) => {
    const turn = ((i - 0.5) / (teeth * 4)) * 2 * Math.PI;
    const reach = i % 4 < 2 ? 42 : 32;
    return [42 + reach * Math.cos(turn), 42 + reach * Math.sin(turn)];
  });
  return {
    width: 84,
    height: 84,
    parts: [
      path(outline, { backgroundColor: BLUE }),
      circle(42, 42, 13, "#ffffff"),
    ],
  };
};

/** Somebody else's service, out on the internet. */
const external = () => ({
  width: 84,
  height: 84,
  parts: [
    circle(42, 42, 42, "#99e9f2"),
    { ...circle(42, 42, 42, "transparent"), x: 22, width: 40 },
    path([
      [0, 42],
      [84, 42],
    ]),
    path([
      [7, 20],
      [77, 20],
    ]),
    path([
      [7, 64],
      [77, 64],
    ]),
  ],
});

const webSearch = () => ({
  width: 100,
  height: 88,
  parts: [
    rect(0, 0, 80, 74, "#ffffff", round),
    ...[18, 32, 46].map((y, i) =>
      path([
        [12, y],
        [i === 2 ? 40 : 66, y],
      ]),
    ),
    path(
      [
        [80, 68],
        [98, 86],
      ],
      { strokeWidth: 4 },
    ),
    circle(66, 54, 20, "#99e9f2", { strokeWidth: 2 }),
  ],
});

/** Something that runs at set times. */
const scheduler = () => ({
  width: 84,
  height: 84,
  parts: [
    circle(42, 42, 42, "#ffffff", { strokeWidth: 2 }),
    ...[0, 0.25, 0.5, 0.75].map((turn) => {
      const [x, y] = [
        Math.sin(turn * 2 * Math.PI),
        Math.cos(turn * 2 * Math.PI),
      ];
      return path([
        [42 + x * 33, 42 - y * 33],
        [42 + x * 38, 42 - y * 38],
      ]);
    }),
    path(
      [
        [42, 16],
        [42, 42],
        [62, 52],
      ],
      { strokeWidth: 2, strokeColor: "#e03131" },
    ),
  ],
});

/** A wall of bricks. */
const firewall = () => ({
  width: 108,
  height: 76,
  parts: [0, 1, 2, 3].flatMap((row) =>
    (row % 2 ? [0, 18, 54, 90] : [0, 36, 72]).map((x) =>
      rect(
        x,
        row * 19,
        row % 2 && (x === 0 || x === 90) ? 18 : 36,
        19,
        "#ffa8a8",
      ),
    ),
  ),
});

/** A key, for passwords and encryption keys. */
const secrets = () => ({
  width: 104,
  height: 52,
  parts: [
    rect(44, 20, 60, 11, YELLOW),
    rect(80, 31, 8, 13, YELLOW),
    rect(95, 31, 8, 17, YELLOW),
    circle(26, 26, 26, YELLOW),
    circle(20, 26, 8, "#ffffff"),
  ],
});

const timeSeries = () => ({
  width: 84,
  height: 98,
  parts: [
    ...cylinder(0, 0, 84, 98),
    path(
      [
        [12, 70],
        [24, 52],
        [36, 60],
        [50, 36],
        [60, 48],
        [72, 32],
      ],
      { strokeColor: "#e03131", strokeWidth: 2 },
    ),
  ],
});

const fileStorage = () => ({
  width: 104,
  height: 78,
  parts: [
    path(
      [
        [0, 78],
        [0, 6],
        [6, 0],
        [36, 0],
        [46, 13],
        [104, 13],
        [104, 78],
        [0, 78],
      ],
      { backgroundColor: YELLOW },
    ),
    rect(0, 26, 104, 52, "#fff3bf"),
  ],
});

const DRAWN = {
  stream,
  "stream-topics": streamTopics,
  "stream-partitions": streamPartitions,
  "hash-ring": hashRing,
  "wide-column": wideColumn,
  "wide-column-table": wideColumnTable,
  "key-value": keyValue,
  "key-value-table": keyValueTable,
  cache,
  shards,
  replicas,
  "search-index": searchIndex,
  "rate-limiter": rateLimiter,
  function: functionTile,
  "api-gateway": apiGateway,
  "pub-sub": pubSub,
  containers,
  server,
  workflow,
  metrics,
  "sharded-replicas": shardedReplicas,
  warehouse,
  "warehouse-compute": warehouseCompute,
  cdc: changeCapture,
  llm: model,
  agent,
  agents,
  "agent-team": agentTeam,
  worker,
  external,
  "web-search": webSearch,
  scheduler,
  firewall,
  secrets,
  "time-series": timeSeries,
  "file-storage": fileStorage,
  "agent-loop": agentLoop,
  tools,
  "mcp-server": mcpServer,
  "context-window": contextWindow,
  memory,
  "vector-db": vectorDb,
  embeddings,
  documents,
  guardrails,
  user: () => person(false),
  approver: () => person(true),
  sandbox,
  evals,
  trace,
};

/** Product names people use, and the shape each one gets. */
const PRODUCTS = {
  database:
    "Postgres, PostgreSQL, MySQL, MariaDB, SQLite, Spanner, CockroachDB, RDS, Aurora",
  "wide-column": "Cassandra, ScyllaDB, HBase, Bigtable, Keyspaces",
  "key-value": "DynamoDB",
  "document-db": "MongoDB, Firestore, CouchDB, DocumentDB",
  "graph-db": "Neo4j, Neptune",
  "columnar-db": "ClickHouse, Druid, Pinot, Athena",
  cache: "Redis, Memcached, Valkey, ElastiCache, MemoryDB, DAX",
  stream: "Kafka, Kinesis, Pulsar, Redpanda, MSK",
  queue: "RabbitMQ, SQS, Amazon MQ",
  "pub-sub": "SNS, EventBridge",
  "object-storage": "S3, GCS",
  "cold-storage": "Glacier, S3 Glacier",
  "search-index": "Elasticsearch, OpenSearch, Solr",
  "load-balancer": "Nginx, HAProxy, Envoy, ELB, ALB, NLB",
  cdn: "CloudFront, Cloudflare, Fastly",
  dns: "Route 53",
  "api-gateway": "API Gateway, Kong, AppSync",
  auth: "Cognito, IAM, Auth0, Okta",
  function: "Lambda",
  server: "EC2",
  containers: "ECS, EKS, Fargate, Kubernetes, Docker",
  workflow: "Step Functions, Temporal, Airflow",
  warehouse: "Snowflake, BigQuery, Redshift, Databricks, Synapse",
  cdc: "Debezium, DynamoDB Streams, DMS, Fivetran",
  pipeline: "Flink, Spark, Glue, dbt, Firehose, Dataflow, EMR",
  "time-series": "TimescaleDB, InfluxDB, Timestream",
  "file-storage": "EFS, EBS, FSx, NFS",
  secrets: "KMS, Secrets Manager, Vault",
  firewall: "WAF, Shield",
  external: "Stripe, Twilio, SendGrid, GitHub",
  scheduler: "Cron, EventBridge Scheduler",
  llm: "Claude, GPT, Gemini, Llama, Mistral, Bedrock",
  "vector-db": "Pinecone, Weaviate, Qdrant, Milvus, Chroma, pgvector",
  trace: "LangSmith, Langfuse, OpenTelemetry, X-Ray",
  metrics: "CloudWatch, Prometheus, Grafana, Datadog",
};
/** "Step Functions", "step-functions" and "AWS Step Functions" are the same. */
const plain = (name) =>
  name
    .toLowerCase()
    .replace(/^(aws|amazon)[\s-]+/, "")
    .replace(/[^a-z0-9]/g, "");
const BY_PRODUCT = new Map(
  Object.entries(PRODUCTS).flatMap(([shape, products]) =>
    products.split(", ").map((name) => [plain(name), { shape, name }]),
  ),
);

export const shapeNames = [...Object.keys(LIBRARY), ...Object.keys(DRAWN)];

/**
 * The picture for a shape or product name, or null. `name` is the product's
 * usual spelling, for nodes without a label of their own.
 */
export const pictureFor = (shape, items) => {
  // A shape's own name wins over a product with the same name.
  const own = Object.hasOwn(DRAWN, shape) || Object.hasOwn(LIBRARY, shape);
  const product = own ? null : BY_PRODUCT.get(plain(shape));
  const kind = product?.shape ?? shape;
  const picture = Object.hasOwn(DRAWN, kind)
    ? DRAWN[kind](items)
    : Object.hasOwn(LIBRARY, kind)
      ? LIBRARY[kind]
      : null;
  return picture && { ...picture, name: product?.name };
};
