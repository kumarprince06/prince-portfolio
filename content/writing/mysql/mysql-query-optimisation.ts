import type { Lesson } from "../types";

export const mysqlQueryOptimisation: Lesson = {
  slug: "mysql-query-optimisation",
  date: "2026-12-01",
  title: "MySQL Query Optimisation",
  description:
    "A measured, internals-aware guide to MySQL 8.0 query optimisation: EXPLAIN and EXPLAIN ANALYZE, the optimizer trace, slow logs and Handler counters, join algorithms, filesort and temporary tables, keyset pagination, sargable predicates, hints, statistics, rewrites, measured labs and practice.",
  tags: ["MySQL", "Query Optimisation", "EXPLAIN", "Indexes", "InnoDB", "Performance"],
  sections: [
    {
      title: "Optimization Is a Measured Workflow",
      blocks: [
        { type: "paragraph", text: "Query optimisation means lowering actual work, not making SQL shorter or forcing an index. Scarce resources include wall time, rows examined, CPU, I/O, lock duration, temporary storage and network payload." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Reproduction and Baseline",
      blocks: [
        { type: "paragraph", text: "Reproduce the exact SQL shape and representative bind values before a change. Baseline p50/p95/p99, result cardinality, rows sent, rows examined, Handler reads, sort work and temp-table work." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Cold, Warm and Concurrent Runs",
      blocks: [
        { type: "paragraph", text: "Warm cache runs use InnoDB pages already in memory; cold cache runs add storage and OS I/O. Concurrent runs expose locks, memory multiplication and hot-page contention that a one-thread benchmark misses." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Representative Data",
      blocks: [
        { type: "paragraph", text: "Uniform synthetic rows can create misleading cardinality. A 500,000-row trip dataset needs common, rare and absent city/status values, skewed fares and dense histories." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "The Trip Workload Schema",
      blocks: [
        { type: "paragraph", text: "Keep a stable representative schema and include the primary key plus the indexes used by the candidate access shapes." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "EXPLAIN: Estimated Plan",
      blocks: [
        { type: "paragraph", text: "EXPLAIN plans a statement without reporting actual execution. Its rows and filtered fields are estimates, not measurements. It is evidence for access type and plan shape." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "EXPLAIN FORMAT=TREE",
      blocks: [
        { type: "paragraph", text: "Tree format displays nested execution iterators: scan or range access, joins, residual filters, temporary structures, sort and aggregation. Read the leaves first." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "EXPLAIN FORMAT=JSON",
      blocks: [
        { type: "paragraph", text: "JSON output exposes nested table objects, selected keys, estimated scans, cost information and attached conditions. It is useful for structured plan comparison and automation." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "EXPLAIN ANALYZE",
      blocks: [
        { type: "paragraph", text: "EXPLAIN ANALYZE executes the statement and reports actual iterator time, rows and loop count on supported MySQL 8.0 releases. It can execute DML, so isolate it." },
        { type: "code", language: "sql", title: "analyze example", code: `
EXPLAIN ANALYZE
SELECT city, COUNT(*) AS trip_count
FROM trips
WHERE status='COMPLETED'
  AND requested_at >= '2026-11-01'
GROUP BY city
ORDER BY trip_count DESC LIMIT 10;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Reading Actual Rows",
      blocks: [
        { type: "paragraph", text: "Multiply rows by loops for repeated inner-loop work. Compare actual rows with estimates. An inner stage with 500 rows and 2,000 loops produced 1 million visits." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Actual Time and LIMIT",
      blocks: [
        { type: "paragraph", text: "The first-row time is not total time. LIMIT can stop a range early, but the full iterator time may still include substantial work before the limit is recognized." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "EXPLAIN ANALYZE DML Warning",
      blocks: [
        { type: "paragraph", text: "A write decorated by EXPLAIN ANALYZE can change data. Use a transaction or isolated copy and confirm trigger, cascade and replica behavior." },
        { type: "code", language: "sql", title: "analyze example", code: `
EXPLAIN ANALYZE
SELECT city, COUNT(*) AS trip_count
FROM trips
WHERE status='COMPLETED'
  AND requested_at >= '2026-11-01'
GROUP BY city
ORDER BY trip_count DESC LIMIT 10;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Access Type range",
      blocks: [
        { type: "paragraph", text: "range walks an ordered key interval. It is appropriate for BETWEEN, >=, <, IN and keyset continuation. A broad range can read most of a table." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Composite Leftmost Prefix",
      blocks: [
        { type: "paragraph", text: "Composite B-trees are ordered lexicographically. (status,city,time) supports status, status plus city and status plus city plus a time range." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Equality before Range",
      blocks: [
        { type: "paragraph", text: "Place equality-leading predicates before range columns. A range on status can leave city as a residual filter rather than a later key seek." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Covering Index",
      blocks: [
        { type: "paragraph", text: "A covering index contains required predicate and output columns. It avoids clustered-row lookups but has wider storage and write cost." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Sargable Predicate",
      blocks: [
        { type: "paragraph", text: "A sargable predicate permits a direct key interval. YEAR(date)=2026 is less useful than a half-open date range." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Function on the Key",
      blocks: [
        { type: "paragraph", text: "LOWER(city)=? prevents a normal city B-tree seek unless a matching expression index exists. Move transformation to the constant or add a generated key." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Arithmetic on the Key",
      blocks: [
        { type: "paragraph", text: "fare+100>=30000 applies work to the key and can prevent a range. Move arithmetic to the constant only with exact integer semantics." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "LIKE Prefix",
      blocks: [
        { type: "paragraph", text: "LIKE with a leading prefix can use an ordered string range. A leading wildcard is not normally a leftmost B-tree search." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Full Text Search",
      blocks: [
        { type: "paragraph", text: "FULLTEXT supports linguistic word search and BOOLEAN/MATCH relevance. It is different from a leading prefix or exact token index." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Collation Compatibility",
      blocks: [
        { type: "paragraph", text: "Join and comparison columns need compatible charset and collation. A coercion or incompatible collation can disable an index seek." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Implicit Conversion",
      blocks: [
        { type: "paragraph", text: "A string parameter compared to an integer key can trigger conversion. Bind native types and avoid casts around indexed columns." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "OR and IN",
      blocks: [
        { type: "paragraph", text: "IN is a range of alternatives for one column. OR across independent keys can use index merge or UNION ALL for disjoint branches." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Join Grain",
      blocks: [
        { type: "paragraph", text: "Join results multiply by matching row multiplicity. COUNT(DISTINCT) can hide multiplication; preaggregate or join the correct grain." },
        { type: "code", language: "sql", title: "join example", code: `
EXPLAIN ANALYZE
SELECT d.id, d.name, COUNT(t.id) AS trip_count
FROM drivers d JOIN trips t ON t.driver_id=d.id
WHERE d.city='Kolkata' AND t.status='COMPLETED'
GROUP BY d.id, d.name;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Join Order",
      blocks: [
        { type: "paragraph", text: "Optimizer join order compares outer-cardinality and inner-index cost. The best order can change as city/status distributions change." },
        { type: "code", language: "sql", title: "join example", code: `
EXPLAIN ANALYZE
SELECT d.id, d.name, COUNT(t.id) AS trip_count
FROM drivers d JOIN trips t ON t.driver_id=d.id
WHERE d.city='Kolkata' AND t.status='COMPLETED'
GROUP BY d.id, d.name;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Nested Loop Join",
      blocks: [
        { type: "paragraph", text: "Nested loop reads outer rows and seeks inner rows. It is strong with small outer sets and indexed inner join keys." },
        { type: "code", language: "sql", title: "join example", code: `
EXPLAIN ANALYZE
SELECT d.id, d.name, COUNT(t.id) AS trip_count
FROM drivers d JOIN trips t ON t.driver_id=d.id
WHERE d.city='Kolkata' AND t.status='COMPLETED'
GROUP BY d.id, d.name;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Hash Join",
      blocks: [
        { type: "paragraph", text: "Hash join builds one equi-join input and probes the other. It avoids a missing join key but can consume memory or spill." },
        { type: "code", language: "sql", title: "join example", code: `
EXPLAIN ANALYZE
SELECT d.id, d.name, COUNT(t.id) AS trip_count
FROM drivers d JOIN trips t ON t.driver_id=d.id
WHERE d.city='Kolkata' AND t.status='COMPLETED'
GROUP BY d.id, d.name;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Join Key Index",
      blocks: [
        { type: "paragraph", text: "An index on the inner foreign-key column can turn each outer row into a focused nested-loop lookup." },
        { type: "code", language: "sql", title: "join example", code: `
EXPLAIN ANALYZE
SELECT d.id, d.name, COUNT(t.id) AS trip_count
FROM drivers d JOIN trips t ON t.driver_id=d.id
WHERE d.city='Kolkata' AND t.status='COMPLETED'
GROUP BY d.id, d.name;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Semi Join",
      blocks: [
        { type: "paragraph", text: "EXISTS and suitable IN(subquery) can become semi joins that test at least one match without multiplying outer rows." },
        { type: "code", language: "sql", title: "join example", code: `
EXPLAIN ANALYZE
SELECT d.id, d.name, COUNT(t.id) AS trip_count
FROM drivers d JOIN trips t ON t.driver_id=d.id
WHERE d.city='Kolkata' AND t.status='COMPLETED'
GROUP BY d.id, d.name;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "FirstMatch Semi Join",
      blocks: [
        { type: "paragraph", text: "FirstMatch stops after the first inner match. It is useful for existence with a sparse or indexed inner key." },
        { type: "code", language: "sql", title: "join example", code: `
EXPLAIN ANALYZE
SELECT d.id, d.name, COUNT(t.id) AS trip_count
FROM drivers d JOIN trips t ON t.driver_id=d.id
WHERE d.city='Kolkata' AND t.status='COMPLETED'
GROUP BY d.id, d.name;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "LooseScan Semi Join",
      blocks: [
        { type: "paragraph", text: "LooseScan reads one ordered inner entry per distinct key. It is useful for duplicate-free ordered subquery rows." },
        { type: "code", language: "sql", title: "join example", code: `
EXPLAIN ANALYZE
SELECT d.id, d.name, COUNT(t.id) AS trip_count
FROM drivers d JOIN trips t ON t.driver_id=d.id
WHERE d.city='Kolkata' AND t.status='COMPLETED'
GROUP BY d.id, d.name;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Materialization Semi Join",
      blocks: [
        { type: "paragraph", text: "Materialization runs and deduplicates a subquery once, then probes it. It can be ideal for a repeated existence test." },
        { type: "code", language: "sql", title: "join example", code: `
EXPLAIN ANALYZE
SELECT d.id, d.name, COUNT(t.id) AS trip_count
FROM drivers d JOIN trips t ON t.driver_id=d.id
WHERE d.city='Kolkata' AND t.status='COMPLETED'
GROUP BY d.id, d.name;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Semi Join Hints",
      blocks: [
        { type: "paragraph", text: "SEMIJOIN/FIRSTMATCH/MATERIALIZATION hints are diagnosis tools. Verify the resulting plan and keep hints only for proven stable workloads." },
        { type: "code", language: "sql", title: "join example", code: `
EXPLAIN ANALYZE
SELECT d.id, d.name, COUNT(t.id) AS trip_count
FROM drivers d JOIN trips t ON t.driver_id=d.id
WHERE d.city='Kolkata' AND t.status='COMPLETED'
GROUP BY d.id, d.name;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "NOT EXISTS",
      blocks: [
        { type: "paragraph", text: "NOT EXISTS expresses anti join and stops on absence of match. It avoids duplicate multiplication and three-valued NOT IN NULL behavior." },
        { type: "code", language: "sql", title: "join example", code: `
EXPLAIN ANALYZE
SELECT d.id, d.name, COUNT(t.id) AS trip_count
FROM drivers d JOIN trips t ON t.driver_id=d.id
WHERE d.city='Kolkata' AND t.status='COMPLETED'
GROUP BY d.id, d.name;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "NOT IN and NULL",
      blocks: [
        { type: "paragraph", text: "NOT IN over an inner NULL makes comparisons unknown and can exclude every candidate. NOT EXISTS is the usual NULL-safe rewrite." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Correlated Scalar Subquery",
      blocks: [
        { type: "paragraph", text: "A correlated scalar subquery can execute once per outer row. Many outer rows with a missing inner key can produce a severe loop." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Set-based Aggregate Rewrite",
      blocks: [
        { type: "paragraph", text: "Preaggregate a derived table or CTE once and join it to outer keys. This replaces repeated inner loops with set work." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "subquery_to_derived",
      blocks: [
        { type: "paragraph", text: "The subquery_to_derived switch can rewrite correlated scalar aggregation in supported versions. Test it session-locally and prefer explicit SQL for stability." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Derived Table Merge",
      blocks: [
        { type: "paragraph", text: "Simple derived tables can merge into the outer query. Merging can enable predicate pushdown and avoid a real temporary table." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Derived Table Materialize",
      blocks: [
        { type: "paragraph", text: "GROUP BY, DISTINCT, LIMIT, UNION and restrictions can force materialization. EXPLAIN should show derived rows and an automatic key." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Derived Condition Pushdown",
      blocks: [
        { type: "paragraph", text: "An outer predicate on a derived key or grouped key can be pushed toward the source or applied after aggregation. It should reduce actual derived rows." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Recursive CTE",
      blocks: [
        { type: "paragraph", text: "WITH RECURSIVE walks depth or graph rows iteratively. cte_max_recursion_depth protects against runaway recursion and cycles." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Filesort",
      blocks: [
        { type: "paragraph", text: "Using filesort means a separate sort stage. It may sort in memory or spill; the label does not itself prove disk I/O." },
        { type: "code", language: "sql", title: "sort/temp example", code: `
EXPLAIN ANALYZE
SELECT city, COUNT(*) FROM trips
WHERE status='COMPLETED' GROUP BY city
ORDER BY COUNT(*) DESC LIMIT 10;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Top-N Sort",
      blocks: [
        { type: "paragraph", text: "LIMIT can use a priority queue. An order-preserving index can avoid sort and stop after the requested rows." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "sort_buffer_size",
      blocks: [
        { type: "paragraph", text: "sort_buffer_size is per operation/thread. Raising it globally can multiply memory under concurrency without fixing candidate count." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Temporary Table",
      blocks: [
        { type: "paragraph", text: "A temporary table supports grouping, DISTINCT and materialization. Created_tmp_tables counts creation; disk status reveals spill or disk-backed storage." },
        { type: "code", language: "sql", title: "sort/temp example", code: `
EXPLAIN ANALYZE
SELECT city, COUNT(*) FROM trips
WHERE status='COMPLETED' GROUP BY city
ORDER BY COUNT(*) DESC LIMIT 10;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Grouping Stream",
      blocks: [
        { type: "paragraph", text: "Grouping can stream in key order or use a temporary structure. status,city can support completed-trip city grouping." },
        { type: "code", language: "sql", title: "sort/temp example", code: `
EXPLAIN ANALYZE
SELECT city, COUNT(*) FROM trips
WHERE status='COMPLETED' GROUP BY city
ORDER BY COUNT(*) DESC LIMIT 10;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "OFFSET Pagination",
      blocks: [
        { type: "paragraph", text: "OFFSET reads and discards rows before LIMIT. Deep offsets grow with page depth and shift under live inserts/deletes." },
        { type: "code", language: "sql", title: "cursor example", code: `
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata'
  AND (fare_paise < 30000 OR (fare_paise=30000 AND id < 4242))
ORDER BY fare_paise DESC, id DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Keyset Pagination",
      blocks: [
        { type: "paragraph", text: "Keyset continues after the last unique sort tuple. It reads only a page and avoids offset discard." },
        { type: "code", language: "sql", title: "cursor example", code: `
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata'
  AND (fare_paise < 30000 OR (fare_paise=30000 AND id < 4242))
ORDER BY fare_paise DESC, id DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Keyset Cursor",
      blocks: [
        { type: "paragraph", text: "Return every sort column plus a unique tie-breaker. Encode type-safe opaque values and validate cursor version." },
        { type: "code", language: "sql", title: "cursor example", code: `
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata'
  AND (fare_paise < 30000 OR (fare_paise=30000 AND id < 4242))
ORDER BY fare_paise DESC, id DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Keyset Index",
      blocks: [
        { type: "paragraph", text: "For city/status/fare/id sorting, use city,status,fare DESC,id DESC and matching continuation predicates." },
        { type: "code", language: "sql", title: "cursor example", code: `
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata'
  AND (fare_paise < 30000 OR (fare_paise=30000 AND id < 4242))
ORDER BY fare_paise DESC, id DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Slow Log",
      blocks: [
        { type: "paragraph", text: "The slow log includes wall time, lock time, rows sent and rows examined. Digest normalized SQL and alert on row-work and tail-rate shifts." },
        { type: "code", language: "sql", title: "measurement example", code: `
FLUSH STATUS;
SELECT id FROM trips WHERE status='COMPLETED' LIMIT 20;
SHOW SESSION STATUS LIKE 'Handler_read%';
SHOW SESSION STATUS LIKE 'Rows_read';
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Handler Counter",
      blocks: [
        { type: "paragraph", text: "Handler_read_key starts key access; next/prev traverse ranges; rnd_next/rnd indicate scan/random row fetch." },
        { type: "code", language: "sql", title: "measurement example", code: `
FLUSH STATUS;
SELECT id FROM trips WHERE status='COMPLETED' LIMIT 20;
SHOW SESSION STATUS LIKE 'Handler_read%';
SHOW SESSION STATUS LIKE 'Rows_read';
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Rows Examined",
      blocks: [
        { type: "paragraph", text: "Compare rows examined with rows sent. A high ratio indicates residual filters, poor ranges or join multiplication." },
        { type: "code", language: "sql", title: "measurement example", code: `
FLUSH STATUS;
SELECT id FROM trips WHERE status='COMPLETED' LIMIT 20;
SHOW SESSION STATUS LIKE 'Handler_read%';
SHOW SESSION STATUS LIKE 'Rows_read';
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Handler Baseline",
      blocks: [
        { type: "paragraph", text: "FLUSH STATUS and run one query in a dedicated session. Reset again if unrelated statements or subqueries execute." },
        { type: "code", language: "sql", title: "measurement example", code: `
FLUSH STATUS;
SELECT id FROM trips WHERE status='COMPLETED' LIMIT 20;
SHOW SESSION STATUS LIKE 'Handler_read%';
SHOW SESSION STATUS LIKE 'Rows_read';
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Performance Schema Digests",
      blocks: [
        { type: "paragraph", text: "Digest views aggregate count, average/max wait and rows examined/sent. Instrument only needed consumers due to overhead." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Buffer Pool",
      blocks: [
        { type: "paragraph", text: "Buffer-pool reads divide logical read requests and disk-backed reads. Dirty pages and wait-free indicate flush or eviction pressure." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Lock Latency",
      blocks: [
        { type: "paragraph", text: "Row locks and metadata locks can dominate. INNODB_LOCK_WAITS reveals blocking transaction and wait start." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Statistics",
      blocks: [
        { type: "paragraph", text: "The optimizer estimates cardinality from persistent statistics and histograms. Stale distributions can choose poor access." },
        { type: "code", language: "sql", title: "statistics example", code: `
ANALYZE TABLE trips UPDATE HISTOGRAM ON city,status,fare_paise WITH 100 BUCKETS;
ANALYZE TABLE trips;
SHOW INDEX FROM trips;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "ANALYZE TABLE",
      blocks: [
        { type: "paragraph", text: "ANALYZE TABLE refreshes estimates after major load or distribution changes. It is not a query cache reset or free operation." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Histograms",
      blocks: [
        { type: "paragraph", text: "Histograms describe skew for equality/range estimates. Too few buckets hide skew; too many increase metadata and analysis cost." },
        { type: "code", language: "sql", title: "statistics example", code: `
ANALYZE TABLE trips UPDATE HISTOGRAM ON city,status,fare_paise WITH 100 BUCKETS;
ANALYZE TABLE trips;
SHOW INDEX FROM trips;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Index Dives",
      blocks: [
        { type: "paragraph", text: "Range estimates can use index dives or statistics. Test common, rare and absent values to verify plan robustness." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Invisible Index",
      blocks: [
        { type: "paragraph", text: "An invisible index is maintained but not considered by normal planning. Use it to test read-plan dependence without losing write-maintenance metadata." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Unused Index",
      blocks: [
        { type: "paragraph", text: "An index with low fetch count can still cost inserts/updates. Use usage summaries and SQL digests before dropping it." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Index Write Amplification",
      blocks: [
        { type: "paragraph", text: "Each secondary key consumes redo, buffer pages and DML work. A narrow read key can be better than a wide covering key." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Generated Column",
      blocks: [
        { type: "paragraph", text: "A generated column stores or virtualizes an expression for an expression index. It must match SQL expression and collation exactly." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Optimizer Switch",
      blocks: [
        { type: "paragraph", text: "Session switches can disable or enable semi join, derived merge, pushdown and subquery rewrites. Restore them after diagnostics." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Optimizer Trace",
      blocks: [
        { type: "paragraph", text: "Trace records transformations, join/range candidates and chosen cost. It may expose literals and requires bounded memory." },
        { type: "code", language: "sql", title: "trace example", code: `
SET SESSION optimizer_trace='enabled=on';
SELECT id FROM trips WHERE status='COMPLETED' LIMIT 20;
SELECT JSON_PRETTY(TRACE) FROM information_schema.OPTIMIZER_TRACE;
SET SESSION optimizer_trace='enabled=off';
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Trace Range Decision",
      blocks: [
        { type: "paragraph", text: "Inspect range_optimizer and considered alternatives. It can show why a key was pruned or why a range cost won." },
        { type: "code", language: "sql", title: "trace example", code: `
SET SESSION optimizer_trace='enabled=on';
SELECT id FROM trips WHERE status='COMPLETED' LIMIT 20;
SELECT JSON_PRETTY(TRACE) FROM information_schema.OPTIMIZER_TRACE;
SET SESSION optimizer_trace='enabled=off';
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Prepared Statements",
      blocks: [
        { type: "paragraph", text: "Prepared SQL separates shape and bind types. Bind native types, avoid concatenation and test common/rare/absent values." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Partition Pruning",
      blocks: [
        { type: "paragraph", text: "A partition range on a partition key can reduce partitions. Partitioning does not replace indexes inside each partition." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Partition Boundary",
      blocks: [
        { type: "paragraph", text: "Use >= start and < next start for month ranges. A function on the partition key can disable pruning." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "NULL Predicate",
      blocks: [
        { type: "paragraph", text: "IS NULL and IS NOT NULL are explicit and may use key parts. col=NULL is unknown. Three-valued logic affects NOT IN." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Window Sort",
      blocks: [
        { type: "paragraph", text: "ROW_NUMBER partition and sort can require temporary or sorting stages. A matching partition/order key can help." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "COUNT Semantics",
      blocks: [
        { type: "paragraph", text: "COUNT(*) counts rows and COUNT(col) excludes NULL. SUM ignores NULL and the aggregate shape determines required columns." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Projection Width",
      blocks: [
        { type: "paragraph", text: "SELECT * widens network and clustered fetches and can disable coverage. List endpoints should select only returned columns." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Filter Pushdown",
      blocks: [
        { type: "paragraph", text: "Push outer predicates into derived/source stages only when aggregate, join and set semantics remain unchanged." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Regression Guard",
      blocks: [
        { type: "paragraph", text: "A CI plan guard asserts coarse access properties, allowed keys and no sort/temp for known cases. Exact cost values are not portable." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Deployment Rollback",
      blocks: [
        { type: "paragraph", text: "Roll out indexes with online DDL where supported and monitor DML/redo. Keep SQL rewrites behind a release rollback or feature flag." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Measured Lab: Sargability",
      blocks: [
        { type: "paragraph", text: "Compare LOWER(city) with city=... and YEAR(date) with a half-open range. Verify exact result and lower key/residual work." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Measured Lab: Filesort",
      blocks: [
        { type: "paragraph", text: "Compare a latest-row query with and without (city,status,time,id) and inspect Extra, actual time and keyset output." },
        { type: "code", language: "sql", title: "sort/temp example", code: `
EXPLAIN ANALYZE
SELECT city, COUNT(*) FROM trips
WHERE status='COMPLETED' GROUP BY city
ORDER BY COUNT(*) DESC LIMIT 10;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Measured Lab: Temp Group",
      blocks: [
        { type: "paragraph", text: "Compare city grouping with and without status/city key. Record temporary-table and aggregate-sort counters." },
        { type: "code", language: "sql", title: "sort/temp example", code: `
EXPLAIN ANALYZE
SELECT city, COUNT(*) FROM trips
WHERE status='COMPLETED' GROUP BY city
ORDER BY COUNT(*) DESC LIMIT 10;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Measured Lab: Offset versus Keyset",
      blocks: [
        { type: "paragraph", text: "Compare deep OFFSET and cursor continuation. Verify no duplicate/omitted IDs and lower discarded rows." },
        { type: "code", language: "sql", title: "cursor example", code: `
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata'
  AND (fare_paise < 30000 OR (fare_paise=30000 AND id < 4242))
ORDER BY fare_paise DESC, id DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Measured Lab: Correlated Subquery",
      blocks: [
        { type: "paragraph", text: "Compare a correlated COUNT with a derived aggregate for 20 and 20,000 outer rows. Record loops and p95." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Measured Lab: Semi Join",
      blocks: [
        { type: "paragraph", text: "Compare EXISTS and IN on a join index. Identify FirstMatch, LooseScan, Materialization or DuplicateWeedout." },
        { type: "code", language: "sql", title: "join example", code: `
EXPLAIN ANALYZE
SELECT d.id, d.name, COUNT(t.id) AS trip_count
FROM drivers d JOIN trips t ON t.driver_id=d.id
WHERE d.city='Kolkata' AND t.status='COMPLETED'
GROUP BY d.id, d.name;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Practice: Latest Rider Trips",
      blocks: [
        { type: "paragraph", text: "Create rider/status/time/id key and return 20 completed trips. Add a keyset cursor and compare with deep offset." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Practice: Monthly Aggregate",
      blocks: [
        { type: "paragraph", text: "Aggregate November completed fares by city. Compare broad range, covering index and rollup table." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Practice: EXISTS and NOT EXISTS",
      blocks: [
        { type: "paragraph", text: "Find drivers with at least one trip and those with no trip. Add driver/status inner key and inspect anti/semi plans." },
        { type: "code", language: "sql", title: "join example", code: `
EXPLAIN ANALYZE
SELECT d.id, d.name, COUNT(t.id) AS trip_count
FROM drivers d JOIN trips t ON t.driver_id=d.id
WHERE d.city='Kolkata' AND t.status='COMPLETED'
GROUP BY d.id, d.name;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Practice: Fare Statistics",
      blocks: [
        { type: "paragraph", text: "Compare correlated AVG with a derived aggregate joined once per driver and compare 20 versus 20,000 outer rows." },
        { type: "code", language: "sql", title: "statistics example", code: `
ANALYZE TABLE trips UPDATE HISTOGRAM ON city,status,fare_paise WITH 100 BUCKETS;
ANALYZE TABLE trips;
SHOW INDEX FROM trips;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Practice: Stable Time Cursor",
      blocks: [
        { type: "paragraph", text: "Use requested_at and id as the cursor. Walk synthetic pages and verify no duplicates or omissions." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Practice: Full Regression",
      blocks: [
        { type: "paragraph", text: "Reproduce, baseline, explain/analyze, trace or counters, change one variable, verify concurrency and add guard." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Common Mistakes",
      blocks: [
        { type: "paragraph", text: "Avoid adding every-column indexes, using functions on keys, deep offset, SELECT *, broad NOT IN and long lock-holding transactions." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Final Summary",
      blocks: [
        { type: "paragraph", text: "Measure estimates and actual work, match key/equality/range/sort shapes, keep predicates sargable and use set-based joins or rollups for repeated subqueries." },
        { type: "code", language: "sql", title: "plan example", code: `
EXPLAIN FORMAT=TREE
SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata' AND status='COMPLETED'
ORDER BY requested_at DESC LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Action"], rows: [
          ["EXPLAIN estimate", "Does access shape match?", "Improve key/predicate"],
          ["EXPLAIN ANALYZE actual", "Which iterator repeats?", "Filter, index or rewrite"],
          ["Slow/Handler counters", "How much resource?", "Change one variable"],
          ["Concurrency", "Does it hold under load?", "Guard and rollback"],
        ] },
        { type: "paragraph", text: "Record this topic with the exact MySQL version, data distribution, bind values and cache state. The same plan label can have different cost on a small and a 500,000-row table." },
        { type: "callout", tone: "tip", title: "Lab checkpoint", text: "Capture before/after plan, p95/p99, actual rows, rows examined, sort/temp and Handler reads before accepting the change." },
      ],
    },
    {
      title: "Measured Lab: Key Length",
      blocks: [
        { type: "paragraph", text: "Compare composite key_len before and after a range." },
        { type: "code", language: "sql", title: "practice SQL", code: `
EXPLAIN SELECT id FROM trips WHERE status='COMPLETED' AND requested_at>='2026-11-01';
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
    {
      title: "Measured Lab: Covering Index",
      blocks: [
        { type: "paragraph", text: "Remove clustered lookup by covering output and filter columns." },
        { type: "code", language: "sql", title: "practice SQL", code: `
CREATE INDEX idx_cov ON trips(status,requested_at,id,fare_paise);
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
    {
      title: "Measured Lab: Join Grain",
      blocks: [
        { type: "paragraph", text: "Preaggregate before joining to prevent many-to-many trip multiplication." },
        { type: "code", language: "sql", title: "practice SQL", code: `
SELECT * FROM (SELECT rider_id,COUNT(*) n FROM trips GROUP BY rider_id)x;
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
    {
      title: "Measured Lab: Hash Join",
      blocks: [
        { type: "paragraph", text: "Disable indexes as a controlled test and inspect whether hash join is selected." },
        { type: "code", language: "sql", title: "practice SQL", code: `
SET optimizer_switch='hash_join_cost_based=on';
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
    {
      title: "Measured Lab: Semi Join Strategy",
      blocks: [
        { type: "paragraph", text: "Compare FirstMatch and Materialization only in a diagnostic session." },
        { type: "code", language: "sql", title: "practice SQL", code: `
EXPLAIN ANALYZE SELECT d.id FROM drivers d WHERE d.id IN (SELECT driver_id FROM trips);
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
    {
      title: "Measured Lab: NOT EXISTS",
      blocks: [
        { type: "paragraph", text: "Verify anti join result against a corrected NOT IN example." },
        { type: "code", language: "sql", title: "practice SQL", code: `
SELECT id FROM drivers d WHERE NOT EXISTS (SELECT 1 FROM trips t WHERE t.driver_id=d.id);
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
    {
      title: "Measured Lab: Derived Pushdown",
      blocks: [
        { type: "paragraph", text: "Inspect whether a derived WHERE predicate is pushed or merged." },
        { type: "code", language: "sql", title: "practice SQL", code: `
EXPLAIN ANALYZE SELECT * FROM (SELECT driver_id,COUNT(*) n FROM trips GROUP BY driver_id)x WHERE n>=100;
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
    {
      title: "Measured Lab: Recursive CTE",
      blocks: [
        { type: "paragraph", text: "Cycle guard recursion at depth and visited path." },
        { type: "code", language: "sql", title: "practice SQL", code: `
WITH RECURSIVE c AS (SELECT 1 id UNION ALL SELECT id+1 FROM c WHERE id<100) SELECT * FROM c;
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
    {
      title: "Measured Lab: Sort Memory",
      blocks: [
        { type: "paragraph", text: "Measure sort spills with realistic row and result width." },
        { type: "code", language: "sql", title: "practice SQL", code: `
SHOW STATUS LIKE 'Sort%';
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
    {
      title: "Measured Lab: Temp Disk",
      blocks: [
        { type: "paragraph", text: "Separate temp creation from disk spill counters." },
        { type: "code", language: "sql", title: "practice SQL", code: `
SHOW SESSION STATUS LIKE 'Created_tmp%';
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
    {
      title: "Measured Lab: Partition Range",
      blocks: [
        { type: "paragraph", text: "Use half-open range and inspect EXPLAIN PARTITIONS." },
        { type: "code", language: "sql", title: "practice SQL", code: `
EXPLAIN PARTITIONS SELECT * FROM trips WHERE requested_at>='2026-11-01' AND requested_at<'2026-12-01';
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
    {
      title: "Practice: Covering Projection",
      blocks: [
        { type: "paragraph", text: "Keep list projections narrow and test whether coverage removes clustered rows." },
        { type: "code", language: "sql", title: "practice SQL", code: `
SELECT id,fare_paise,requested_at FROM trips WHERE status='COMPLETED' LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
    {
      title: "Practice: NULL Rewrites",
      blocks: [
        { type: "paragraph", text: "Compare NOT IN and NOT EXISTS under a NULL inner key." },
        { type: "code", language: "sql", title: "practice SQL", code: `
SELECT id FROM drivers d WHERE NOT EXISTS (SELECT 1 FROM trips t WHERE t.driver_id=d.id);
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
    {
      title: "Practice: Window Sort",
      blocks: [
        { type: "paragraph", text: "Filter one latest row in an outer CTE and inspect partition sort." },
        { type: "code", language: "sql", title: "practice SQL", code: `
WITH r AS (SELECT t.*,ROW_NUMBER() OVER(PARTITION BY rider_id ORDER BY requested_at DESC) n FROM trips t) SELECT * FROM r WHERE n=1;
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
    {
      title: "Practice: Buffer Pool",
      blocks: [
        { type: "paragraph", text: "Calculate buffer hit behavior from logical and disk reads." },
        { type: "code", language: "sql", title: "practice SQL", code: `
SHOW GLOBAL STATUS WHERE Variable_name LIKE 'Innodb_buffer_pool_%';
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
    {
      title: "Practice: Lock Wait",
      blocks: [
        { type: "paragraph", text: "Record block and wait transaction under a held row lock." },
        { type: "code", language: "sql", title: "practice SQL", code: `
SHOW STATUS LIKE 'Table_locks%';
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
    {
      title: "Practice: Query Digest",
      blocks: [
        { type: "paragraph", text: "Aggregate digest count, latency and rows examined." },
        { type: "code", language: "sql", title: "practice SQL", code: `
SELECT DIGEST_TEXT,COUNT_STAR,SUM_ROWS_EXAMINED FROM performance_schema.events_statements_summary_by_digest LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
    {
      title: "Practice: Rollout",
      blocks: [
        { type: "paragraph", text: "Use visible/invisible index plus online DDL as rollback choices." },
        { type: "code", language: "sql", title: "practice SQL", code: `
ALTER TABLE trips ALTER INDEX idx_trips_status_time VISIBLE;
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
    {
      title: "Practice: CI Plan Guard",
      blocks: [
        { type: "paragraph", text: "Assert key/range/no-filesort/no-temp for seed distributions." },
        { type: "code", language: "sql", title: "practice SQL", code: `
EXPLAIN FORMAT=TREE SELECT id FROM trips WHERE status='COMPLETED' LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
    {
      title: "Practice: Final Review",
      blocks: [
        { type: "paragraph", text: "Review baseline, SQL, key, estimated plan, actual plan and rollback." },
        { type: "code", language: "sql", title: "practice SQL", code: `
EXPLAIN ANALYZE SELECT id FROM trips WHERE city='Kolkata' LIMIT 20;
` },
        { type: "table", headers: ["Evidence", "Question", "Acceptance"], rows: [
          ["Plan", "Is access selective?", "Range/key or justified scan"],
          ["Actual rows", "Do estimates match?", "Explain any skew"],
          ["Latency", "Is p95/p99 improved?", "Accept with concurrency"],
          ["Rollback", "Can change be undone?", "Document and guard"],
        ] },
        { type: "callout", tone: "tip", title: "Measured practice", text: "Save SQL, plan, rows examined, sort/temp, Handler counters and result count for both old and new shapes." },
      ],
    },
  ],
};
