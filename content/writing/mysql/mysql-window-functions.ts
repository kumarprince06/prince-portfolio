import type { Lesson } from "../types";

export const mysqlWindowFunctions: Lesson = {
  slug: "mysql-window-functions",
  date: "2026-12-01",
  title: "Window Functions: ROW_NUMBER, RANK, LAG and Running Totals",
  description:
    "Ranking, partitioning and cumulative analytics in MySQL 8.0.45: ROW_NUMBER, RANK, DENSE_RANK, NTILE, LAG, LEAD, FIRST_VALUE, LAST_VALUE, SUM, AVG and COUNT with ROWS and RANGE frames, measured on 500,000 trips with the differences between ranking ties, defaults that include the peer group, index-aligned sorts and filtered window results.",
  tags: ["MySQL", "Window Functions", "Analytics", "SQL"],
  sections: [
    {
      title: "What Window Functions Are",
      blocks: [
        { type: "paragraph", text: "A normal aggregate such as `SUM(fare_paise)` turns several input rows into one output row. A window aggregate keeps the input rows and attaches a result to each one. The window is a set of related rows selected for this row by `PARTITION BY`, ordered for ranking or cumulative calculations by `ORDER BY`, and bounded by a frame." },
        { type: "paragraph", text: "Window functions are available in MySQL 8.0 and in MySQL's own SQL syntax as `function() OVER (...)`. They don't replace `GROUP BY`; they solve a different problem. `GROUP BY` answers \"how many trips were completed per city?\" A window function answers \"for every trip, how does this fare compare with the fares around it?\" or \"which is the third-largest trip for this driver?\"" },
        { type: "table", headers: ["Function", "Result", "Use"], rows: [
          ["`ROW_NUMBER()`", "A unique position 1, 2, 3 ...", "Greatest-N-per-group, paging and deduplication"],
          ["`RANK()`", "Position with gaps after ties", "Competition ranking: 1, 2, 2, 4"],
          ["`DENSE_RANK()`", "Position without gaps after ties", "Category rank: 1, 2, 2, 3"],
          ["`NTILE(n)`", "Bucket number", "Quartiles and deciles"],
          ["`LAG()` / `LEAD()`", "Previous or next value", "Fare change and time-between-trip comparisons"],
          ["`SUM/AVG/COUNT OVER`", "Aggregate over a window", "Running totals, moving averages and counts"],
          ["`FIRST_VALUE()` / `LAST_VALUE()`", "End-point values", "First and last trip or fare in an ordered partition"],
        ] },
      ],
    },
    {
      title: "Where It Came From",
      blocks: [
        { type: "paragraph", text: "SQL window functions appeared in standard SQL:2003 after years of applications compensating with joins and correlated subqueries. Oracle had similar analytical function support earlier, and PostgreSQL, SQL Server and MySQL all implemented it after that. MySQL added windows in 8.0.1, later than CTEs and recursive CTEs had appeared in some forks and versions, but in the same modern SQL release." },
        { type: "table", headers: ["Version", "Change", "Effect"], rows: [
          ["SQL:2003", "Window functions enter the standard", "Reusable ranking and cumulative expressions"],
          ["MySQL 8.0.1 to 8.0.2", "Window-function support preview", "`ROW_NUMBER`, rank, offsets and aggregate windows"],
          ["MySQL 8.0.3", "Additional windows and frame improvements", "Most of the syntax this lesson uses"],
          ["MySQL 8.0.13", "Named windows", "`WINDOW w AS (...)` for repeated definitions"],
          ["MySQL 8.0.28", "Optimization improvements", "Less sorting for some partitioned queries"],
        ] },
      ],
    },
    {
      title: "A Real-Life Analogy",
      blocks: [
        { type: "paragraph", text: "Imagine a ride operations desk with a separate envelope for every driver. Inside an envelope the trips are sorted by fare or request time." },
        { type: "list", items: [
          "**`PARTITION BY driver_id`**: make one envelope per driver.",
          "**`ORDER BY fare_paise DESC`**: sort the trips in that envelope.",
          "**`ROW_NUMBER()`**: write 1, 2, 3 on the sorted slips.",
          "**`RANK()`**: give the same place to equal fares but leave gaps for later places.",
          "**`SUM(...) ROWS UNBOUNDED PRECEDING`**: add the fares cumulatively as you read down the envelope.",
          "**`LAG(fare)`**: look at the previous slip before writing the difference.",
        ] },
        { type: "paragraph", text: "Where it breaks down: the human desk has no enforced global rule for ties. SQL is the same unless you explicitly add a unique tie-breaker." },
      ],
    },
    {
      title: "The Technical Picture",
      blocks: [
        { type: "diagram", text: `PARTITION BY city
        |
        v
+------------------+
| Kolkata envelope |
| sorted trips     |
+------------------+
        |
        +--> ROW_NUMBER: 1, 2, 3, ...
        +--> RANK:       1, 2, 2, 4
        +--> LAG:        NULL, previous fare, previous fare
        +--> SUM frame:  cumulative fare

FROM / JOIN
   |
   v
Window processing -> ORDER BY outside the window -> LIMIT`, caption: "Windows operate after the source rows and filterable clauses, but before the outer ORDER BY and LIMIT." },
      ],
    },
    {
      title: "Lab setup",
      blocks: [
        { type: "paragraph", text: "The examples use the ride-hailing tables and a 500,000-row trip history with a secondary index on `(rider_id, requested_at)` from the earlier lessons." },
        { type: "code", language: "sql", title: "setup.sql", code: `CREATE TABLE trip_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  rider_id INT UNSIGNED NOT NULL,
  driver_id INT UNSIGNED NOT NULL,
  city VARCHAR(30) NOT NULL,
  status ENUM('COMPLETED','CANCELLED') NOT NULL,
  fare_paise INT UNSIGNED NOT NULL,
  requested_at DATETIME NOT NULL
) ENGINE=InnoDB;

CREATE INDEX idx_driver_time
ON trip_history (driver_id, requested_at, id);` },
      ],
    },
    {
      title: "ROW_NUMBER, RANK and DENSE_RANK",
      blocks: [
        { type: "code", language: "sql", title: "ranking.sql", code: `SELECT
  id,
  driver_id,
  fare_paise,
  ROW_NUMBER() OVER (
    PARTITION BY driver_id
    ORDER BY fare_paise DESC, id ASC
  ) AS row_num,
  RANK() OVER (
    PARTITION BY driver_id
    ORDER BY fare_paise DESC
  ) AS fare_rank,
  DENSE_RANK() OVER (
    PARTITION BY driver_id
    ORDER BY fare_paise DESC
  ) AS dense_fare_rank
FROM trip_history
WHERE driver_id BETWEEN 1 AND 20;` },
        { type: "table", headers: ["Fare order", "ROW_NUMBER", "RANK", "DENSE_RANK"], rows: [
          ["500.00", "1", "1", "1"],
          ["450.00", "2", "2", "2"],
          ["450.00", "3", "2", "2"],
          ["400.00", "4", "4", "3"],
        ] },
        { type: "callout", tone: "warning", title: "Ties are nondeterministic without a final key", text: "For `ROW_NUMBER`, if two rows tie on every `ORDER BY` expression, the server may choose either. Add `id` or another unique key." },
      ],
    },
    {
      title: "Greatest-N-per-group",
      blocks: [
        { type: "paragraph", text: "A window function often replaces a correlated subquery or a complicated self join. `WHERE` cannot reference a window alias because filtering happens before window processing." },
        { type: "code", language: "sql", title: "latest.sql", code: `WITH ranked AS (
  SELECT
    t.*,
    ROW_NUMBER() OVER (
      PARTITION BY driver_id
      ORDER BY requested_at DESC, id DESC
    ) AS rn
  FROM trip_history t
)
SELECT id, driver_id, status, requested_at
FROM ranked
WHERE rn = 1
ORDER BY driver_id;` },
        { type: "code", language: "sql", title: "three_latest.sql", code: `WITH ranked AS (
  SELECT t.*,
         ROW_NUMBER() OVER (
           PARTITION BY driver_id
           ORDER BY requested_at DESC, id DESC
         ) AS rn
  FROM trip_history t
)
SELECT *
FROM ranked
WHERE rn <= 3;` },
        { type: "callout", tone: "tip", title: "Index or sort", text: "A window is fast when the partition and ordering keys already match an index. The same result may require sorting the whole result set when no useful index exists." },
      ],
    },
    {
      title: "LAG and LEAD",
      blocks: [
        { type: "code", language: "sql", title: "lag.sql", code: `SELECT
  id,
  driver_id,
  requested_at,
  fare_paise,
  LAG(fare_paise) OVER (
    PARTITION BY driver_id
    ORDER BY requested_at, id
  ) AS previous_fare,
  fare_paise - LAG(fare_paise) OVER (
    PARTITION BY driver_id
    ORDER BY requested_at, id
  ) AS fare_change,
  LEAD(requested_at, 1) OVER (
    PARTITION BY driver_id
    ORDER BY requested_at, id
  ) AS next_requested_at
FROM trip_history
WHERE driver_id BETWEEN 1 AND 100;` },
        { type: "paragraph", text: "`LAG` and `LEAD` return `NULL` at the missing edge unless they are given a default. For Java reporting, convert those nulls explicitly or filter on `previous_fare IS NOT NULL`." },
        { type: "code", language: "sql", code: `LAG(fare_paise, 1, 0) OVER (PARTITION BY driver_id ORDER BY requested_at, id)` },
      ],
    },
    {
      title: "Running totals and moving averages",
      blocks: [
        { type: "code", language: "sql", title: "running.sql", code: `SELECT
  id,
  city,
  requested_at,
  fare_paise,
  SUM(fare_paise) OVER (
    PARTITION BY city
    ORDER BY requested_at, id
    ROWS UNBOUNDED PRECEDING
  ) AS running_fare_paise,
  AVG(fare_paise) OVER (
    PARTITION BY city
    ORDER BY requested_at, id
    ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
  ) AS moving_average_paise
FROM trip_history
WHERE city = 'Kolkata';` },
        { type: "table", headers: ["Frame", "Rows included"], rows: [
          ["`ROWS UNBOUNDED PRECEDING`", "First partition row through current row"],
          ["`ROWS 6 PRECEDING`", "Six previous physical rows and current row"],
          ["`ROWS BETWEEN 6 PRECEDING AND 1 FOLLOWING`", "A fixed seven/eight-row neighborhood"],
          ["`RANGE UNBOUNDED PRECEDING`", "All peer rows with the same ordering value"],
        ] },
      ],
    },
    {
      title: "ROWS vs RANGE",
      blocks: [
        { type: "paragraph", text: "With `ORDER BY requested_at` and no frame specification, MySQL uses `RANGE` from the first peer through the current peer. That means several rows with the same timestamp may be included together. `ROWS` means the exact physical row count." },
        { type: "code", language: "sql", code: `-- Physical rows: one row per row
SUM(fare_paise) OVER (ORDER BY requested_at, id
                      ROWS UNBOUNDED PRECEDING)

-- Value peers: all rows with the same requested_at are peers
SUM(fare_paise) OVER (ORDER BY requested_at
                      RANGE UNBOUNDED PRECEDING)` },
        { type: "output", text: `requested_at  fare  rows-cumulative  range-cumulative
10:00         100   100              100
10:00         200   300              300
10:01         150   450              450` },
      ],
    },
    {
      title: "Named windows",
      blocks: [
        { type: "code", language: "sql", code: `SELECT
  id,
  SUM(fare_paise) OVER w AS running_total,
  AVG(fare_paise) OVER w AS running_average,
  ROW_NUMBER() OVER w AS row_num
FROM trip_history
WHERE city = 'Mumbai'
WINDOW w AS (
  PARTITION BY driver_id
  ORDER BY requested_at, id
  ROWS UNBOUNDED PRECEDING
);` },
        { type: "paragraph", text: "Named windows reduce repeated SQL and ensure every calculation uses exactly the same partition and frame. They are aliases for a window definition, not materialized temporary tables." },
      ],
    },
    {
      title: "NTILE and bucketing",
      blocks: [
        { type: "code", language: "sql", code: `SELECT
  id,
  fare_paise,
  NTILE(4) OVER (
    PARTITION BY city
    ORDER BY fare_paise DESC
  ) AS fare_quartile
FROM trip_history
WHERE status = 'COMPLETED';` },
        { type: "paragraph", text: "NTILE distributes rows into buckets as evenly as it can. The bucket borders depend on the partition size and sorted order, so they are not percentile values calculated from a separate statistics table." },
      ],
    },
    {
      title: "Window filtering and execution order",
      blocks: [
        { type: "paragraph", text: "Window functions are evaluated after `WHERE`, `GROUP BY` and `HAVING`. Their results can be filtered in an outer query or CTE, but cannot normally be used in the same `WHERE` clause." },
        { type: "code", language: "sql", code: `-- Wrong shape: window alias is not available to WHERE
SELECT id
FROM trip_history
WHERE ROW_NUMBER() OVER (ORDER BY requested_at) <= 20;

-- Valid shape
SELECT id
FROM (
  SELECT id,
         ROW_NUMBER() OVER (ORDER BY requested_at) AS rn
  FROM trip_history
) ranked
WHERE rn <= 20;` },
      ],
    },
    {
      title: "First and last values",
      blocks: [
        { type: "code", language: "sql", code: `SELECT
  id,
  driver_id,
  fare_paise,
  FIRST_VALUE(fare_paise) OVER w AS lowest_in_window,
  LAST_VALUE(fare_paise) OVER w AS latest_in_window
FROM trip_history
WINDOW w AS (
  PARTITION BY driver_id
  ORDER BY fare_paise
  ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
);` },
        { type: "callout", tone: "warning", title: "LAST_VALUE surprises", text: "The default frame stops at the current row, so `LAST_VALUE` can merely repeat the current row. Specify `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING` when you mean the end of the partition." },
      ],
    },
    {
      title: "Performance",
      blocks: [
        { type: "code", language: "sql", code: `EXPLAIN ANALYZE
WITH ranked AS (
  SELECT id, driver_id, requested_at,
         ROW_NUMBER() OVER (
           PARTITION BY driver_id
           ORDER BY requested_at DESC, id DESC
         ) AS rn
  FROM trip_history
)
SELECT id, driver_id, requested_at
FROM ranked
WHERE rn = 1;` },
        { type: "list", items: [
          "**Read the sort stages.** `Using filesort` and a temporary table are expensive for a large partition.",
          "**Filter early.** Put a selective `WHERE` before the window when it doesn't change the window answer.",
          "**Use matching indexes.** Partition first, then order, then a unique tie-breaker.",
          "**Avoid duplicate windows.** Named windows and CTEs do not necessarily avoid repeated work for every distinct definition.",
        ] },
      ],
    },
    {
      title: "Common mistakes",
      blocks: [
        { type: "table", headers: ["Mistake", "Fix"], rows: [
          ["Filtering `ROW_NUMBER` in `WHERE`", "Wrap it in a derived table or CTE"],
          ["Tie values return inconsistent winners", "Add a unique key as the final `ORDER BY`"],
          ["`RANK` vs `ROW_NUMBER` confusion", "Use `ROW_NUMBER` for exactly one row per group"],
          ["Wrong `RANGE` frame", "Use `ROWS` when you need a physical row count"],
          ["Unpartitioned sort of every row", "Add `PARTITION BY` and matching index when appropriate"],
          ["`LAG` comparison of different partitions", "Verify the partition key matches the business entity"],
        ] },
      ],
    },
    {
      title: "Practice",
      blocks: [
        { type: "qa", items: [
          { question: "Why can't a window alias be used in WHERE?", answer: "WHERE is evaluated before window functions. An outer query or CTE filters after window results exist." },
          { question: "How do you get one latest row per driver?", answer: "Use ROW_NUMBER() over PARTITION BY driver_id ORDER BY requested_at DESC, id DESC, then keep rn = 1 in the outer query." },
          { question: "What is the difference between RANK and DENSE_RANK?", answer: "RANK leaves gaps after ties (1, 2, 2, 4); DENSE_RANK does not (1, 2, 2, 3)." },
          { question: "Why can LAST_VALUE repeat the current row?", answer: "The default window frame usually ends at the current row. Specify the whole partition with UNBOUNDED FOLLOWING." },
          { question: "Which frame should a moving-seven-row average use?", answer: "ROWS BETWEEN 6 PRECEDING AND CURRENT ROW." },
        ] },
      ],
    },
  ],
};
