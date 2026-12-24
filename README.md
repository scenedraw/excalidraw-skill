# Excalidraw skill for architecture diagrams

Your coding agent already knows the architecture.
This skill lets it draw that in Excalidraw, with real pictures for databases, Kafka, AWS services, AI agents and more, instead of a page of boxes.

![Claude Code draws an order pipeline from one paragraph, and it opens in Scenedraw, where a part is moved by hand](images/demo.gif)

The clip replays a real Claude Code run, shortened from 27 seconds. The agent wrote a short list of parts and arrows, and the skill did the rest.

## Install

With the [skills](https://github.com/vercel-labs/skills) command, for Claude Code, Codex and other agents that support skills:

```bash
npx skills add scenedraw/excalidraw-skill
```

Or as a Claude Code plugin:

```bash
claude plugin marketplace add scenedraw/excalidraw-skill
```

```bash
claude plugin install excalidraw@scenedraw
```

It needs Node 18 or newer. There is nothing else to install: no Python, no browser download, no API key.

## Use it

Ask in your own words:

> Draw our order pipeline in Excalidraw: Postgres, Debezium, Kafka, then Snowflake for analytics and Redis for the shop.

> Draw how this service handles a login, as a sequence diagram.

The agent writes the `.excalidraw` file into your project and opens it in [Scenedraw](https://scenedraw.app), where you can fix it by hand and keep it.
The file also works on excalidraw.com, in VS Code and in Obsidian.

## The objects

![All 65 objects](images/objects.png)

Product names work too: `Postgres`, `Cassandra`, `Kafka`, `Snowflake`, `Lambda`, `DynamoDB`, `Claude`, `pgvector` and about 120 more each get the right picture and label.
You can change the names inside some of them, such as the regions of a set of replicas or the parts of a context window.

## How it works

1. The agent lists the parts and arrows, with a rough column and row for each part. It never writes positions or Excalidraw code.
2. A script picks the pictures, sizes everything, finds a clear path for each arrow and writes the file.
3. The script reports overlaps and arrows that cross a part, so the agent can fix them without looking at a picture.

```json
{
  "nodes": [
    { "id": "db", "at": [0, 0], "shape": "Postgres" },
    { "id": "log", "at": [1, 0], "shape": "Kafka", "note": "order events" },
    { "id": "dw", "at": [2, 0], "shape": "Snowflake" }
  ],
  "arrows": [
    { "from": "db", "to": "log", "label": "changes" },
    { "from": "log", "to": "dw" }
  ]
}
```

The skill only draws. It doesn't suggest an architecture, and it tells the agent not to add or drop anything.

## More examples

An online shop, also drawn from one paragraph of text:

![Online shop with a web and mobile app, API gateway, Postgres replicas, Kafka and BigQuery](images/shop.png)

|                                         |                                                     |
| --------------------------------------- | --------------------------------------------------- |
| ![URL shortener on AWS](images/aws.png) | ![Customer support agent](images/support-agent.png) |

The descriptions behind them are in [examples](examples).

## What it doesn't do

- Loops and branches in sequence diagrams.
- Update a drawing you already changed by hand. It makes a new one.
- Official AWS icons. The pictures are our own.

## Privacy

Opening a drawing puts it inside the link, after the `#`.
Browsers don't send that part to any server, so the drawing goes straight from your computer to your browser.
Anyone you give the link to can see the drawing.

## Credits

Made by [Scenedraw](https://scenedraw.app): Excalidraw with many drawings, saved in your own Google Drive. Free.

Fourteen of the pictures are adapted from [System Design Components](https://github.com/excalidraw/excalidraw-libraries) by Rohan Pithadiya (MIT).
Not affiliated with Excalidraw, AWS or the other products named here. Their names belong to their owners.

MIT license.
