// Adds the skill's own pictures to Scenedraw's shape library, so people can
// drag in the same objects by hand. Each becomes one group with an invisible
// box on top, which arrows and the label hold on to, like the library's other
// items.
//   node tools/make-library.mjs original.excalidrawlib output.excalidrawlib
import { readFileSync, writeFileSync } from "node:fs";

import {
  pictureFor,
  shapeNames,
} from "../skills/excalidraw/scripts/pictures.mjs";

/** The items that come from "System Design Components", in its order. */
const ORIGINAL_NAMES = [
  "Server",
  "Application server",
  "Application servers",
  "Wide server",
  "Wide servers",
  "Storage",
  "Relational database",
  "Object storage",
  "Cold storage",
  "Document database",
  "Columnar database",
  "Graph database",
  "Stack storage",
  "Cache (keys and values)",
  "Auth and IAM",
  "DNS",
  "Load balancer",
  "Message queue",
  "Pipeline",
  "Cloud",
  "CDN",
  "Archive",
  "Mobile",
  "Browser",
];
/** Names that aren't just the shape's name with spaces. */
const LABELS = {
  stream: "Stream (Kafka)",
  "stream-topics": "Topics (Kafka)",
  "stream-partitions": "Stream with partitions (Kafka)",
  "hash-ring": "Consistent hashing",
  "wide-column": "Wide column (Cassandra)",
  "wide-column-table": "Wide column rows (Cassandra)",
  "key-value": "Key-value (DynamoDB)",
  "key-value-table": "Key-value table (DynamoDB)",
  "sharded-replicas": "Shards with replicas",
  cdc: "Change data capture",
  llm: "LLM",
  "api-gateway": "API gateway",
  "pub-sub": "Pub/sub",
  "mcp-server": "MCP server",
  "vector-db": "Vector database",
  "time-series": "Time series database",
  external: "Outside service",
  warehouse: "Data warehouse",
  "warehouse-compute": "Data warehouse with separate compute",
};
const labelOf = (name) =>
  LABELS[name] ?? name[0].toUpperCase() + name.slice(1).replaceAll("-", " ");

const [, , input, output] = process.argv;
const source = JSON.parse(readFileSync(input, "utf8"));
const original = source.library ?? source.libraryItems.map((i) => i.elements);
if (original.length < ORIGINAL_NAMES.length) {
  throw new Error("This isn't the system design library");
}
const FROM_LIBRARY = new Set([
  "database",
  "object-storage",
  "cold-storage",
  "document-db",
  "columnar-db",
  "graph-db",
  "auth",
  "dns",
  "load-balancer",
  "queue",
  "pipeline",
  "cdn",
  "mobile",
  "browser",
]);

const hash = (text) =>
  [...text].reduce(
    (v, c) => Math.imul(v ^ c.codePointAt(0), 16777619),
    2166136261,
  ) >>> 1;
const base = (id, group) => ({
  id,
  angle: 0,
  strokeColor: "#1e1e1e",
  backgroundColor: "transparent",
  fillStyle: "solid",
  strokeWidth: 1,
  strokeStyle: "solid",
  roughness: 1,
  opacity: 100,
  groupIds: [group],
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
});

const drawn = shapeNames
  .filter((name) => !FROM_LIBRARY.has(name))
  .map((name) => {
    const { width, height, parts } = pictureFor(name);
    const group = `sd-${name}`;
    const label = labelOf(name);
    const size = 14;
    const cover = `${group}-box`;
    const textWidth = Math.ceil(label.length * size * 0.62);
    const boxWidth = Math.max(width, textWidth + 10);
    const left = (boxWidth - width) / 2;
    return {
      id: group,
      status: "published",
      created: 1,
      name: label,
      elements: [
        ...parts.map((part, i) => ({
          ...base(`${group}-${i}`, group),
          ...(part.type === "text"
            ? { containerId: null, autoResize: true }
            : {}),
          ...(part.type === "line" || part.type === "arrow"
            ? { startBinding: null, endBinding: null, lastCommittedPoint: null }
            : {}),
          ...(part.type === "arrow" ? { elbowed: false } : {}),
          ...part,
          x: part.x + left,
        })),
        {
          ...base(cover, group),
          type: "rectangle",
          x: 0,
          y: 0,
          width: boxWidth,
          height: height + 28,
          backgroundColor: "#ffffff",
          opacity: 0,
          boundElements: [{ id: `${group}-label`, type: "text" }],
        },
        {
          ...base(`${group}-label`, group),
          type: "text",
          x: (boxWidth - textWidth) / 2,
          y: height + 28 - 5 - size * 1.25,
          width: textWidth,
          height: size * 1.25,
          text: label,
          originalText: label,
          fontSize: size,
          fontFamily: 5,
          textAlign: "center",
          verticalAlign: "bottom",
          lineHeight: 1.25,
          autoResize: true,
          containerId: cover,
        },
      ],
    };
  });

const items = [
  ...original.slice(0, ORIGINAL_NAMES.length).map((elements, i) => ({
    id: `sdc-${i}`,
    status: "published",
    created: 1,
    name: ORIGINAL_NAMES[i],
    elements,
  })),
  ...drawn,
];
writeFileSync(
  output,
  `${JSON.stringify({ type: "excalidrawlib", version: 2, source: "https://scenedraw.app", libraryItems: items })}\n`,
);
console.log(`${items.length} items, ${drawn.length} new`);
