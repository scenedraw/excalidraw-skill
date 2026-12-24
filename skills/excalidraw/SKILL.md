---
name: excalidraw
description: Draws a system, data or AI agent architecture as an editable Excalidraw diagram, with real pictures for databases, caches, queues, Kafka, AWS services, models, agents and more. Also draws flowcharts and sequence diagrams. Use when the user wants a diagram, an Excalidraw drawing or an .excalidraw file of something you already understand.
license: MIT
---

# Draw it in Excalidraw

This skill only draws. You bring the content: which parts there are and how they connect.
Draw exactly that. Don't add, drop, merge or rename parts to make a nicer picture, and don't design the system here.
If you don't know the parts yet, work that out first, from the code, the user or your own design, and then come back.

You say what goes where in rows and columns. `scripts/draw.mjs` does the sizes, positions, pictures and arrows, writes a normal `.excalidraw` file and reports layout problems. It needs only Node 18 or newer.

## Steps

1. Write a JSON description in the user's project, for example `docs/orders.json`.
2. Run `node <this skill's folder>/scripts/draw.mjs docs/orders.json`. It writes `docs/orders.excalidraw`.
3. If it lists problems, move things in the JSON and run it again until it lists none.
4. Run `node <this skill's folder>/scripts/open.mjs docs/orders.excalidraw --name "Orders"`. This opens it in Scenedraw, a free Excalidraw editor, where the user can edit and keep it. If you can't open a browser, add `--print` and give the user the link.
5. Tell the user where the file is, in a line or two.

## The description

```json
{
  "title": "Order changes",
  "nodes": [
    {
      "id": "db",
      "label": "Orders",
      "note": "sharded by customer",
      "at": [0, 0],
      "shape": "Postgres"
    },
    { "id": "cdc", "at": [1, 0], "shape": "Debezium" },
    { "id": "log", "label": "order-events", "at": [2, 0], "shape": "Kafka" },
    { "id": "loader", "label": "Loader", "at": [3, 0], "shape": "worker" },
    { "id": "dw", "at": [4, 0], "shape": "Snowflake" }
  ],
  "groups": [{ "label": "AWS", "nodes": ["db", "cdc", "log", "loader"] }],
  "arrows": [
    { "from": "db", "to": "cdc", "label": "changes" },
    { "from": "cdc", "to": "log" },
    { "from": "log", "to": "loader" },
    { "from": "loader", "to": "dw", "label": "every 5 min", "dashed": true }
  ],
  "notes": ["Loader retries 3 times, then alerts the data team."]
}
```

- `at`: `[column, row]` from the top left. Halves work: `[1.5, 1]`.
- `shape`: a product name or a name from the lists below. Without one you get a plain box.
- `label`: the name shown. A product name fills it in for you. `note`: a smaller second line.
- `items`: the names inside some pictures, marked with † below, such as `"items": ["EU", "US"]`. Without it they show stand-ins like "shard 1, shard 2, shard N". Keep them short: about 4 letters in `stream-partitions` or `hash-ring`, 12 elsewhere.
- `color`: `white`, `blue`, `green`, `yellow`, `red`, `purple`, `orange` or `gray`, for plain shapes, `servers` and groups. Pictures have their own colors.
- `dashed`: any arrow you want to look secondary.
- `notes`: longer text the user should see, placed under the drawing.

## Shapes

**Plain:** `box`, `ellipse`, `diamond` (a question), `text`.

