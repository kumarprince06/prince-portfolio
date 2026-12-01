import type { Lesson } from "../types";

export const mysqlQueryOptimisation: Lesson = {
  slug: "mysql-query-optimisation",
  date: "2026-12-01",
  title: "MySQL Query Optimisation",
  description:
    "Reading EXPLAIN and EXPLAIN ANALYZE, interpreting estimates and actual rows, measuring Handler reads and temporary tables, finding rewrite opportunities, maintaining statistics and validating improvements on 500,000-trip workloads.",
  tags: ["MySQL", "Query Optimisation", "EXPLAIN", "Indexes", "InnoDB"],
  sections: [
    {
      title: "What Query Optimisation Means",
      blocks: [
        { type: "paragraph", text: "The SQL optimizer chooses an access path and execution plan. It estimates row counts and costs, then chooses among table scans, index ranges, joins, sorts and temporary tables. Optimisation means lowering actual work, not merely making a query look shorter." },
        { type: "table", headers: ["Physical cost", "Examples"], rows: [
          ["Table/index pages", "Buffer-pool reads and disk I/O"],
          ["Rows examined", "Rows pulled for predicates and joins"],
          ["Sorting", "Filesort, priority queue or in-memory sort"],
          ["Temporary tables", "Grouping, distinct and hash structures"],
          ["Network", "Rows and columns sent to the application"],
          ["Locking", "Rows and ranges held during DML"],
        ] },
      ],
    },
    {
      title: "A measured optimisation process",
      blocks: [
        { type: "list", ordered: true, items: [
          "**Reproduce.** Use the real predicate values and data distribution.",
          "**Baseline.** Measure actual time and rows examined.",
          "**Inspect.** Read `EXPLAIN ANALYZE`, handler counters and slow-log fields.",
          "**Identify the waste.** Full scan, wrong join order, sort or temporary table.",
          "**Change one variable.** Rewrite SQL or add one focused index.",
          "**Repeat.** Warm/cold cache and concurrency measurements both matter.",
          "**Protect it.** Add a regression test or alert for the query's latency and scan threshold.",
        ] },
      ],
    },
    {
      title: "EXPLAIN",
      blocks: [
        { type: "code", language: "sql", code: `EXPLAIN
SELECT id, driver_id, fare_paise
FROM trips
WHERE city='Kolkata'
  AND status='COMPLETED'
  AND requested_at >= '2026-11-01'
ORDER BY requested_at DESC
LIMIT 20;

EXPLAIN FORMAT=TREE
SELECT id, driver_id, fare_paise
FROM trips
WHERE city='Kolkata'
  AND status='COMPLETED'
  AND requested_at >= '2026-11-01'
ORDER BY requested_at DESC
LIMIT 20;` },
        { type: "table", headers: ["Column", "Use"], rows: [
          ["`type`", "Access method: const, ref, range, index or ALL"],
          ["`possible_keys`", "Indexes the optimizer considered"],
          ["`key`", "Index selected"],
          ["`key_len`", "How many prefix bytes/characters of a composite key were used"],
          ["`rows`", "Estimated rows, not actual rows"],
          ["`filtered`", "Estimated fraction passing the remaining predicate"],
          ["`Extra`", "Filesort, temporary table, covering or index condition details"],
        ] },
      ],
    },
    {
      title: "EXPLAIN ANALYZE",
      blocks: [
        { type: "paragraph", text: "`EXPLAIN ANALYZE` executes the statement and reports actual iterator counts and time. It is available in MySQL 8.0.18 and later. Read nested iterator plans from the bottom upward." },
        { type: "code", language: "sql", code: `EXPLAIN ANALYZE
SELECT city, COUNT(*), SUM(fare_paise)
FROM trips
WHERE status='COMPLETED'
  AND requested_at >= '2026-11-01'
GROUP BY city
ORDER BY COUNT(*) DESC
LIMIT 10;` },
        { type: "table", headers: ["Actual field", "Question"], rows: [
          ["`actual time`", "How long this iterator stage took"],
          ["`rows`", "Actual rows produced"],
          ["`loops`", "How many times the iterator ran"],
          ["Rows x loops", "Repeated inner-loop cost"],
        ] },
      ],
    },
    {
      title: "The four access stories",
      blocks: [
        { type: "table", headers: ["Access", "Shape", "Usually good for"], rows: [
          ["`const`", "Unique key matches one row", "Primary key and unique key lookups"],
          ["`ref`", "One or more rows for key value", "Equality on secondary key"],
          ["`range`", "Ordered interval", "Between, >=, <, IN"],
          ["`ALL`", "Full table pages", "Small tables or low-selectivity scans that still read few rows"],
        ] },
      ],
    },
    {
      title: "The slow full scan",
      blocks: [
        { type: "code", language: "sql", code: `EXPLAIN ANALYZE
SELECT *
FROM trips
WHERE LOWER(city)='kolkata';` },
        { type: "code", language: "sql", title: "rewrite.sql", code: `CREATE INDEX idx_trips_city ON trips(city);

EXPLAIN ANALYZE
SELECT *
FROM trips
WHERE city='Kolkata';` },
        { type: "paragraph", text: "The function `LOWER(city)` prevents a normal B-tree index lookup on `city`. The rewrite removes the function and lets MySQL use the indexed collation directly." },
      ],
    },
    {
      title: "Predicates and index ranges",
      blocks: [
        { type: "code", language: "sql", code: `CREATE INDEX idx_trip_status_time
ON trips(status, requested_at);

-- Sargable
WHERE status='COMPLETED'
  AND requested_at >= '2026-11-01'
  AND requested_at < '2026-12-01';

-- Less index-friendly
WHERE status='COMPLETED'
  AND YEAR(requested_at)=2026;` },
        { type: "paragraph", text: "A **sargable** predicate allows an index to reject nonmatching values. Range comparisons on a transformed column do not preserve the original index key." },
      ],
    },
    {
      title: "Join order and join algorithms",
      blocks: [
        { type: "code", language: "sql", code: `EXPLAIN ANALYZE
SELECT d.id, d.name, COUNT(t.id)
FROM drivers d
JOIN trips t ON t.driver_id=d.id
WHERE d.city='Kolkata'
  AND t.requested_at >= '2026-11-01'
GROUP BY d.id, d.name;` },
        { type: "table", headers: ["Join shape", "Best for"], rows: [
          ["Nested loop", "Small outer set with indexed inner lookup"],
          ["Block nested loop", "Older hash-join fallback or joined table buffers"],
          ["Hash join", "Equi-joins without a useful index in MySQL 8.0.18+"],
        ] },
        { type: "callout", tone: "tip", title: "Filter before joining", text: "Reduce rows before a join where it does not change the answer. Derived tables and CTEs should not be written as an assumed performance trick." },
      ],
    },
    {
      title: "Filesort and temporary tables",
      blocks: [
        { type: "code", language: "sql", code: `EXPLAIN
SELECT city, COUNT(*) AS trip_count
FROM trips
WHERE status='COMPLETED'
GROUP BY city
ORDER BY trip_count DESC
LIMIT 10;` },
        { type: "table", headers: ["Extra", "Meaning"], rows: [
          ["`Using temporary`", "Rows are grouped or deduplicated in a temporary structure"],
          ["`Using filesort`", "Rows need an external or memory sort"],
          ["`Using index`", "The requested columns can come from an index"],
        ] },
        { type: "paragraph", text: "MySQL can sort in memory or spill to a temporary table. `Using filesort` is not a guarantee of disk I/O; it names the sort operator." },
      ],
    },
    {
      title: "Keyset pagination",
      blocks: [
        { type: "code", language: "sql", title: "offset.sql", code: `SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata'
ORDER BY fare_paise DESC, id DESC
LIMIT 20 OFFSET 499980;` },
        { type: "code", language: "sql", title: "keyset.sql", code: `SELECT id, fare_paise, requested_at
FROM trips
WHERE city='Kolkata'
  AND (fare_paise, id) < (30000, 4242)
ORDER BY fare_paise DESC, id DESC
LIMIT 20;` },
        { type: "paragraph", text: "OFFSET reads and discards rows before sending 20. Keyset paging resumes at the last unique tuple and can perform much less work, but it cannot jump to arbitrary page numbers." },
      ],
    },
    {
      title: "Statistics",
      blocks: [
        { type: "code", language: "sql", code: `ANALYZE TABLE trips;
SHOW INDEX FROM trips;

SELECT TABLE_NAME, TABLE_ROWS, DATA_LENGTH, INDEX_LENGTH
FROM information_schema.tables
WHERE TABLE_SCHEMA='ride_hailing'
  AND TABLE_NAME='trips';` },
        { type: "paragraph", text: "The optimizer depends on cardinality and distribution estimates. Stale statistics can make MySQL prefer a table scan or a low-quality secondary index. Re-run `ANALYZE TABLE` after a large data distribution change." },
      ],
    },
    {
      title: "Slow-query log",
      blocks: [
        { type: "code", language: "sql", code: `SET GLOBAL slow_query_log='ON';
SET GLOBAL long_query_time=0.1;
SET GLOBAL log_queries_not_using_indexes='ON';

SHOW GLOBAL STATUS LIKE 'Slow_queries';` },
        { type: "paragraph", text: "Log an SQL digest, rows examined and execution time. A 10 ms query that examines 10 million rows may become a problem as traffic or data grows." },
      ],
    },
    {
      title: "Handler counters",
      blocks: [
        { type: "code", language: "sql", code: `FLUSH STATUS;
SELECT COUNT(*)
FROM trips
WHERE status='COMPLETED';

SHOW SESSION STATUS LIKE 'Handler_read%';
SHOW SESSION STATUS LIKE 'Handler_write%';` },
        { type: "table", headers: ["Counter", "Meaning"], rows: [
          ["`Handler_read_key`", "Read by a key lookup"],
          ["`Handler_read_next`", "Read next row in key or range order"],
          ["`Handler_read_rnd_next`", "Read next table row during a scan"],
          ["`Handler_read_rnd`", "Read a row by a calculated location"],
        ] },
      ],
    },
    {
      title: "Optimizer hints",
      blocks: [
        { type: "code", language: "sql", code: `SELECT /*+ INDEX(trips idx_trip_status_time) */
       id
FROM trips
WHERE status='COMPLETED'
  AND requested_at >= '2026-11-01';

SELECT /*+ NO_INDEX(trips PRIMARY) */
       id
FROM trips
WHERE id > 100;` },
        { type: "callout", tone: "warning", title: "Hints are a last resort", text: "An index hint can protect a known workload but makes a plan less adaptive. Fix the SQL shape and indexes first, and test with real distributions." },
      ],
    },
    {
      title: "Rewrite patterns",
      blocks: [
        { type: "table", headers: ["Slow pattern", "Rewrite"], rows: [
          ["`WHERE YEAR(date)=2026`", "Use `date >= '2026-01-01' AND date < '2027-01-01'`"],
          ["`WHERE col LIKE '%term%'`", "Full-text or a derived n-gram strategy if appropriate"],
          ["Growing `OFFSET`", "Keyset pagination"],
          ["Correlated scalar repeated per row", "Derived table, join or CTE when it can be grouped"],
          ["Large `IN (....10,000 ids)`", "Temporary table or JSON_TABLE depending on shape"],
          ["Joining before filtering", "Filter indexed dimensions before aggregation"],
        ] },
      ],
    },
    {
      title: "Java-side validation",
      blocks: [
        { type: "code", language: "java", code: `@RequestMapping("/trips")
public Page<Trip> findTrips(@RequestParam Instant after,
                            @RequestParam long lastId) {
  return repository.findPageAfter(city, after, lastId, PageRequest.of(0, 20));
}` },
        { type: "paragraph", text: "Fetch only required columns, set query timeouts in the environment or driver, and expose slow-query metrics. A DTO projection can avoid selecting full entities into memory." },
      ],
    },
    {
      title: "Practice",
      blocks: [
        { type: "qa", items: [
          { question: "Which tool executes and reports actual rows?", answer: "EXPLAIN ANALYZE in MySQL 8.0.18 and later." },
          { question: "What does a filesort mean?", answer: "Rows need sorting outside the natural access order. It may sort in memory or spill." },
          { question: "Why can OFFSET be slow?", answer: "The server must read and discard the skipped rows." },
          { question: "Why transform YEAR(date)?", answer: "A function on the indexed column prevents a simple key range." },
          { question: "What should be measured before adding an index?", answer: "Actual rows examined, latency, buffer reads, write cost and storage." },
        ] },
      ],
    },
  ],
};
