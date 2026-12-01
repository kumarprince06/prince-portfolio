import type { Lesson } from "../types";

export const mysqlQueryOptimisation: Lesson = {
  slug: "mysql-query-optimisation",
  date: "2026-12-01",
  title: "MySQL Query Optimisation",
  description:
    "Reading EXPLAIN and EXPLAIN ANALYZE, using optimizer traces and finding the cheapest rewrite for slow queries.",
  tags: ["MySQL", "Query Optimisation", "EXPLAIN", "InnoDB"],
  sections: [
    {
      title: "Measure with EXPLAIN ANALYZE",
      blocks: [
        { type: "paragraph", text: "EXPLAIN shows the optimizer's estimate and chosen access method. EXPLAIN ANALYZE executes the query and adds actual rows, loops and time, making it suitable for reproducing and fixing expensive plans." },
        { type: "code", language: "sql", code: `EXPLAIN FORMAT=JSON
SELECT *
FROM trips
WHERE city = 'Kolkata'
  AND status = 'COMPLETED'
ORDER BY requested_at DESC
LIMIT 20;

EXPLAIN ANALYZE
SELECT *
FROM trips
WHERE city = 'Kolkata'
  AND status = 'COMPLETED'
ORDER BY requested_at DESC
LIMIT 20;` },
        { type: "table", headers: ["Look for", "Warning sign"], rows: [
          ["rows vs actual_rows", "Estimates differ dramatically"],
          ["Access type", "ALL or full index scan"],
          ["Extra", "Using temporary or Using filesort"],
          ["Loops", "Millions of inner-loop executions"],
          ["Handler reads", "Many random or next-row reads"],
        ] },
      ],
    },
    {
      title: "Common rewrites",
      blocks: [
        { type: "code", language: "sql", title: "bad.sql", code: `SELECT * FROM trips
WHERE YEAR(requested_at) = 2026
  AND LOWER(city) = 'kolkata';` },
        { type: "code", language: "sql", title: "better.sql", code: `SELECT * FROM trips
WHERE requested_at >= '2026-01-01'
  AND requested_at < '2027-01-01'
  AND city = 'Kolkata';` },
        { type: "paragraph", text: "Keep indexed columns unchanged by functions and ranges. Prefer keyset pagination over growing OFFSET values. Add a unique tie-breaker to every sorted page." },
        { type: "code", language: "sql", code: `SELECT id, requested_at, fare_paise
FROM trips
WHERE (requested_at, id) < ('2026-11-30 10:00:00', 4242)
ORDER BY requested_at DESC, id DESC
LIMIT 20;` },
      ],
    },
    {
      title: "Statistics and slow queries",
      blocks: [
        { type: "code", language: "sql", code: `SET SESSION long_query_time = 0.1;
SET GLOBAL slow_query_log = 'ON';

ANALYZE TABLE trips;
SHOW INDEX FROM trips;

SELECT event_id, sql_text, rows_examined, timer_wait
FROM performance_schema.events_statements_history
ORDER BY timer_wait DESC
LIMIT 20;` },
        { type: "callout", tone: "tip", title: "Fix the shape first", text: "Before tuning server variables, remove accidental full scans, replace functions on indexed columns, reduce joins and fetch only the needed columns." },
      ],
    },
  ],
};