**Clients and network:** `user`, `browser`, `mobile`, `dns` (Route 53), `cdn` (CloudFront, Cloudflare), `load-balancer` (Nginx, ELB, ALB), `api-gateway` (API Gateway), `firewall` (WAF), `external` (another company's service: Stripe, Twilio).

**Services and compute:** `service` (your own service, API or app backend: a plain box with its name inside), `servers` (the same box, stacked, for several copies of one service), `server` (an actual machine, such as EC2 or a VM; not for a service), `containers` (ECS, EKS, Kubernetes), `function` (Lambda), `worker` (a consumer, job or small service), `workflow` (Step Functions, Airflow, Temporal), `scheduler` (Cron).

**Databases:** `database` (Postgres, MySQL, RDS, Aurora), `replicas`† (a primary and its replicas), `shards`†, `sharded-replicas`†, `wide-column` (Cassandra, HBase, Bigtable), `key-value` (DynamoDB), `wide-column-table` and `key-value-table` (the same two with example rows and keys, only when the diagram is about how the data is stored), `document-db` (MongoDB), `graph-db` (Neo4j, Neptune), `time-series` (TimescaleDB, InfluxDB), `search-index` (Elasticsearch, OpenSearch), `cache` (Redis, Memcached, ElastiCache).

**Files and analytics:** `object-storage` (S3), `file-storage` (EFS, EBS), `cold-storage` (Glacier), `columnar-db` (ClickHouse, Druid, Athena), `warehouse` (Snowflake, BigQuery, Redshift, Databricks), `warehouse-compute`† (only when separate compute is part of the design, such as one for loading and one for dashboards; up to 4 names).

**Moving data:** `queue` (SQS, RabbitMQ), `stream` (Kafka, Kinesis), `stream-topics`† (when the design names its topics; up to 6 names), `stream-partitions`† (only when the partitions matter; up to 5 names), `pub-sub` (SNS, EventBridge), `cdc` (Debezium, DMS), `pipeline` (Flink, Spark, Glue, dbt, Firehose).

**Running it:** `auth` (Cognito, IAM), `secrets` (KMS, Secrets Manager), `metrics` (CloudWatch, Prometheus, Datadog), `rate-limiter`, `hash-ring`† (consistent hashing; up to 6 names).

**AI agents:** `llm` (Claude, GPT, Gemini, Llama), `agent` (one agent, including a lead agent), `agents` (several side by side), `agent-team` (a lead and its sub-agents in one picture; don't draw those again next to it), `agent-loop`†, `tools`†, `mcp-server`, `web-search`, `context-window`†, `memory`, `vector-db` (Pinecone, pgvector), `embeddings`, `documents`, `guardrails`, `approver` (a person who signs something off), `sandbox`, `evals`, `trace` (LangSmith, Langfuse).

To keep a product's name on another picture, set both: `"shape": "sharded-replicas", "label": "Postgres"`.

Arrows into `replicas` and `sharded-replicas` go to the primary. Put "reads" in the label of one that only reads, and it can go to a replica.

## Laying it out

- Run the main path in one direction, usually left to right along one row. Branches go above and below it.
- Put connected parts in cells that touch. Leave a cell empty rather than sending an arrow past a picture.
- When many arrows would cross, give each branch its own row, or move the shared part to the middle.
- Keep labels to about three words, and put the rest in `note` or `notes`. Nothing you were given should get lost.
- With more than about 15 parts, ask whether the user wants one big diagram or an overview and details.

## Sequence diagrams

For the order of messages between parts. Give `actors` and `messages` instead of `nodes` and `arrows`.

```json
{
  "title": "Sign in",
  "actors": [
    { "id": "Browser" },
    { "id": "App", "label": "App server", "color": "green" }
  ],
  "messages": [
    { "from": "Browser", "to": "App", "label": "POST /login" },
    { "from": "App", "to": "App", "label": "check the password" },
    { "from": "App", "to": "Browser", "label": "set cookie", "reply": true }
  ]
}
```

`reply` makes the arrow dashed. There are no loops, branches or pictures here. Put a condition in the label ("if expired: refresh").

## Later changes

- If nobody edited the drawing, change the JSON and run `draw.mjs` again.
- If the user edited it, running `draw.mjs` again would lose their changes. Ask before you do.
- Opening it again makes a new copy in Scenedraw. It doesn't change the one they have.

## Public GitHub projects

You can offer an edit link under the picture in the README. Add it only if the user says yes, and only when the `.excalidraw` file is in the public project:

```markdown
[Edit in Scenedraw](https://scenedraw.app/open?url=https%3A%2F%2Fgithub.com%2FOWNER%2FREPO%2Fblob%2Fmain%2Fdocs%2Forders.excalidraw)
```

## Privacy

The drawing travels inside the link, after the `#`, which browsers don't send to any server. Anyone who has the link can see the drawing.
