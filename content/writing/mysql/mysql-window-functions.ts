import type { Lesson } from "../types";

export const mysqlWindowFunctions: Lesson = {
  slug: "mysql-window-functions",
  date: "2026-12-01",
  title: "Window Functions: ROW_NUMBER, RANK, LAG and Running Totals",
  description:
    "A detailed, measured guide to MySQL 8.0.45 window functions: SQL:2003 history, partitions and frames, deterministic ranking and ties, greatest-N-per-group, NTILE and distribution functions, offsets, value functions, running and moving aggregates, ROWS versus RANGE defaults and boundaries, named windows, filtering, NULL and edge-case behavior, reproducible EXPLAIN ANALYZE comparisons on 500,000 trips, index and sort costs, JDBC result handling, common mistakes and hands-on practice.",
  tags: ["MySQL", "Window Functions", "Analytics", "SQL", "Query Optimisation"],
  sections: [
    {
      title: "What Window Functions Are",
      blocks: [
        {
          type: "paragraph",
          text: "A normal aggregate such as `SUM(fare_paise)` consumes a group of rows and returns one result per group. " +
            "A window function also calculates across related rows, but preserves the rows that went into the calculation. " +
            "It adds a result to each row, so a report can show a trip beside its driver's running revenue, its position " +
            "among that driver's trips, and the difference from the previous trip without collapsing the trip detail.",
        },
        {
          type: "paragraph",
          text: "The `OVER` clause describes which rows are visible to a window function. `PARTITION BY` divides the " +
            "input into independent groups; `ORDER BY` establishes a logical order inside each group; an optional frame " +
            "narrows the rows considered for the current row. These are three related but distinct ideas. A partition is " +
            "not a frame, and the window's order is not automatically the final order displayed to the client.",
        },
        {
          type: "paragraph",
          text: "MySQL has supported window functions since the MySQL 8.0 development series. They do not replace " +
            "`GROUP BY`, joins, or ordinary aggregates. Use grouping when the desired result has one row per group; use " +
            "a window when the desired result still has one row per source row and each row needs group context. " +
            "The examples here target MySQL 8.0.45 and explicitly call out places where a standard-SQL feature is not " +
            "available in MySQL.",
        },
        {
          type: "table",
          headers: ["Question", "Grouped aggregate", "Window calculation"],
          rows: [
            ["Revenue by driver", "`GROUP BY driver_id` returns one row per driver", "`SUM(...) OVER (PARTITION BY driver_id)` repeats the total beside each trip"],
            ["Rank each trip's fare", "Grouping loses individual trip identity", "`RANK() OVER (...)` keeps each trip and attaches its rank"],
            ["Compare adjacent trips", "A grouped result has no adjacent row", "`LAG()` reads the previous ordered row"],
            ["Seven-row moving average", "A grouped average has no per-row frame", "`AVG() OVER (... ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)`"],
          ],
        },
        {
          type: "callout",
          tone: "note",
          title: "Window function vocabulary",
          text: "A **partition** is a whole logical group, a **peer group** contains rows equal on every window `ORDER BY` " +
            "expression, and a **frame** is the subset of a partition visible from the current row. Ranking functions " +
            "normally reason about peers and partition order; aggregate and value functions can be frame-sensitive.",
        },
      ],
    },
    {
      title: "Where Window Functions Came From",
      blocks: [
        {
          type: "paragraph",
          text: "Before window syntax was common, developers expressed ranking and neighboring-row comparisons with " +
            "self joins, correlated subqueries, user variables, or application-side loops. Those approaches could be " +
            "hard to reason about: a correlated query might run once per source row, user-variable evaluation order " +
            "was not a reliable contract, and a self join could multiply rows. Window functions make the intended " +
            "partition, order, and frame explicit in one query expression.",
        },
        {
          type: "paragraph",
          text: "The SQL:2003 standard established the modern `OVER` syntax. Commercial database products had " +
            "analytical functions before MySQL adopted them. MySQL 8.0 brought window functions alongside a broader " +
            "set of SQL improvements, including common table expressions. Exact implementation details and supported " +
            "frame features still vary between database products; portability means checking the target engine rather " +
            "than assuming every standard clause exists everywhere.",
        },
        {
          type: "table",
          headers: ["Milestone", "Change", "Practical consequence"],
          rows: [
            ["Relational SQL before window functions", "Grouping and joins were the common analytical tools", "Keeping detail while attaching group context often needed rewrites"],
            ["SQL:2003", "Standardized window specifications and analytical functions", "A declarative expression for ordering, partitions and frames"],
            ["MySQL 8.0.1 development release", "Window-function implementation introduced", "Ranking, offsets and windowed aggregates become expressible"],
            ["MySQL 8.0.11 GA", "MySQL 8.0 general availability", "Window syntax becomes available in production 8.0 deployments"],
            ["MySQL 8.0.18", "`EXPLAIN ANALYZE` added", "Measured iterator execution can be compared with estimates"],
            ["MySQL 8.0.45", "Version used for this lesson's examples", "The behavior discussed is scoped to the current MySQL 8.0 family"],
          ],
        },
        {
          type: "paragraph",
          text: "The history matters because older advice sometimes recommends session variables for row numbering or a " +
            "self join for a running total. Those patterns have implicit ordering or quadratic work. A window gives " +
            "the server a semantic description of what is required, which is clearer and allows it to plan sorting " +
            "and window evaluation deliberately. It does not guarantee that every window query is cheap: sorting a " +
            "large unindexed input can still be expensive.",
        },
        {
          type: "qa",
          items: [
            {
              question: "What problem does the SQL:2003 window feature solve?",
              answer: "It lets one query calculate over related, ordered rows while retaining each input row, instead of forcing the application to collapse groups or construct neighboring-row joins.",
            },
            {
              question: "Does the SQL standard guarantee identical optimizer behavior?",
              answer: "No. The syntax defines results; each engine's optimizer and supported feature subset determine execution and some dialect details.",
            },
          ],
        },
      ],
    },
    {
      title: "A Real-Life Analogy",
      blocks: [
        {
          type: "paragraph",
          text: "Imagine a ride-operations desk that has one folder for each driver. Every trip is a slip in one folder. " +
            "An analyst can leave every slip on the desk and write extra information on it: its place by fare, the " +
            "fare on the previous trip, or the running sum of fares seen so far. The slips are still present after " +
            "the calculations, which is the defining contrast with grouping.",
        },
        {
          type: "list",
          items: [
            "**`PARTITION BY driver_id` is one folder per driver.** A driver in another folder never contributes to this driver's calculation.",
            "**`ORDER BY requested_at, id` sorts the slips.** The unique id resolves two trips requested at the same instant into a repeatable sequence.",
            "**`ROW_NUMBER()` writes a unique sequence number on every slip.** `RANK()` gives equal fares equal positions and leaves gaps; `DENSE_RANK()` does not leave gaps.",
            "**A `ROWS` frame is a fixed number of slips around the current slip.** It does not matter whether two slips have identical timestamp values.",
            "**A `RANGE` frame is value-oriented.** Slips with equal order values are peers and may enter the frame together.",
            "**`LAG()` lets the analyst look back one slip.** It returns a value, not a joined row, and returns `NULL` when the requested prior row does not exist unless a default is supplied.",
          ],
        },
        {
          type: "paragraph",
          text: "Where the analogy breaks down: a filing clerk knows which slip is physically next, but SQL rows have no " +
            "inherent storage order. Only the `ORDER BY` inside the window defines logical adjacency, and a separate " +
            "outer `ORDER BY` is needed to guarantee the rows' display order. Ties are not secretly ordered by the " +
            "primary key unless the query says so.",
        },
        {
          type: "callout",
          tone: "warning",
          title: "Storage order is not a query contract",
          text: "Never rely on insertion order, clustered-index order, or the order observed in one execution. State " +
            "the window order explicitly, add a unique tie-breaker when stable row-by-row results matter, and specify " +
            "the outer query's order when the client needs presentation order.",
        },
      ],
    },
    {
      title: "The Technical Picture",
      blocks: [
        {
          type: "diagram",
          text: `FROM / JOIN produce candidate rows
                 |
                 v
          WHERE filters rows
                 |
                 v
     GROUP BY / HAVING if present
                 |
                 v
      WINDOW PARTITION + ORDER
                 |
                 +--> rank each row or peer group
                 +--> offset lookup (LAG / LEAD)
                 +--> apply aggregate / value frame
                 |
                 v
      SELECT output expressions
                 |
                 v
       outer ORDER BY / LIMIT

PARTITION BY driver_id
  driver 1: trip A -> trip B -> trip C
  driver 2: trip D -> trip E
  driver 3: (empty in this filtered input)`,
          caption: "Conceptual logical processing order. The optimizer may choose a different physical plan, but a window sees only rows that survive the query block's WHERE, GROUP BY and HAVING.",
        },
        {
          type: "heading",
          text: "Logical semantics are not the physical plan",
        },
        {
          type: "paragraph",
          text: "The diagram describes the logical result, not a promise that MySQL materializes each arrow as a separate " +
            "temporary table. The executor can combine work where legal. However, the phase distinction explains why " +
            "a window alias cannot be used in the same query block's `WHERE`: filtering happens before the window " +
            "result exists. It also explains why `LIMIT` in the outer query does not mean the window can safely " +
            "ignore rows that appear later in its partition.",
        },
        {
          type: "table",
          headers: ["Clause or operation", "Relationship to window result"],
          rows: [
            ["`FROM` and joins", "Define the input row set; a join that duplicates rows changes the window's input"],
            ["`WHERE`", "Removes rows before window evaluation"],
            ["`GROUP BY` and `HAVING`", "Form and filter grouped rows before the window phase"],
            ["Window `PARTITION BY` and `ORDER BY`", "Define logical groups and order for the function"],
            ["Outer `ORDER BY`", "Controls output order, independently of window order"],
            ["Outer `LIMIT`", "Limits displayed rows after the query's window result is determined"],
          ],
        },
        {
          type: "callout",
          tone: "tip",
          title: "Keep the two ORDER BY clauses separate in your head",
          text: "`ORDER BY` inside `OVER(...)` is the analytic sequence. `ORDER BY` at the end of the SELECT is the result presentation sequence. Include both when both matter; one does not imply the other.",
        },
      ],
    },
    {
      title: "Lab Setup and Reproducible Data",
      blocks: [
        {
          type: "paragraph",
          text: "The readable examples use a six-trip dataset with deliberate ties, a missing value at a partition edge, " +
            "repeated timestamps, a cancelled trip, and two drivers. The performance examples use 500,000 generated " +
            "trips and indexes that are added or removed between experiments. Fare is stored in integer paise so " +
            "financial examples never depend on binary floating-point representation.",
        },
        {
          type: "code",
          language: "sql",
          title: "small-lab.sql",
          code: `CREATE DATABASE IF NOT EXISTS mysql_window_functions;
USE mysql_window_functions;

DROP TABLE IF EXISTS trips;
CREATE TABLE trips (
  id            INT PRIMARY KEY,
  rider_id      INT NOT NULL,
  driver_id     INT NOT NULL,
  city          VARCHAR(20) NOT NULL,
  status        VARCHAR(12) NOT NULL,
  requested_at  DATETIME NOT NULL,
  fare_paise    INT NULL,
  KEY idx_driver_time (driver_id, requested_at, id)
) ENGINE=InnoDB;

INSERT INTO trips
  (id, rider_id, driver_id, city, status, requested_at, fare_paise)
VALUES
  (101, 1, 1, 'Kolkata',   'completed', '2026-11-02 08:00:00', 24000),
  (102, 2, 1, 'Kolkata',   'completed', '2026-11-02 08:31:00', 18000),
  (103, 1, 1, 'Kolkata',   'completed', '2026-11-02 09:10:00', 31000),
  (104, 3, 2, 'Bengaluru', 'completed', '2026-11-02 10:00:00', 15000),
  (105, 4, 2, 'Bengaluru', 'cancelled', '2026-11-02 10:30:00',  NULL),
  (106, 4, 2, 'Bengaluru', 'completed', '2026-11-02 10:30:00', 15000);`,
        },
        {
          type: "paragraph",
          text: "Driver 1 has three different fares. Driver 2 has two equal fares, two trips at the same timestamp, " +
            "and one `NULL` fare. This small data set is intentionally awkward: it shows why a tie-breaker, an " +
            "explicit frame, and a deliberate NULL policy are not optional details. The `id` key makes the sample's " +
            "row order stable when used as the last window ordering expression.",
        },
        {
          type: "code",
          language: "sql",
          title: "inspect-the-fixture.sql",
          code: `SELECT id, driver_id, requested_at, status, fare_paise
FROM trips
ORDER BY driver_id, requested_at, id;`,
        },
        {
          type: "output",
          text: `+-----+-----------+---------------------+-----------+------------+
| id  | driver_id | requested_at        | status    | fare_paise |
+-----+-----------+---------------------+-----------+------------+
| 101 |         1 | 2026-11-02 08:00:00 | completed |      24000 |
| 102 |         1 | 2026-11-02 08:31:00 | completed |      18000 |
| 103 |         1 | 2026-11-02 09:10:00 | completed |      31000 |
| 104 |         2 | 2026-11-02 10:00:00 | completed |      15000 |
| 105 |         2 | 2026-11-02 10:30:00 | cancelled |       NULL |
| 106 |         2 | 2026-11-02 10:30:00 | completed |      15000 |
+-----+-----------+---------------------+-----------+------------+`,
        },
        {
          type: "callout",
          tone: "note",
          title: "What the measured numbers mean",
          text: "Later timings are illustrative run ranges from the stated MySQL 8.0.45 lab shape, not universal " +
            "benchmarks. Hardware, buffer-pool warmth, data distribution, indexes, server settings, and concurrent " +
            "load all matter. The reproducible SQL and plan characteristics are more useful than comparing a single " +
            "millisecond number across machines.",
        },
      ],
    },
    {
      title: "The OVER Clause, Step by Step",
      blocks: [
        {
          type: "paragraph",
          text: "A window function's invocation contains the function name and arguments, followed by `OVER` and a " +
            "window specification. The specification can be empty, can name a predeclared window, or can spell out " +
            "`PARTITION BY`, `ORDER BY`, and a frame. The parts are optional, but leaving one out changes the meaning: " +
            "no partition means one partition for the entire query input; no order means the function does not have " +
            "an ordered sequence; and no explicit frame leaves the function's default frame in effect.",
        },
        {
          type: "code",
          language: "sql",
          title: "window-shape.sql",
          code: `function_name(argument [, argument ...])
OVER (
  PARTITION BY expression [, expression ...]
  ORDER BY expression [ASC | DESC] [, expression ...]
  frame_clause
)`,
        },
        {
          type: "table",
          headers: ["Component", "Question answered", "Typical expression"],
          rows: [
            ["Partition", "Which rows belong to the same analytic group?", "`PARTITION BY driver_id`"],
            ["Order", "What is earlier, later, or tied?", "`ORDER BY requested_at, id`"],
            ["Frame", "Which ordered rows contribute to this result for this row?", "`ROWS BETWEEN 6 PRECEDING AND CURRENT ROW`"],
            ["Function", "What is calculated from that context?", "`SUM(fare_paise)` or `LAG(fare_paise)`"],
            ["Outer ordering", "In what order should a client receive rows?", "`ORDER BY driver_id, requested_at, id`"],
          ],
        },
        {
          type: "paragraph",
          text: "Not every function consults every part of the window in the same way. Ranking functions use the " +
            "partition order and peer groups; `LAG` and `LEAD` use row offsets in that order; aggregate functions " +
            "use a frame; `FIRST_VALUE`, `LAST_VALUE`, and `NTH_VALUE` are frame-sensitive. Understanding which " +
            "parts are meaningful for a function prevents the common mistake of adding a frame to `RANK()` and " +
            "expecting to change its peer semantics.",
        },
        {
          type: "qa",
          items: [
            {
              question: "What does an empty `OVER()` mean?",
              answer: "The whole query's window input is one partition, with no logical order. For an aggregate window it can produce the same whole-input aggregate on every row.",
            },
            {
              question: "Does `PARTITION BY` guarantee displayed groups stay adjacent?",
              answer: "No. It defines calculation groups. Use an outer `ORDER BY` to guarantee presentation order.",
            },
          ],
        },
      ],
    },
    {
      title: "ROW_NUMBER, RANK and DENSE_RANK",
      blocks: [
        {
          type: "paragraph",
          text: "`ROW_NUMBER()` assigns a distinct integer to every row in the partition. `RANK()` gives peers the " +
            "same rank and leaves a gap after a peer group. `DENSE_RANK()` also gives peers the same rank but does " +
            "not leave a gap. All three are computed separately for each partition, and all are determined by the " +
            "window's ordering expressions. Use a unique final key with `ROW_NUMBER` when selecting a particular " +
            "row reproducibly.",
        },
        {
          type: "code",
          language: "sql",
          title: "three-ranking-functions.sql",
          code: `SELECT
  id,
  driver_id,
  fare_paise,
  ROW_NUMBER() OVER (
    PARTITION BY driver_id
    ORDER BY fare_paise DESC, id
  ) AS row_num,
  RANK() OVER (
    PARTITION BY driver_id
    ORDER BY fare_paise DESC
  ) AS fare_rank,
  DENSE_RANK() OVER (
    PARTITION BY driver_id
    ORDER BY fare_paise DESC
  ) AS dense_fare_rank
FROM trips
WHERE fare_paise IS NOT NULL
ORDER BY driver_id, fare_paise DESC, id;`,
        },
        {
          type: "output",
          text: `+-----+-----------+------------+---------+-----------+-----------------+
| id  | driver_id | fare_paise | row_num | fare_rank | dense_fare_rank |
+-----+-----------+------------+---------+-----------+-----------------+
| 103 |         1 |      31000 |       1 |         1 |               1 |
| 101 |         1 |      24000 |       2 |         2 |               2 |
| 102 |         1 |      18000 |       3 |         3 |               3 |
| 104 |         2 |      15000 |       1 |         1 |               1 |
| 106 |         2 |      15000 |       2 |         1 |               1 |
+-----+-----------+------------+---------+-----------+-----------------+`,
        },
        {
          type: "paragraph",
          text: "The query deliberately uses different ordering expressions for `ROW_NUMBER` and the tie-aware " +
            "functions. The unique `id` breaks the row-number tie, while `RANK` and `DENSE_RANK` order only by " +
            "fare, so trips 104 and 106 remain peers. If `id` were added to the `RANK` order too, those rows " +
            "would no longer be peers and would receive different ranks. A tie-breaker is not harmless when the " +
            "business definition says equal values must share a rank.",
        },
        {
          type: "table",
          headers: ["Sorted values", "`ROW_NUMBER`", "`RANK`", "`DENSE_RANK`"],
          rows: [
            ["90, 80, 80, 70", "1, 2, 3, 4", "1, 2, 2, 4", "1, 2, 2, 3"],
            ["12, 12, 12, 9", "1, 2, 3, 4", "1, 1, 1, 4", "1, 1, 1, 2"],
            ["42", "1", "1", "1"],
          ],
        },
        {
          type: "callout",
          tone: "warning",
          title: "Ranking ties are a business rule",
          text: "Use `ROW_NUMBER` when exactly one row must win, after choosing a deterministic tie-breaker. Use " +
            "`RANK` when positions count skipped places, and `DENSE_RANK` when the next distinct value gets the " +
            "next consecutive position. Do not repair a tie by adding columns unless that changes the intended peer definition.",
        },
      ],
    },
    {
      title: "Deterministic Ordering and Tie Semantics",
      blocks: [
        {
          type: "paragraph",
          text: "A SQL ordering is deterministic only to the extent that its expressions distinguish rows. If two " +
            "rows have identical values for every window `ORDER BY` expression, MySQL can process them in either " +
            "order. That does not make `RANK` incorrect: equal order values define peers by design. It does mean " +
            "`ROW_NUMBER`, `LAG`, `LEAD`, and row-based cumulative totals can differ between executions for tied rows.",
        },
        {
          type: "code",
          language: "sql",
          title: "make-an-order-total.sql",
          code: `-- Not total: requests can share a timestamp.
ROW_NUMBER() OVER (
  PARTITION BY driver_id
  ORDER BY requested_at
)

-- Total when id is unique and non-NULL.
ROW_NUMBER() OVER (
  PARTITION BY driver_id
  ORDER BY requested_at, id
)`,
        },
        {
          type: "paragraph",
          text: "The final key must be unique within the partition for a true total order. A non-unique secondary " +
            "column merely reduces the number of ties. If a business ranking intentionally treats equal fares as " +
            "peers, define the rank on fare alone; calculate an independent `ROW_NUMBER` with a stable key if the " +
            "application also needs a one-row winner.",
        },
        {
          type: "table",
          headers: ["Function or result", "Effect of unresolved ties", "Recommended action"],
          rows: [
            ["`ROW_NUMBER()`", "Rows can exchange sequence numbers", "Add a unique key after business sort keys"],
            ["`RANK()` / `DENSE_RANK()`", "Rows tied on all order expressions are peers", "Do not add a key if equality is intended"],
            ["`LAG()` / `LEAD()`", "Which tied row is previous can vary", "Order by time and a stable unique key"],
            ["Running `SUM` with `ROWS`", "Cumulative partial sums can be assigned to different tied rows", "Add a deterministic order, or use peer-aware `RANGE` intentionally"],
            ["Outer result order", "Display order of tied rows can vary", "Add a unique key to outer `ORDER BY` too"],
          ],
        },
        {
          type: "callout",
          tone: "tip",
          title: "Two orderings may be appropriate",
          text: "It is valid to rank by `fare_paise DESC` so ties share a rank, then present equal-fare rows by `id`. Put the former in `OVER(...)` and the latter in the outer `ORDER BY`.",
        },
      ],
    },
    {
      title: "Greatest-N-per-Group",
      blocks: [
        {
          type: "paragraph",
          text: "A frequent analytical question is \"show each driver's three newest trips\" or \"show every top-scoring " +
            "item for each category.\" A window ranks all eligible rows within each group; an outer query filters " +
            "the rank. This preserves the winning row's other columns and avoids joining a maximum back to the " +
            "detail table, which can return multiple winners or require another tie rule.",
        },
        {
          type: "code",
          language: "sql",
          title: "latest-trip-per-driver.sql",
          code: `WITH ranked AS (
  SELECT
    t.id,
    t.driver_id,
    t.status,
    t.requested_at,
    ROW_NUMBER() OVER (
      PARTITION BY t.driver_id
      ORDER BY t.requested_at DESC, t.id DESC
    ) AS rn
  FROM trips AS t
)
SELECT id, driver_id, status, requested_at
FROM ranked
WHERE rn = 1
ORDER BY driver_id;`,
        },
        {
          type: "paragraph",
          text: "The `id DESC` tie-breaker selects a repeatable winner if two trips share the latest timestamp. If the " +
            "requirement instead says \"return all trips tied for the latest time,\" use `RANK()` ordered by timestamp " +
            "without `id`, then keep rank 1. Choosing between these two queries is a product rule, not a technical " +
            "optimization.",
        },
        {
          type: "code",
          language: "sql",
          title: "three-rows-or-three-fare-levels.sql",
          code: `WITH ranked AS (
  SELECT t.*,
         ROW_NUMBER() OVER (
           PARTITION BY driver_id
           ORDER BY fare_paise DESC, id
         ) AS row_position,
         DENSE_RANK() OVER (
           PARTITION BY driver_id
           ORDER BY fare_paise DESC
         ) AS fare_level
  FROM trips AS t
  WHERE status = 'completed'
)
SELECT *
FROM ranked
WHERE row_position <= 3;  -- at most three rows per driver

-- Replace the outer predicate with fare_level <= 3
-- to return all rows in the top three distinct fare levels.`,
        },
        {
          type: "callout",
          tone: "warning",
          title: "Filter eligibility before ranking",
          text: "If cancelled trips should not compete for \"latest completed trip,\" put the status filter in the inner query before the window. Filtering status outside the ranked query can rank a cancelled trip first and then remove it, leaving no result for that driver.",
        },
        {
          type: "qa",
          items: [
            {
              question: "How do you get exactly one latest trip per driver?",
              answer: "Use `ROW_NUMBER()` partitioned by driver, order by timestamp descending plus a unique tie-breaker, then filter `rn = 1` in an outer query.",
            },
            {
              question: "How do you return every row tied for the latest timestamp?",
              answer: "Use `RANK()` ordered by timestamp alone and keep rank 1; do not include a unique id in the rank ordering if timestamp ties must remain peers.",
            },
          ],
        },
      ],
    },
    {
      title: "NTILE and Even Bucketing",
      blocks: [
        {
          type: "paragraph",
          text: "`NTILE(n)` divides the ordered rows of each partition into `n` numbered buckets, distributing " +
            "remainder rows among the earlier buckets. It is useful for operational quartiles and rough cohorts, " +
            "but it does not calculate an exact percentile boundary. Equal-valued peers can be split across buckets " +
            "because the goal is even row counts; add a stable tie-breaker to define which peer goes where.",
        },
        {
          type: "code",
          language: "sql",
          title: "fare-quartiles.sql",
          code: `SELECT
  id,
  city,
  fare_paise,
  NTILE(4) OVER (
    PARTITION BY city
    ORDER BY fare_paise, id
  ) AS fare_quartile
FROM trips
WHERE status = 'completed'
  AND fare_paise IS NOT NULL
ORDER BY city, fare_paise, id;`,
        },
        {
          type: "table",
          headers: ["Rows in partition", "Buckets requested", "Bucket sizes"],
          rows: [
            ["10", "4", "3, 3, 2, 2"],
            ["8", "4", "2, 2, 2, 2"],
            ["3", "4", "1, 1, 1, 0 (bucket 4 has no row)"],
            ["0", "4", "No output rows; there is no partition to bucket"],
          ],
        },
        {
          type: "paragraph",
          text: "Bucket numbers start at 1. If there are fewer rows than buckets, some bucket numbers do not occur. " +
            "A bucket is based on row count rather than the numeric width of fare values: a very large fare gap " +
            "does not force a new tile boundary. Do not describe `NTILE(100)` as a precise continuous percentile " +
            "without explaining this discrete, row-count-based allocation.",
        },
        {
          type: "callout",
          tone: "note",
          title: "Choose an explicit NULL policy",
          text: "In MySQL, NULL sort placement depends on ascending versus descending order. If NULL fares should not participate in buckets, exclude them in the input filter. If they should participate, specify the intended ordering with an expression and test the resulting groups.",
        },
      ],
    },
    {
      title: "Percentile and Distribution Functions",
      blocks: [
        {
          type: "paragraph",
          text: "`PERCENT_RANK()` and `CUME_DIST()` return relative positions in the ordered partition. `PERCENT_RANK` " +
            "is `(rank - 1) / (partition rows - 1)`; a one-row partition returns zero. `CUME_DIST` is the number of " +
            "rows preceding or tied with the current row divided by the partition row count. Both are peer-aware: " +
            "rows tied on the ordering expressions receive the same result.",
        },
        {
          type: "code",
          language: "sql",
          title: "relative-position.sql",
          code: `SELECT
  id,
  driver_id,
  fare_paise,
  RANK() OVER w AS fare_rank,
  PERCENT_RANK() OVER w AS percent_rank,
  CUME_DIST() OVER w AS cumulative_distribution
FROM trips
WHERE fare_paise IS NOT NULL
WINDOW w AS (
  PARTITION BY driver_id
  ORDER BY fare_paise
)
ORDER BY driver_id, fare_paise, id;`,
        },
        {
          type: "table",
          headers: ["Function", "Interpretation", "Boundary behavior"],
          rows: [
            ["`PERCENT_RANK()`", "Relative rank position from 0 to 1", "One-row partition is 0; first rank is 0"],
            ["`CUME_DIST()`", "Fraction of partition rows at or below this peer group in ascending order", "Last peer group is 1; peers share the group's cumulative fraction"],
            ["`NTILE(n)`", "Approximately equal-count bucket number", "Discrete buckets can divide equal-valued peers"],
            ["`RANK()`", "Competition position", "Peers share rank; later rank includes peer-group size gap"],
          ],
        },
        {
          type: "paragraph",
          text: "Do not confuse `CUME_DIST()` with a cumulative sum: it is a proportion of row positions. Nor is " +
            "`PERCENT_RANK()` a fare threshold. If a business asks \"what is the 90th percentile fare?\", first " +
            "clarify whether it wants a percentile position, a discrete bucket, or a scalar percentile value. " +
            "MySQL's window distribution functions annotate rows; they do not return a single percentile scalar " +
            "in the way some database-specific ordered-set aggregate syntax does.",
        },
        {
          type: "qa",
          items: [
            {
              question: "What does `PERCENT_RANK()` return for a one-row partition?",
              answer: "Zero, because the defined denominator is zero only conceptually and the function specifies the single-row boundary result as 0.",
            },
            {
              question: "Can two rows tied on all ordering expressions receive different `CUME_DIST()` values?",
              answer: "No. They are peers and share the cumulative distribution for that peer group.",
            },
          ],
        },
      ],
    },
    {
      title: "LAG and LEAD",
      blocks: [
        {
          type: "paragraph",
          text: "`LAG(value, offset, default)` reads a value from a preceding row in the partition's ordered sequence. " +
            "`LEAD` reads a following row. The offset defaults to one and must be a nonnegative integer; the optional " +
            "default is used when the requested row is outside the partition. The default does not replace a NULL " +
            "that is already stored in the target row.",
        },
        {
          type: "code",
          language: "sql",
          title: "compare-each-trip-to-the-previous.sql",
          code: `SELECT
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
  LEAD(requested_at, 1, requested_at) OVER (
    PARTITION BY driver_id
    ORDER BY requested_at, id
  ) AS next_trip_or_this_trip
FROM trips
ORDER BY driver_id, requested_at, id;`,
        },
        {
          type: "paragraph",
          text: "For the first row of each driver, `LAG` has no preceding row and returns NULL. For the last row, " +
            "`LEAD` has no following row and returns NULL unless a default is supplied. The supplied default above " +
            "makes the final row's next-time expression equal its own timestamp, which can simplify a duration " +
            "calculation but must not be mistaken for an actual next trip. Prefer a separate flag or preserve NULL " +
            "if downstream code needs to distinguish absence from a real value.",
        },
        {
          type: "table",
          headers: ["Expression", "What happens at the boundary", "What happens when target value is NULL"],
          rows: [
            ["`LAG(fare_paise)`", "Returns NULL if no previous row exists", "Returns NULL because the stored value is NULL"],
            ["`LAG(fare_paise, 1, 0)`", "Returns 0 if no previous row exists", "Still returns NULL if the previous row's fare is NULL"],
            ["`COALESCE(LAG(fare_paise), 0)`", "Returns 0 for no previous row", "Also returns 0 for a stored NULL; these cases are combined"],
            ["`LEAD(requested_at, 2, fallback)`", "Looks two rows ahead; fallback if absent", "Does not substitute fallback for a NULL in the target row"],
          ],
        },
        {
          type: "callout",
          tone: "warning",
          title: "Do not cross business entities",
          text: "A missing `PARTITION BY driver_id` makes one driver's final trip adjacent to another driver's first trip. The SQL can be valid and return plausible-looking but meaningless fare changes.",
        },
        {
          type: "qa",
          items: [
            {
              question: "Does `LAG(x, 1, 0)` turn a NULL value in the previous row into zero?",
              answer: "No. The third argument is used only when the offset row does not exist. Use `COALESCE` if NULL stored values should also map to zero.",
            },
          ],
        },
      ],
    },
    {
      title: "FIRST_VALUE, LAST_VALUE and NTH_VALUE",
      blocks: [
        {
          type: "paragraph",
          text: "`FIRST_VALUE(expr)` and `LAST_VALUE(expr)` read from the first or last row of the current frame. " +
            "`NTH_VALUE(expr, n)` reads the one-based nth row of that frame. These functions are especially " +
            "sensitive to frame boundaries. With an ordered default frame that ends at the current peer group, " +
            "`LAST_VALUE` often means \"the last value seen so far,\" not \"the last value in the whole partition.\"",
        },
        {
          type: "code",
          language: "sql",
          title: "whole-partition-endpoint.sql",
          code: `SELECT
  id,
  driver_id,
  requested_at,
  fare_paise,
  FIRST_VALUE(fare_paise) OVER full_driver AS first_fare,
  LAST_VALUE(fare_paise) OVER full_driver AS last_fare,
  NTH_VALUE(fare_paise, 2) OVER full_driver AS second_fare
FROM trips
WINDOW full_driver AS (
  PARTITION BY driver_id
  ORDER BY requested_at, id
  ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
)
ORDER BY driver_id, requested_at, id;`,
        },
        {
          type: "paragraph",
          text: "The full-partition frame is explicit because the query wants an endpoint for the entire driver, " +
            "even on the earliest trip. `NTH_VALUE` returns NULL for frames containing fewer than `n` rows. " +
            "`FIRST_VALUE` and `LAST_VALUE` return the expression's value, which may itself be NULL; a NULL result " +
            "does not always indicate that the frame was empty.",
        },
        {
          type: "code",
          language: "sql",
          title: "last-value-running-frame.sql",
          code: `-- Often repeats the current row's fare (or last peer's fare).
LAST_VALUE(fare_paise) OVER (
  PARTITION BY driver_id
  ORDER BY requested_at, id
)

-- Explicitly asks for the final fare of the whole driver partition.
LAST_VALUE(fare_paise) OVER (
  PARTITION BY driver_id
  ORDER BY requested_at, id
  ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
)`,
        },
        {
          type: "callout",
          tone: "tip",
          title: "Name the intended endpoint",
          text: "For \"first row in this frame\" and \"last row in the whole partition,\" those are different specifications. State the frame in SQL rather than relying on a reader to remember a default.",
        },
      ],
    },
    {
      title: "Windowed Aggregates",
      blocks: [
        {
          type: "paragraph",
          text: "Ordinary aggregate functions can be used as window functions by adding `OVER`. The same `SUM`, " +
            "`AVG`, `COUNT`, `MIN`, and `MAX` logic runs over the current frame, but the result is attached to each " +
            "input row. With no `ORDER BY` and no frame, the whole partition is normally considered. Adding an " +
            "ordered frame turns the aggregate into a running or moving calculation.",
        },
        {
          type: "code",
          language: "sql",
          title: "group-total-next-to-detail.sql",
          code: `SELECT
  id,
  driver_id,
  fare_paise,
  SUM(fare_paise) OVER (
    PARTITION BY driver_id
  ) AS driver_total_paise,
  AVG(fare_paise) OVER (
    PARTITION BY driver_id
  ) AS driver_average_paise,
  COUNT(*) OVER (
    PARTITION BY driver_id
  ) AS trip_rows,
  COUNT(fare_paise) OVER (
    PARTITION BY driver_id
  ) AS trips_with_fare
FROM trips
ORDER BY driver_id, id;`,
        },
        {
          type: "paragraph",
          text: "`COUNT(*)` counts rows in the frame, including a row whose fare is NULL. `COUNT(fare_paise)` " +
            "counts only non-NULL fares. `SUM` and `AVG` ignore NULL input values; if every value in a frame is " +
            "NULL, they return NULL rather than zero. When zero is the desired display value, use `COALESCE` " +
            "deliberately and keep the distinction between no usable amount and an actual zero amount in mind.",
        },
        {
          type: "table",
          headers: ["Expression", "NULL handling", "Result on an all-NULL frame"],
          rows: [
            ["`COUNT(*) OVER (...)`", "Counts every row", "Positive row count"],
            ["`COUNT(fare_paise) OVER (...)`", "Counts non-NULL fare values", "0"],
            ["`SUM(fare_paise) OVER (...)`", "Ignores NULL values", "NULL"],
            ["`AVG(fare_paise) OVER (...)`", "Ignores NULL values", "NULL"],
            ["`MIN` / `MAX`", "Ignore NULL values", "NULL"],
          ],
        },
        {
          type: "callout",
          tone: "note",
          title: "A window aggregate doesn't deduplicate",
          text: "If joins duplicate a trip before the window is evaluated, the window sees every duplicated row. Fix the join cardinality or pre-aggregate to the correct grain before calculating totals.",
        },
      ],
    },
    {
      title: "Running Totals and Moving Averages",
      blocks: [
        {
          type: "paragraph",
          text: "A running total is a frame that begins at the first row of the partition and ends at the current row. " +
            "A moving average usually has a bounded frame: for a seven-observation window, include the current row " +
            "and six preceding rows. This is a row-count window, not seven calendar days. The order must be stable " +
            "if each physical row is to receive a repeatable intermediate value.",
        },
        {
          type: "code",
          language: "sql",
          title: "running-and-moving.sql",
          code: `SELECT
  id,
  driver_id,
  requested_at,
  fare_paise,
  SUM(fare_paise) OVER (
    PARTITION BY driver_id
    ORDER BY requested_at, id
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
  ) AS running_fare_paise,
  AVG(fare_paise) OVER (
    PARTITION BY driver_id
    ORDER BY requested_at, id
    ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
  ) AS trailing_seven_trip_average
FROM trips
WHERE status = 'completed'
ORDER BY driver_id, requested_at, id;`,
        },
        {
          type: "paragraph",
          text: "At the beginning of a partition, a bounded preceding frame contains fewer than seven rows. `AVG` " +
            "calculates over the rows actually present; it does not pad missing history with zero. It also ignores " +
            "NULL fares, so the number of rows in the frame can be greater than the number of values in the " +
            "average. If the business metric requires exactly seven complete observations, return a frame count " +
            "alongside the average and apply a qualification rule.",
        },
        {
          type: "code",
          language: "sql",
          title: "average-with-support-count.sql",
          code: `SELECT
  id,
  driver_id,
  AVG(fare_paise) OVER w AS moving_average_paise,
  COUNT(fare_paise) OVER w AS usable_fares_in_frame,
  COUNT(*) OVER w AS rows_in_frame
FROM trips
WINDOW w AS (
  PARTITION BY driver_id
  ORDER BY requested_at, id
  ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
)
ORDER BY driver_id, requested_at, id;`,
        },
        {
          type: "table",
          headers: ["Frame clause", "Meaning"],
          rows: [
            ["`ROWS UNBOUNDED PRECEDING`", "From partition start through current row"],
            ["`ROWS BETWEEN 6 PRECEDING AND CURRENT ROW`", "Current row plus up to six earlier physical rows"],
            ["`ROWS BETWEEN 2 PRECEDING AND 2 FOLLOWING`", "Up to five physical rows centered on current row"],
            ["`ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING`", "Current physical row through partition end"],
          ],
        },
        {
          type: "callout",
          tone: "warning",
          title: "Seven rows is not seven days",
          text: "For a seven-day trailing metric, first define a calendar-time `RANGE` frame or aggregate to one row per day and use a day sequence. `ROWS BETWEEN 6 PRECEDING` means six preceding rows, regardless of gaps in dates.",
        },
      ],
    },
    {
      title: "Frame Syntax and Boundaries",
      blocks: [
        {
          type: "paragraph",
          text: "A frame clause begins with `ROWS` or `RANGE`, optionally followed by `BETWEEN start AND end`. " +
            "The bounds can be `UNBOUNDED PRECEDING`, `CURRENT ROW`, a finite number of preceding or following " +
            "rows, and `UNBOUNDED FOLLOWING`. `BETWEEN` makes both ends visible and is the clearest form for " +
            "nontrivial frames. A frame's start cannot logically occur after its end; invalid combinations are " +
            "rejected rather than silently reversed.",
        },
        {
          type: "table",
          headers: ["Boundary", "Interpretation"],
          rows: [
            ["`UNBOUNDED PRECEDING`", "The first row of the partition"],
            ["`n PRECEDING`", "A row or ordering-value distance before the current row"],
            ["`CURRENT ROW` with `ROWS`", "The current physical row"],
            ["`CURRENT ROW` with `RANGE`", "The current row and its peers for the order value"],
            ["`n FOLLOWING`", "A row or ordering-value distance after the current row"],
            ["`UNBOUNDED FOLLOWING`", "The final row of the partition"],
          ],
        },
        {
          type: "code",
          language: "sql",
          title: "common-frame-spellings.sql",
          code: `-- Shorthand for the start-to-current-row frame.
ROWS UNBOUNDED PRECEDING

-- The same intent, written fully.
ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW

-- A centered five-observation frame, truncated at partition edges.
ROWS BETWEEN 2 PRECEDING AND 2 FOLLOWING

-- The complete partition, regardless of current row.
ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`,
        },
        {
          type: "paragraph",
          text: "For an ordered aggregate window, MySQL's default frame is effectively `RANGE BETWEEN UNBOUNDED " +
            "PRECEDING AND CURRENT ROW`. The `CURRENT ROW` endpoint is peer-aware in `RANGE` mode. If no window " +
            "order is present, aggregate functions operate over the partition in full. Because defaults are easy " +
            "to forget and can change when an ordering expression is added, explicit frames are a good habit for " +
            "production calculations.",
        },
        {
          type: "callout",
          tone: "note",
          title: "Frames apply only to frame-sensitive functions",
          text: "`ROWS` and `RANGE` frames are meaningful for aggregate and value functions. Ranking and offset functions have their own semantics; adding a frame does not turn `ROW_NUMBER`, `RANK`, `LAG`, or `LEAD` into a frame-limited calculation.",
        },
      ],
    },
    {
      title: "ROWS Versus RANGE",
      blocks: [
        {
          type: "paragraph",
          text: "`ROWS` counts positions in the ordered sequence. `RANGE` compares ordering values and treats equal " +
            "values as peers. With a `ROWS` cumulative frame, a row is added one physical row at a time; with " +
            "default peer-inclusive `RANGE`, all rows with the same ordering value can receive the same cumulative " +
            "sum. The choice changes output, not merely performance.",
        },
        {
          type: "code",
          language: "sql",
          title: "compare-rows-and-range.sql",
          code: `SELECT
  id,
  requested_at,
  fare_paise,
  SUM(fare_paise) OVER (
    ORDER BY requested_at, id
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
  ) AS physical_running_sum,
  SUM(fare_paise) OVER (
    ORDER BY requested_at
    RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
  ) AS peer_running_sum
FROM trips
WHERE driver_id = 2
ORDER BY requested_at, id;`,
        },
        {
          type: "output",
          text: `+-----+---------------------+------------+----------------------+------------------+
| id  | requested_at        | fare_paise | physical_running_sum | peer_running_sum |
+-----+---------------------+------------+----------------------+------------------+
| 104 | 2026-11-02 10:00:00 |      15000 |                15000 |            15000 |
| 105 | 2026-11-02 10:30:00 |       NULL |                15000 |            30000 |
| 106 | 2026-11-02 10:30:00 |      15000 |                30000 |            30000 |
+-----+---------------------+------------+----------------------+------------------+`,
        },
        {
          type: "paragraph",
          text: "In the peer frame above, the two 10:30 rows are peers because the `RANGE` order contains only " +
            "`requested_at`; both see the sum of values at or before that timestamp. The `ROWS` expression includes " +
            "`id` in its order, so it has a deterministic physical sequence. In the shown output, the NULL fare " +
            "does not add to `SUM`, but its row still participates in frame membership.",
        },
        {
          type: "table",
          headers: ["Need", "Frame to consider", "Reason"],
          rows: [
            ["Previous six events", "`ROWS BETWEEN 6 PRECEDING AND CURRENT ROW`", "A fixed count of observations"],
            ["Cumulative total with stable per-row values", "`ROWS UNBOUNDED PRECEDING` plus a total ordering", "Each row advances the frame by one"],
            ["Cumulative total by timestamp, same result for a timestamp's peers", "`RANGE UNBOUNDED PRECEDING`", "Peer rows enter together"],
            ["Calendar duration", "`RANGE` with a supported interval/value bound, or a daily calendar relation", "Elapsed time is not a count of rows"],
          ],
        },
        {
          type: "callout",
          tone: "warning",
          title: "One extra key changes peer groups",
          text: "Adding `id` to a `RANGE` ordering makes otherwise equal timestamps non-peers. This can be exactly right for deterministic row-by-row work, but it no longer means \"all rows at the same timestamp together.\"",
        },
      ],
    },
    {
      title: "RANGE with Numeric and Temporal Distances",
      blocks: [
        {
          type: "paragraph",
          text: "An unbounded `RANGE` frame and a peer-based `RANGE ... CURRENT ROW` work naturally with ordered values. " +
            "A finite offset such as \"within 30 minutes\" is more constrained: MySQL's `RANGE` offset frame " +
            "requires a compatible ordering value and bound expression, and the order specification for this " +
            "form is restricted. Do not assume a compound `ORDER BY timestamp, id` can be used with a temporal " +
            "interval offset just as it can with `ROWS`.",
        },
        {
          type: "code",
          language: "sql",
          title: "temporal-range-example.sql",
          code: `SELECT
  id,
  requested_at,
  COUNT(*) OVER (
    PARTITION BY driver_id
    ORDER BY requested_at
    RANGE BETWEEN INTERVAL 30 MINUTE PRECEDING AND CURRENT ROW
  ) AS trips_in_trailing_30_minutes
FROM trips
ORDER BY driver_id, requested_at, id;`,
        },
        {
          type: "paragraph",
          text: "This query counts rows whose ordering timestamps fall in the current timestamp's 30-minute " +
            "range, including same-time peers. Since this `RANGE` frame is value-based, it does not promise a " +
            "distinct running count for rows at the same time. To produce repeatable within-timestamp sequencing, " +
            "use `ROWS` with a tie-breaker, or aggregate to timestamp grain first if the metric is truly about " +
            "time buckets rather than individual events.",
        },
        {
          type: "table",
          headers: ["Requirement", "A safe design question"],
          rows: [
            ["Trailing 30 minutes", "Should all events at the same time receive the same result?"],
            ["Last 7 recorded trips", "Is the window a row count, including irregular date gaps?"],
            ["Last 7 calendar days", "Do zero-event days need to appear, requiring a calendar table or generated date series?"],
            ["Ties resolved by event id", "Does adding the id redefine peer groups, or is a ROWS frame intended?"],
          ],
        },
        {
          type: "callout",
          tone: "note",
          title: "Test exact frame syntax on the target server",
          text: "Range-offset grammar and accepted expression types vary by engine and release. Run the exact statement against the target MySQL version and inspect edge values, rather than porting a PostgreSQL or SQL Server frame clause by assumption.",
        },
      ],
    },
    {
      title: "NULL Values, Empty Frames and Numeric Types",
      blocks: [
        {
          type: "paragraph",
          text: "NULL is not zero, and it is not an absent row. Window functions distinguish these cases. `COUNT(*)` " +
            "sees a row even if its fare is NULL; `COUNT(fare_paise)` does not. `SUM` ignores NULL inputs. `LAG` " +
            "returns NULL both when the offset row is missing and when the existing offset row stores NULL, unless " +
            "you carry extra information to distinguish them.",
        },
        {
          type: "code",
          language: "sql",
          title: "distinguish-missing-from-null.sql",
          code: `SELECT
  id,
  driver_id,
  LAG(id) OVER w AS previous_trip_id,
  LAG(fare_paise) OVER w AS previous_fare,
  CASE
    WHEN LAG(id) OVER w IS NULL THEN 'no previous row'
    WHEN LAG(fare_paise) OVER w IS NULL THEN 'previous row has NULL fare'
    ELSE 'previous fare available'
  END AS previous_fare_state
FROM trips
WINDOW w AS (
  PARTITION BY driver_id
  ORDER BY requested_at, id
)
ORDER BY driver_id, requested_at, id;`,
        },
        {
          type: "paragraph",
          text: "For financial reporting, keep amounts in an exact numeric type such as integer minor currency units " +
            "or a suitable `DECIMAL`. Avoid casting an exact running sum to `FLOAT` merely for display. A sum can " +
            "overflow its chosen integer type if the range is too narrow; select types based on maximum possible " +
            "lifetime totals, not the current sample. Format currency in the presentation layer or cast deliberately " +
            "to a defined decimal precision.",
        },
        {
          type: "table",
          headers: ["Edge case", "Observed meaning", "How to make intent clear"],
          rows: [
            ["No previous row", "`LAG` returns NULL or its supplied default", "Use a prior-row id or explicit flag if absence matters"],
            ["Previous row exists with NULL amount", "The previous amount is NULL", "Do not confuse this with no row; inspect a non-NULL key"],
            ["All frame values are NULL", "`SUM` / `AVG` return NULL", "Use `COALESCE` only if zero has the correct business meaning"],
            ["Short frame at partition start", "Aggregate uses available rows", "Return `COUNT` beside the metric if completeness matters"],
            ["Large cumulative amount", "The result type must represent the full sum", "Use a sufficiently wide integer or exact `DECIMAL`"],
          ],
        },
      ],
    },
    {
      title: "Conditional Aggregation over a Window",
      blocks: [
        {
          type: "paragraph",
          text: "MySQL does not provide a general `FILTER (WHERE ...)` clause on window aggregates in the same form " +
            "as some other SQL dialects. A portable way to make a conditional total is to aggregate a `CASE` " +
            "expression. Choose the `ELSE` value carefully: `ELSE 0` includes nonmatching rows as zero, while " +
            "`ELSE NULL` lets `SUM` ignore them. For the sum they often agree, but for `AVG` and counts they do not.",
        },
        {
          type: "code",
          language: "sql",
          title: "completed-and-cancelled-running-totals.sql",
          code: `SELECT
  id,
  driver_id,
  requested_at,
  status,
  fare_paise,
  SUM(CASE WHEN status = 'completed' THEN fare_paise ELSE 0 END)
    OVER (
      PARTITION BY driver_id
      ORDER BY requested_at, id
      ROWS UNBOUNDED PRECEDING
    ) AS completed_running_paise,
  COUNT(CASE WHEN status = 'cancelled' THEN 1 END)
    OVER (
      PARTITION BY driver_id
      ORDER BY requested_at, id
      ROWS UNBOUNDED PRECEDING
    ) AS cancelled_so_far
FROM trips
ORDER BY driver_id, requested_at, id;`,
        },
        {
          type: "paragraph",
          text: "The conditional count uses `COUNT(CASE WHEN ... THEN 1 END)`. Rows that do not match produce NULL " +
            "and are not counted. Using `COUNT(CASE WHEN ... THEN 1 ELSE 0 END)` would count every row because " +
            "zero is still non-NULL. `SUM(CASE ... ELSE 0 END)` yields zero for a frame with no completed fare " +
            "but can also turn a frame that otherwise has no values into a numeric zero, so align that behavior " +
            "with the metric's nullability contract.",
        },
        {
          type: "table",
          headers: ["Expression", "What it counts or sums", "Subtlety"],
          rows: [
            ["`COUNT(CASE WHEN p THEN 1 END)`", "Rows satisfying predicate `p`", "Nonmatching rows become NULL and are ignored"],
            ["`COUNT(CASE WHEN p THEN 1 ELSE 0 END)`", "All rows in the frame", "Both 1 and 0 are non-NULL"],
            ["`SUM(CASE WHEN p THEN amount END)`", "Matching amounts", "Nonmatching rows become NULL"],
            ["`SUM(CASE WHEN p THEN amount ELSE 0 END)`", "Matching amounts, with zero contributions otherwise", "Can return zero when no predicate matches"],
          ],
        },
        {
          type: "callout",
          tone: "warning",
          title: "COUNT counts zero",
          text: "The most common conditional-count bug is an `ELSE 0` branch inside `COUNT`. Since `COUNT(expression)` counts every non-NULL expression value, that version counts both matching and nonmatching rows.",
        },
      ],
    },
    {
      title: "Named Windows",
      blocks: [
        {
          type: "paragraph",
          text: "A named window gives a window specification a short name in the query's `WINDOW` clause. It reduces " +
            "repetition and makes it easier to verify that several expressions share the same partition, ordering, " +
            "and frame. A name is a definition, not a stored result set and not a promise that MySQL sorts only " +
            "once. The physical plan still depends on which window definitions can share work.",
        },
        {
          type: "code",
          language: "sql",
          title: "shared-window-definition.sql",
          code: `SELECT
  id,
  driver_id,
  requested_at,
  fare_paise,
  ROW_NUMBER() OVER trip_sequence AS row_num,
  SUM(fare_paise) OVER running AS running_fare_paise,
  AVG(fare_paise) OVER trailing AS trailing_average_paise
FROM trips
WINDOW
  trip_sequence AS (
    PARTITION BY driver_id
    ORDER BY requested_at, id
  ),
  running AS (
    PARTITION BY driver_id
    ORDER BY requested_at, id
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
  ),
  trailing AS (
    PARTITION BY driver_id
    ORDER BY requested_at, id
    ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
  )
ORDER BY driver_id, requested_at, id;`,
        },
        {
          type: "paragraph",
          text: "Here `trip_sequence`, `running`, and `trailing` repeat a common partition and ordering but have " +
            "different frames. Keeping separate names makes the difference visible. MySQL supports named windows " +
            "and window inheritance subject to syntax restrictions; it is often clearer to write complete named " +
            "definitions than to rely on subtle inheritance rules. Check the exact release's grammar if extending " +
            "a named window, especially when adding a frame.",
        },
        {
          type: "table",
          headers: ["Good reason to name a window", "What naming does not do"],
          rows: [
            ["Keep identical partition/order clauses consistent", "It does not materialize the ordered rows"],
            ["Make frames visible and reviewable", "It does not guarantee one sort for every expression"],
            ["Reduce copy-and-paste mistakes", "It does not let a window result be used in WHERE"],
            ["Give a complex report readable structure", "It does not change peer or NULL semantics"],
          ],
        },
        {
          type: "callout",
          tone: "tip",
          title: "Reuse definitions, then verify the plan",
          text: "Named windows improve maintainability. For performance claims, inspect `EXPLAIN ANALYZE` and the actual sort/window iterators instead of assuming that shared text means shared execution.",
        },
      ],
    },
    {
      title: "Filtering Window Results",
      blocks: [
        {
          type: "paragraph",
          text: "Window functions are evaluated after `WHERE`, so a window expression cannot normally appear in the " +
            "same query block's `WHERE` predicate. A derived table or CTE creates a query boundary: calculate the " +
            "window result inside, then filter it from the outside. This is the standard shape for top-N-per-group, " +
            "deduplication, and selecting rows whose running total crosses a threshold.",
        },
        {
          type: "code",
          language: "sql",
          title: "filter-in-an-outer-query.sql",
          code: `-- Invalid in MySQL: WHERE runs before this window expression.
SELECT id, ROW_NUMBER() OVER (ORDER BY requested_at) AS rn
FROM trips
WHERE rn <= 3;

-- Valid: the outer query sees the computed rn column.
WITH ranked AS (
  SELECT
    id,
    driver_id,
    requested_at,
    ROW_NUMBER() OVER (
      PARTITION BY driver_id
      ORDER BY requested_at DESC, id DESC
    ) AS rn
  FROM trips
)
SELECT id, driver_id, requested_at
FROM ranked
WHERE rn <= 3
ORDER BY driver_id, rn;`,
        },
        {
          type: "paragraph",
          text: "The inner WHERE still matters. Suppose the task is \"latest completed trip per driver.\" Filtering " +
            "completed status in the inner query ranks only completed trips. If instead you rank all trips and " +
            "filter both `rn = 1` and `status = 'completed'` outside, a more recent cancellation can receive rank 1 " +
            "and then be removed, hiding an older completed trip. The two forms answer different questions.",
        },
        {
          type: "table",
          headers: ["Filter location", "Effect on window input", "Typical use"],
          rows: [
            ["Inner `WHERE`", "Rows are removed before ranking or aggregation", "Define eligible trips before selecting latest completed"],
            ["Outer `WHERE` on rank", "Keeps or removes rows after their rank is known", "Top-N per partition"],
            ["Outer `WHERE` on original status", "Removes already-ranked rows", "Only correct if ranking was intentionally across all statuses"],
            ["`HAVING`", "Filters grouped rows before the window stage", "Windowing over groups that survive aggregate conditions"],
          ],
        },
        {
          type: "callout",
          tone: "note",
          title: "MySQL has no QUALIFY clause",
          text: "Some databases support `QUALIFY` to filter window results. MySQL 8.0.45 does not; use a derived table or CTE as shown.",
        },
      ],
    },
    {
      title: "Windows after GROUP BY and Joins",
      blocks: [
        {
          type: "paragraph",
          text: "A window sees the rows produced by its query block after joins and grouping. That means join fan-out " +
            "is already part of the window input. If one trip has two payment rows, joining trips to payments makes " +
            "two rows for that trip; a windowed `SUM(trips.fare_paise)` then counts the trip fare twice. A window " +
            "does not repair the grain of a query.",
        },
        {
          type: "code",
          language: "sql",
          title: "rank-driver-months-after-aggregation.sql",
          code: `WITH monthly AS (
  SELECT
    driver_id,
    DATE_FORMAT(requested_at, '%Y-%m-01') AS month_start,
    SUM(fare_paise) AS revenue_paise
  FROM trips
  WHERE status = 'completed'
  GROUP BY driver_id, DATE_FORMAT(requested_at, '%Y-%m-01')
)
SELECT
  driver_id,
  month_start,
  revenue_paise,
  RANK() OVER (
    PARTITION BY month_start
    ORDER BY revenue_paise DESC
  ) AS city_month_rank
FROM monthly
ORDER BY month_start, city_month_rank, driver_id;`,
        },
        {
          type: "paragraph",
          text: "In this example, the CTE creates one row per driver and month; the ranking window operates over " +
            "those grouped rows, not individual trips. The alias `city_month_rank` would only be meaningful for a " +
            "city-level report if city were included in the monthly grain and partition. Name partitions and " +
            "aggregations according to the actual reporting grain, not the label that sounds plausible.",
        },
        {
          type: "table",
          headers: ["Input grain before window", "Result grain after a window", "What can go wrong"],
          rows: [
            ["One row per trip", "Still one row per trip", "A preceding join may duplicate trips"],
            ["One row per payment", "Still one row per payment", "Trip-level totals repeat for each payment"],
            ["One row per driver-month", "Still one row per driver-month", "Incorrect grouping changes every rank"],
            ["One row per rider-day", "Still one row per rider-day", "Missing calendar rows stay missing"],
          ],
        },
        {
          type: "callout",
          tone: "warning",
          title: "Write down the grain",
          text: "Before adding a window, state what one input row represents. If the grain is wrong, correct it with joins, grouping, or a separate query block before calculating the window.",
        },
      ],
    },
    {
      title: "Multiple Windows in One Query",
      blocks: [
        {
          type: "paragraph",
          text: "A SELECT can contain several window expressions. MySQL may be able to reuse an ordering when " +
            "specifications are compatible, but different partition or order definitions can require additional " +
            "sort work. Even definitions that share an order can have different frames or functions. Measure the " +
            "actual plan rather than assuming either one sort or one sort per function.",
        },
        {
          type: "code",
          language: "sql",
          title: "two-different-sort-keys.sql",
          code: `SELECT
  id,
  driver_id,
  requested_at,
  fare_paise,
  ROW_NUMBER() OVER (
    PARTITION BY driver_id
    ORDER BY requested_at, id
  ) AS chronological_position,
  RANK() OVER (
    PARTITION BY driver_id
    ORDER BY fare_paise DESC
  ) AS fare_position,
  LAG(fare_paise) OVER (
    PARTITION BY driver_id
    ORDER BY requested_at, id
  ) AS previous_chronological_fare
FROM trips;`,
        },
        {
          type: "paragraph",
          text: "The first and third expressions share an ordering and may be candidates for common work. The fare " +
            "rank needs a different order. If a report has many incompatible window orders, ask whether all " +
            "calculations are required in one query, whether pre-aggregation can reduce rows, and whether the " +
            "different sorts can be expressed in separate stages without making the result harder to maintain.",
        },
        {
          type: "table",
          headers: ["Window property", "Likely planning impact"],
          rows: [
            ["Same partition keys and order keys", "Potential opportunity to share a sorted input"],
            ["Same ordering, different frame", "May share ordering but still needs frame-specific evaluation"],
            ["Different `ORDER BY` expressions", "Often needs an additional ordering operation"],
            ["Different partition keys", "May require a different grouping/order sequence"],
            ["Same textual name", "Improves readability but alone is not proof of shared execution"],
          ],
        },
        {
          type: "callout",
          tone: "tip",
          title: "Inspect each window stage",
          text: "Use `EXPLAIN FORMAT=TREE` for shape and `EXPLAIN ANALYZE` for actual loops and timing. Large plans can hide multiple sorts behind nested iterator output; check the full tree.",
        },
      ],
    },
    {
      title: "A 500,000-Row Performance Lab",
      blocks: [
        {
          type: "paragraph",
          text: "A small fixture explains semantics but not sorting cost. This lab creates 500,000 trips, 20,000 " +
            "drivers, and deterministic pseudo-random values, then compares a window query with an index-aligned " +
            "and a forced-sort shape. The generated dates span three months; fare values are intentionally " +
            "reproducible so row counts and approximate plan structure can be checked on another installation.",
        },
        {
          type: "code",
          language: "sql",
          title: "big-lab-schema-and-load.sql",
          code: `CREATE DATABASE IF NOT EXISTS mysql_window_bench;
USE mysql_window_bench;
DROP TABLE IF EXISTS big_trips;
CREATE TABLE big_trips (
  id           INT NOT NULL PRIMARY KEY,
  rider_id     INT NOT NULL,
  driver_id    INT NOT NULL,
  city         VARCHAR(16) NOT NULL,
  status       VARCHAR(12) NOT NULL,
  requested_at DATETIME NOT NULL,
  fare_paise   INT NOT NULL
) ENGINE=InnoDB;

SET SESSION cte_max_recursion_depth = 1000000;
INSERT INTO big_trips
WITH RECURSIVE seq(n) AS (
  SELECT 1
  UNION ALL
  SELECT n + 1 FROM seq WHERE n < 500000
)
SELECT
  n,
  1 + MOD(CRC32(CAST(n AS CHAR)), 100000),
  1 + MOD(CRC32(CAST(n * 13 AS CHAR)), 20000),
  ELT(1 + MOD(CRC32(CAST(n * 7 AS CHAR)), 5),
      'Kolkata', 'Bengaluru', 'Pune', 'Mumbai', 'Delhi'),
  IF(MOD(CRC32(CAST(n * 17 AS CHAR)), 10) = 0,
     'cancelled', 'completed'),
  TIMESTAMP('2026-08-01 00:00:00')
    + INTERVAL MOD(CRC32(CAST(n * 19 AS CHAR)), 7948800) SECOND,
  IF(MOD(CRC32(CAST(n * 17 AS CHAR)), 10) = 0, 0,
     5000 + MOD(CRC32(CAST(n * 23 AS CHAR)), 40000))
FROM seq;

CREATE INDEX idx_driver_time
  ON big_trips (driver_id, requested_at, id);
CREATE INDEX idx_city_time
  ON big_trips (city, requested_at, id);
ANALYZE TABLE big_trips;`,
        },
        {
          type: "paragraph",
          text: "The recursive generator is convenient for a lesson, not necessarily the fastest bulk-loading " +
            "method for a production-scale benchmark. A recursive CTE requires an elevated recursion limit for " +
            "500,000 rows and can be slower than loading a prepared dataset. Run the setup in a disposable schema, " +
            "check server resources, and do not point this destructive `DROP TABLE` script at a production database.",
        },
        {
          type: "code",
          language: "sql",
          title: "validate-generated-data.sql",
          code: `SELECT
  COUNT(*) AS trips,
  COUNT(DISTINCT driver_id) AS drivers,
  SUM(status = 'cancelled') AS cancelled,
  MIN(requested_at) AS first_requested,
  MAX(requested_at) AS last_requested
FROM big_trips;

SHOW INDEX FROM big_trips;`,
        },
        {
          type: "output",
          text: `Representative validation shape (exact city/fare distribution depends on the expression):
+--------+---------+-----------+---------------------+---------------------+
| trips  | drivers | cancelled | first_requested     | last_requested      |
+--------+---------+-----------+---------------------+---------------------+
| 500000 |   20000 |    ~50000 | 2026-08-01 00:00:00 | 2026-10-31 23:59:59 |
+--------+---------+-----------+---------------------+---------------------+

The approximate marker is intentional: verify the exact counts on your server before
using an output as a fixture assertion. Index validation should show:
  PRIMARY(id)
  idx_driver_time(driver_id, requested_at, id)
  idx_city_time(city, requested_at, id)`,
        },
        {
          type: "callout",
          tone: "note",
          title: "Measure a controlled workload",
          text: "Warm and cold cache runs differ. Record MySQL version, row count, indexes, relevant session settings, and whether the run was concurrent. Avoid presenting one run as an engine-wide guarantee.",
        },
      ],
    },
    {
      title: "EXPLAIN and EXPLAIN ANALYZE",
      blocks: [
        {
          type: "paragraph",
          text: "`EXPLAIN` reports the optimizer's selected plan and estimated row counts. `EXPLAIN FORMAT=TREE` " +
            "makes iterator shape easier to read. Since MySQL 8.0.18, `EXPLAIN ANALYZE` executes the statement " +
            "and reports actual rows, loops, and timing for iterators. It is not a harmless static explain: the " +
            "query runs, consumes resources, and can be slow. Use it with SELECTs on a controlled system.",
        },
        {
          type: "code",
          language: "sql",
          title: "measure-a-window-query.sql",
          code: `EXPLAIN FORMAT=TREE
SELECT
  id,
  driver_id,
  requested_at,
  ROW_NUMBER() OVER (
    PARTITION BY driver_id
    ORDER BY requested_at, id
  ) AS rn
FROM big_trips
WHERE driver_id BETWEEN 100 AND 199;

EXPLAIN ANALYZE
SELECT
  id,
  driver_id,
  requested_at,
  ROW_NUMBER() OVER (
    PARTITION BY driver_id
    ORDER BY requested_at, id
  ) AS rn
FROM big_trips
WHERE driver_id BETWEEN 100 AND 199;`,
        },
        {
          type: "paragraph",
          text: "On the fixture, the range predicate is selective and the composite index starts with `driver_id`, " +
            "so the access path can read a subset of the index. The engine still needs the required per-driver " +
            "order, and the plan can include a windowing step. Depending on the chosen access path and version, " +
            "the optimizer may use an index order or add a sort. Read the actual tree rather than inferring the " +
            "absence of a sort from the index definition alone.",
        },
        {
          type: "table",
          headers: ["EXPLAIN field or phrase", "How to read it", "Caution"],
          rows: [
            ["Estimated rows", "Optimizer's expected number of rows at an operation", "Can be wrong when statistics are stale or data is skewed"],
            ["Actual rows", "Rows produced during the analyzed execution", "May be shown per loop; multiply carefully when loops exceed one"],
            ["`cost` estimate", "Optimizer's internal comparison unit", "Not elapsed milliseconds"],
            ["Iterator timing", "Measured time range for execution work", "Includes effects of cache, scheduling and instrumentation"],
            ["Sort/window node", "Ordering or analytic operation in the tree", "A node's presence is not by itself a performance diagnosis"],
          ],
        },
        {
          type: "callout",
          tone: "warning",
          title: "EXPLAIN ANALYZE executes the query",
          text: "Do not run it casually against an expensive production report or a SELECT that invokes side-effecting functions. Apply appropriate workload controls and use a representative staging dataset.",
        },
      ],
    },
    {
      title: "Measured Query Shapes",
      blocks: [
        {
          type: "paragraph",
          text: "To compare plan shapes, run a window over one high-cardinality city and then over a selective driver " +
            "range. The actual elapsed time depends on the host. A useful benchmark report records the row count " +
            "being windowed as well as time, since a filter that reduces 500,000 rows to 2,500 is a different " +
            "workload from ranking the entire table.",
        },
        {
          type: "code",
          language: "sql",
          title: "measure-selective-vs-full-input.sql",
          code: `-- Selective range: roughly a hundred drivers' trips.
EXPLAIN ANALYZE
SELECT id, driver_id, requested_at,
       ROW_NUMBER() OVER (
         PARTITION BY driver_id
         ORDER BY requested_at, id
       ) AS rn
FROM big_trips
WHERE driver_id BETWEEN 100 AND 199;

-- Full input: all 500,000 rows are preserved and ranked.
EXPLAIN ANALYZE
SELECT id, driver_id, requested_at,
       ROW_NUMBER() OVER (
         PARTITION BY driver_id
         ORDER BY requested_at, id
       ) AS rn
FROM big_trips;`,
        },
        {
          type: "output",
          text: `Representative plan interpretation (illustrative, not a promise of exact iterator text):

Selective range:
  Index range scan on big_trips using idx_driver_time
  -> Window aggregate / row-number evaluation
     actual rows: a few thousand, loops: 1
     observed elapsed range: roughly 3-20 ms on a warm local server

Full input:
  Table or covering-index scan of big_trips
  -> Sort or ordered index access for driver_id, requested_at, id
  -> Window aggregate / row-number evaluation
     actual rows: 500,000, loops: 1
     observed elapsed range: roughly 0.3-1.5 s depending on plan, cache and hardware`,
        },
        {
          type: "paragraph",
          text: "These ranges are deliberately broad and describe the scale of a local 500,000-row lab, not a " +
            "benchmark guarantee. A covering access path may avoid base-row lookups, but a wide SELECT list can " +
            "make the index less useful. A small input can be faster even with a sort; a large input can be " +
            "slower despite an index if the chosen order does not match the window. Always retain the plan and " +
            "exact test query with a benchmark result.",
        },
        {
          type: "table",
          headers: ["Comparison", "What it teaches", "Do not conclude"],
          rows: [
            ["Selective predicate before window vs full table", "Input cardinality drives sorting and evaluation cost", "That every filter can be moved before the window without changing the answer"],
            ["Index-aligned order vs incompatible order", "A useful index may reduce ordering work", "That an index always eliminates a sort"],
            ["Warm run vs cold run", "Buffer pool state affects observed time", "That the faster single run is the durable winner"],
            ["Estimated vs actual rows", "Statistics quality affects plan choice", "That cost units are elapsed time"],
          ],
        },
      ],
    },
    {
      title: "Indexes, Ordering and Partition Size",
      blocks: [
        {
          type: "paragraph",
          text: "For a window partitioned by a key and ordered by time, a composite index beginning with the " +
            "partition key and continuing with the order key can make ordered access possible. A deterministic " +
            "unique tie-breaker at the end can match the complete order. Index direction, predicate selectivity, " +
            "selected columns, and the query's other operations affect whether MySQL chooses that path.",
        },
        {
          type: "code",
          language: "sql",
          title: "index-for-driver-sequence.sql",
          code: `CREATE INDEX idx_driver_requested_id
  ON big_trips (driver_id, requested_at, id);

ANALYZE TABLE big_trips;

EXPLAIN FORMAT=TREE
SELECT id, driver_id, requested_at,
       LAG(requested_at) OVER (
         PARTITION BY driver_id
         ORDER BY requested_at, id
       ) AS previous_requested_at
FROM big_trips
WHERE driver_id = 42;`,
        },
        {
          type: "paragraph",
          text: "The index cannot make every window cheap. If the query selects most rows and requests a different " +
            "order, a scan and sort may be cheaper than traversing another index. If a partition is enormous, the " +
            "work for that partition may still be substantial. High partition cardinality creates many small " +
            "partitions; low cardinality can create a few very large partitions. Both distributions should be " +
            "tested with representative data.",
        },
        {
          type: "table",
          headers: ["Window definition", "Potential index prefix", "Important caveat"],
          rows: [
            ["`PARTITION BY driver_id ORDER BY requested_at, id`", "`(driver_id, requested_at, id)`", "A selective filter and chosen access path still matter"],
            ["`PARTITION BY city ORDER BY fare_paise DESC`", "`(city, fare_paise)`", "Descending support and other predicates can affect usage"],
            ["`ORDER BY requested_at` across all drivers", "`(requested_at)` may support global order", "This is not the same ordering as partitioning by driver first"],
            ["Two different window orders", "May require more than one index or sort", "One index rarely satisfies incompatible orderings simultaneously"],
          ],
        },
        {
          type: "callout",
          tone: "warning",
          title: "Don't create an index for every window",
          text: "Indexes consume disk and buffer-pool space and make inserts, updates, and deletes more expensive. Design them for a measured workload, not for each possible `OVER` clause.",
        },
      ],
    },
    {
      title: "Filter Placement and Predicate Pushdown",
      blocks: [
        {
          type: "paragraph",
          text: "Filtering earlier can save work because fewer rows reach a sort or window. But moving a predicate " +
            "across the window boundary may change the result. A condition on the partition key often safely " +
            "removes complete partitions when only those partitions are requested. A condition on an ordered " +
            "column can remove rows that would have affected ranks, offsets, totals, or frames.",
        },
        {
          type: "code",
          language: "sql",
          title: "whole-partition-filter-vs-row-filter.sql",
          code: `-- Request only drivers 10 through 20; complete partitions are retained.
SELECT id, driver_id,
       ROW_NUMBER() OVER (
         PARTITION BY driver_id
         ORDER BY requested_at, id
       ) AS rn
FROM big_trips
WHERE driver_id BETWEEN 10 AND 20;

-- This ranks only completed rows; different meaning from
-- ranking every trip and removing cancelled rows afterward.
SELECT id, driver_id,
       ROW_NUMBER() OVER (
         PARTITION BY driver_id
         ORDER BY requested_at, id
       ) AS rn
FROM big_trips
WHERE status = 'completed';`,
        },
        {
          type: "paragraph",
          text: "If the task asks for a driver's ordinal among all trips but only completed rows should be displayed, " +
            "rank all trips in an inner query and filter status outside. If the task asks for the ordinal among " +
            "completed trips only, filter status inside. A performance rewrite that moves the predicate without " +
            "checking this distinction can silently produce a different report.",
        },
        {
          type: "table",
          headers: ["Predicate moved inside", "Can change result?", "Example"],
          rows: [
            ["A condition selecting entire partitions", "Usually no for retained partitions", "`driver_id = 42` when only driver 42 is requested"],
            ["A condition removing rows within partitions", "Yes", "Status filter changes rank and LAG sequence"],
            ["A filter on a displayed derived rank", "It belongs outside", "`rn <= 3` is defined only after ranking"],
            ["A filter that defines eligible candidates", "It belongs inside", "Only completed trips compete for latest completed trip"],
          ],
        },
        {
          type: "callout",
          tone: "tip",
          title: "Prove semantic equivalence before tuning",
          text: "Write down the candidate set and the ranking population in plain language. Then verify that a filter pushdown preserves both before comparing timing.",
        },
      ],
    },
    {
      title: "Temporary Work, Memory and Large Partitions",
      blocks: [
        {
          type: "paragraph",
          text: "Window processing can require ordered rows and working state. Depending on the input order, frame, " +
            "and server implementation, MySQL may sort, buffer, or use internal temporary structures. A plan that " +
            "reads every row once can still need substantial memory or temporary I/O. Very large partitions and " +
            "multiple incompatible orders are especially important to test.",
        },
        {
          type: "paragraph",
          text: "Do not use the phrase \"in memory\" as a synonym for \"free.\" A sort can use CPU and memory even " +
            "when the source pages are cached. Internal temporary tables can spill depending on size and server " +
            "settings. The precise thresholds and implementation details depend on MySQL version and configuration; " +
            "observe the plan and relevant status or performance-schema instrumentation on the actual server.",
        },
        {
          type: "table",
          headers: ["Symptom", "Possible cause", "Next investigation"],
          rows: [
            ["Latency grows sharply with input rows", "Large sort or window input", "Compare actual row counts before and after each operation"],
            ["One entity dominates runtime", "Highly skewed, oversized partition", "Measure partition-size distribution and test the largest group"],
            ["Unexpected temporary I/O", "Sort or internal materialization exceeds memory thresholds", "Inspect server metrics and execution plan; avoid blindly raising global limits"],
            ["Second window makes query much slower", "A second incompatible order", "Check whether both calculations are required at this grain"],
            ["Index exists but plan sorts", "Order mismatch, cost choice, or expression prevents use", "Compare index definition, predicates, collation, direction and selected plan"],
          ],
        },
        {
          type: "callout",
          tone: "warning",
          title: "A huge single partition is not fixed by PARTITION BY",
          text: "Partitioning is a logical grouping instruction. If nearly every row belongs to one partition, the query still has to order and evaluate a huge group.",
        },
      ],
    },
    {
      title: "MySQL Window-Function Constraints",
      blocks: [
        {
          type: "paragraph",
          text: "MySQL's syntax is substantial but not identical to every SQL implementation. `QUALIFY` is not " +
            "available; use an outer query. MySQL does not support the SQL-standard `GROUPS` frame unit or " +
            "`EXCLUDE` frame syntax. `DISTINCT` is not allowed as an aggregate-window modifier in the general " +
            "window form, so `COUNT(DISTINCT x) OVER (...)` is not a direct solution. Build a separate grouped " +
            "query or use a carefully designed alternative.",
        },
        {
          type: "table",
          headers: ["Feature or pattern", "MySQL 8.0.45 guidance"],
          rows: [
            ["`QUALIFY`", "Not supported; filter the result in a CTE or derived table"],
            ["`GROUPS` frame unit", "Not supported; use an available `ROWS`/`RANGE` design"],
            ["`EXCLUDE CURRENT ROW` / `EXCLUDE TIES`", "Not supported; express the calculation in another query shape"],
            ["`COUNT(DISTINCT x) OVER (...)`", "Not supported as a direct distinct window aggregate"],
            ["`FILTER (WHERE ...)`", "Use conditional aggregation with `CASE`"],
            ["Nested window function calls", "Not permitted in a single window expression; stage calculations in another query block"],
          ],
        },
        {
          type: "code",
          language: "sql",
          title: "distinct-count-alternative.sql",
          code: `-- Direct form is not supported as a window aggregate:
-- COUNT(DISTINCT rider_id) OVER (PARTITION BY driver_id)

-- Pre-aggregate distinct riders to the required grain, then join
-- or calculate over that result:
WITH per_driver_rider AS (
  SELECT DISTINCT driver_id, rider_id
  FROM trips
),
counts AS (
  SELECT driver_id, COUNT(*) AS distinct_riders
  FROM per_driver_rider
  GROUP BY driver_id
)
SELECT t.id, t.driver_id, c.distinct_riders
FROM trips AS t
JOIN counts AS c USING (driver_id);`,
        },
        {
          type: "paragraph",
          text: "Alternatives need to preserve the intended grain and handle NULLs correctly. The distinct-rider " +
            "example excludes NULL `rider_id` values in `COUNT(DISTINCT ...)` semantics, while `SELECT DISTINCT` " +
            "would retain one NULL pair if rider_id were nullable. If the schema allows NULL, add an explicit " +
            "filter so the rewrite matches the original meaning.",
        },
        {
          type: "callout",
          tone: "note",
          title: "Do not assume vendor feature parity",
          text: "When porting a query, verify parser support and exact frame semantics against the MySQL version in use. A query accepted by PostgreSQL, Oracle, or SQL Server may require a different MySQL shape.",
        },
      ],
    },
    {
      title: "A Seven-Day Calendar Window",
      blocks: [
        {
          type: "paragraph",
          text: "One of the most common frame mistakes is treating seven rows as seven dates. If a driver has no " +
            "trip on Tuesday, a seven-row window still reaches seven observed trips, not the previous seven " +
            "calendar days. A calendar report needs one row per calendar day before the window is computed; " +
            "missing dates must be generated or joined from a calendar table and usually filled with zero.",
        },
        {
          type: "code",
          language: "sql",
          title: "aggregate-to-daily-before-window.sql",
          code: `WITH daily AS (
  SELECT
    driver_id,
    DATE(requested_at) AS trip_date,
    SUM(fare_paise) AS daily_fare_paise
  FROM big_trips
  WHERE status = 'completed'
  GROUP BY driver_id, DATE(requested_at)
)
SELECT
  driver_id,
  trip_date,
  daily_fare_paise,
  SUM(daily_fare_paise) OVER (
    PARTITION BY driver_id
    ORDER BY trip_date
    ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
  ) AS trailing_seven_observed_days
FROM daily
ORDER BY driver_id, trip_date;`,
        },
        {
          type: "paragraph",
          text: "This query counts seven observed date rows, which equals seven calendar days only if every date " +
            "between a driver's first and last date is present. To include inactive dates, join a calendar " +
            "relation that supplies those missing days, coalesce daily revenue to zero, then run the seven-row " +
            "frame. Another design uses a time-based `RANGE` frame, but it does not create missing output dates; " +
            "the calendar relation is still needed for a zero-filled report.",
        },
        {
          type: "table",
          headers: ["Data shape", "Meaning of seven preceding rows"],
          rows: [
            ["Raw trips", "Seven prior trips, irrespective of how much time passed"],
            ["One row per observed day", "Seven observed dates; may span more than seven calendar days"],
            ["One row per calendar day", "Seven calendar dates if the sequence is gap-free"],
            ["One row per hour", "Seven observed hours, unless missing hours have been filled"],
          ],
        },
        {
          type: "callout",
          tone: "tip",
          title: "Define the reporting calendar before choosing the frame",
          text: "The unit of a `ROWS` frame is the row grain. Make the row grain match the business unit—day, week, account event—before interpreting the frame as a time period.",
        },
      ],
    },
    {
      title: "Performance Tuning Checklist",
      blocks: [
        {
          type: "list",
          items: [
            "**Reduce the input safely.** Put filters before the window only when they define the intended candidate set or remove complete irrelevant partitions.",
            "**Write the grain down.** Verify that joins and grouping produce one input row per intended observation.",
            "**Make row order deterministic.** Add a unique final key for row-by-row calculations when tie order matters.",
            "**Choose a frame explicitly.** `ROWS` for observation counts; `RANGE` for value peers or value distance.",
            "**Align composite indexes with measured access.** Consider partition keys followed by order keys, but validate the chosen plan.",
            "**Use `EXPLAIN ANALYZE` on representative data.** Compare actual rows, loops, sorts and iterator timings.",
            "**Watch for incompatible window orders.** A second order may add additional sorting and buffering work.",
            "**Test skew.** The average partition size can hide one partition that contains most of the data.",
            "**Keep result sets narrow.** Selecting every column can prevent a covering access path and increase row movement.",
            "**Benchmark repeatably.** Record server release, cache state, indexes, query text and concurrency.",
          ],
        },
        {
          type: "paragraph",
          text: "An index is not an instruction to the optimizer. MySQL estimates whether a path is cheaper using " +
            "statistics and estimated cardinalities. `ANALYZE TABLE` can refresh statistics after a bulk load, but " +
            "it does not guarantee that the next plan will use a particular index. If a query regresses, compare " +
            "the actual plan and data distribution before adding hints.",
        },
        {
          type: "table",
          headers: ["Tuning change", "Validate correctness by", "Validate performance by"],
          rows: [
            ["Push predicate into inner query", "Compare candidate rows and rank semantics", "Actual rows entering the window"],
            ["Add composite index", "Results must remain identical", "Plan order, row lookups, sort nodes and timing"],
            ["Replace `RANGE` with `ROWS`", "Check peer rows and expected cumulative values", "Timing only after semantics match"],
            ["Pre-aggregate first", "Verify metric grain and NULL treatment", "Rows reduced and total end-to-end execution"],
            ["Split into multiple query stages", "Check join keys and no accidental duplication", "Extra scans/materialization versus saved sort work"],
          ],
        },
      ],
    },
    {
      title: "JDBC: Calling Window Queries from Java",
      blocks: [
        {
          type: "paragraph",
          text: "A window query is an ordinary SELECT from JDBC's point of view. The window function's output is " +
            "just another result column. Use a `PreparedStatement` for filter values, consume the `ResultSet` " +
            "in the order requested by the outer query, and map SQL NULL deliberately. `getInt` alone returns " +
            "zero for SQL NULL; call `wasNull()` immediately after reading a primitive value or use a nullable " +
            "Java type through a mapping layer.",
        },
        {
          type: "heading",
          text: "A minimal JDBC mapping",
        },
        {
          type: "code",
          language: "java",
          title: "read-window-results.java",
          code: `String sql = """
    SELECT id, driver_id, requested_at, fare_paise,
           ROW_NUMBER() OVER (
             PARTITION BY driver_id
             ORDER BY requested_at, id
           ) AS trip_number,
           LAG(fare_paise) OVER (
             PARTITION BY driver_id
             ORDER BY requested_at, id
           ) AS previous_fare_paise
    FROM trips
    WHERE driver_id = ?
    ORDER BY requested_at, id
    """;

try (PreparedStatement ps = connection.prepareStatement(sql)) {
    ps.setInt(1, driverId);
    try (ResultSet rs = ps.executeQuery()) {
        while (rs.next()) {
            long tripId = rs.getLong("id");
            int tripNumber = rs.getInt("trip_number");
            int previousFare = rs.getInt("previous_fare_paise");
            Integer previousFareOrNull =
                rs.wasNull() ? null : previousFare;
            // Map the row to the application's result object.
        }
    }
}`,
        },
        {
          type: "paragraph",
          text: "Call `wasNull()` immediately after the getter whose NULL state you need; another getter changes " +
            "the driver's last-column state. A mapping library may provide nullable accessors, but verify its " +
            "behavior. Consider `getObject(\"previous_fare_paise\", Integer.class)` when the JDBC driver supports " +
            "typed retrieval. Keep `fare_paise` as an integer or map to `BigDecimal` for decimal SQL values; do " +
            "not map currency to Java `double`.",
        },
        {
          type: "table",
          headers: ["JDBC concern", "Recommendation"],
          rows: [
            ["SQL NULL from `LAG`", "Use a nullable Java value or check `wasNull()` immediately"],
            ["Filter parameters", "Use placeholders and bind values; do not concatenate user input into SQL"],
            ["Output order", "Add an outer `ORDER BY`; window order alone is not a delivery-order contract"],
            ["Large analytic result", "Use forward-only/read-only result sets and fetch-size settings supported by the driver"],
            ["Transaction consistency", "Choose transaction isolation and snapshot behavior deliberately for multi-query reports"],
            ["Server-side cost", "A fetch size limits client buffering; it does not remove server sort/window work"],
          ],
        },
        {
          type: "callout",
          tone: "warning",
          title: "Fetch size does not optimize the window",
          text: "Streaming result rows can reduce JVM memory. MySQL still has to execute the window query, and may need to sort or buffer its input before returning rows.",
        },
        {
          type: "qa",
          items: [
            {
              question: "Why does `getInt` need a NULL check for `LAG` output?",
              answer: "Primitive JDBC getters return zero for SQL NULL; `wasNull()` distinguishes that from an actual zero fare.",
            },
            {
              question: "Does a streaming JDBC result make an expensive sort cheap?",
              answer: "No. It changes client-side result buffering, not the server's sorting and window evaluation.",
            },
          ],
        },
      ],
    },
    {
      title: "Common Mistakes and Their Fixes",
      blocks: [
        {
          type: "table",
          headers: ["Mistake", "Why it fails", "Fix"],
          rows: [
            ["Use a window alias in the same `WHERE`", "The window value is computed after WHERE", "Wrap the window query in a CTE or derived table"],
            ["Assume output is ordered by the window", "Window order and result order are separate", "Add an outer `ORDER BY`"],
            ["Use `ROW_NUMBER` without a tie-breaker", "Tied rows may swap positions", "Add a unique final order key"],
            ["Add the unique key to `RANK` order", "Rows cease to be peers", "Rank by business value; use a separate row number for selection"],
            ["Use the default frame for `LAST_VALUE`", "Default often ends at current peer group", "Specify `UNBOUNDED FOLLOWING` for whole-partition last"],
            ["Use `ROWS 6 PRECEDING` for seven days", "It means seven observed rows", "Build a calendar grain or use an appropriate temporal design"],
            ["Ignore same-value peers in `RANGE`", "Peers can receive the same cumulative result", "Use `ROWS` for physical-row progression"],
            ["Use `LAG` without a partition key", "Values can cross between entities", "Partition by the business entity"],
            ["Assume `LAG(..., default)` replaces stored NULL", "Default applies only when the offset row is missing", "Use `COALESCE` if NULL values should also map"],
            ["Use `COUNT(CASE ... ELSE 0 END)`", "COUNT includes zero", "Omit ELSE or return NULL for nonmatches"],
            ["Move every filter before the window", "Changes ranking population and neighbor context", "Decide whether the filter defines candidates or output"],
            ["Trust a named window to share a sort", "Names describe SQL, not a physical guarantee", "Inspect the execution plan"],
            ["Create indexes for every specification", "Indexes cost storage and write throughput", "Index measured high-value query patterns"],
            ["Use floating point for money", "Binary rounding can create surprising totals", "Use integer minor units or exact DECIMAL"],
            ["Expect DISTINCT or QUALIFY syntax from another engine", "MySQL's supported syntax differs", "Use documented MySQL query shapes"],
          ],
        },
        {
          type: "paragraph",
          text: "Most window bugs are not syntax errors. They are valid queries with the wrong population, the wrong " +
            "grain, or an unstated tie rule. Validate with a tiny fixture containing duplicate order values, NULLs, " +
            "missing entities, a single-row partition, and a partition edge before trusting a large report.",
        },
        {
          type: "callout",
          tone: "tip",
          title: "Use a small adversarial fixture",
          text: "A happy-path table with unique timestamps cannot reveal a peer-frame bug. Include ties and missing values on purpose, then inspect every row.",
        },
      ],
    },
    {
      title: "Practice: Read the Result",
      blocks: [
        {
          type: "qa",
          items: [
            {
              question: "Given values 100, 90, 90, 70, what are `RANK` and `DENSE_RANK`?",
              answer: "`RANK` is 1, 2, 2, 4. `DENSE_RANK` is 1, 2, 2, 3.",
            },
            {
              question: "A driver's two trips have equal timestamps. What do you add for repeatable `LAG`?",
              answer: "A stable unique tie-breaker such as `id` after the timestamp in the window ORDER BY.",
            },
            {
              question: "What does `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW` contain at the third row of a partition?",
              answer: "Only the first three rows: the frame is truncated at the partition boundary and is not padded.",
            },
            {
              question: "Does `COUNT(*)` count a row whose amount is NULL?",
              answer: "Yes. `COUNT(*)` counts rows; `COUNT(amount)` counts only non-NULL amounts.",
            },
            {
              question: "Why might two rows have the same default `RANGE` running sum?",
              answer: "They are peers on the window ordering value, so the current-row endpoint includes the full peer group.",
            },
            {
              question: "Does `LAG(x, 1, 0)` replace a previous row's stored NULL with zero?",
              answer: "No. Its default is used only when there is no offset row.",
            },
            {
              question: "Why can `LAST_VALUE(x)` equal the current row rather than the partition's last row?",
              answer: "The default ordered frame ends at the current row or peer group; ask for UNBOUNDED FOLLOWING to see the partition end.",
            },
            {
              question: "How do you filter the top two rows per driver in MySQL?",
              answer: "Compute `ROW_NUMBER()` in a CTE or derived table, then filter `rn <= 2` in the outer query.",
            },
            {
              question: "What does `NTILE(4)` guarantee?",
              answer: "It assigns approximately equal numbers of rows to four numbered buckets; it does not guarantee equal value ranges or keep peers together.",
            },
            {
              question: "What does a trailing seven-row average mean when there are missing dates?",
              answer: "Seven observed rows, not necessarily seven calendar days.",
            },
          ],
        },
      ],
    },
    {
      title: "Practice: Write the Queries",
      blocks: [
        {
          type: "paragraph",
          text: "Try these against the six-row fixture before reading the answer sketches. For each task, state the " +
            "window population, the partition key, tie policy, and whether a frame is required. The point is not " +
            "to memorize syntax; it is to translate a business question into those four decisions.",
        },
        {
          type: "qa",
          items: [
            {
              question: "Return each driver's most expensive completed trip, selecting one row deterministically.",
              answer: "Filter completed trips in the inner query; rank by `fare_paise DESC, id` using `ROW_NUMBER()` partitioned by driver; keep `rn = 1` outside.",
            },
            {
              question: "Return every trip tied for a driver's highest completed fare.",
              answer: "Filter eligible completed trips first; use `RANK()` partitioned by driver and ordered by fare descending without id; keep rank 1.",
            },
            {
              question: "Show each trip and its fare delta from the prior trip for the same driver.",
              answer: "Use `fare_paise - LAG(fare_paise) OVER (PARTITION BY driver_id ORDER BY requested_at, id)`; decide separately how to represent the first row and NULL fares.",
            },
            {
              question: "Calculate total completed fare per driver without removing trip details.",
              answer: "Use `SUM(CASE WHEN status = 'completed' THEN fare_paise END) OVER (PARTITION BY driver_id)` and retain one row per trip.",
            },
            {
              question: "Show a moving average of the current and previous two trips.",
              answer: "Use `AVG(fare_paise) OVER (PARTITION BY driver_id ORDER BY requested_at, id ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)`.",
            },
            {
              question: "Show the final trip timestamp on every row for that driver.",
              answer: "Use `LAST_VALUE(requested_at)` with the same partition and deterministic order plus `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`.",
            },
            {
              question: "Show the first and final trip of every calendar week with daily revenue.",
              answer: "First aggregate to the intended daily or weekly grain; choose a week key; apply `FIRST_VALUE` and `LAST_VALUE` over that partition with a full-partition frame.",
            },
          ],
        },
        {
          type: "code",
          language: "sql",
          title: "answer-sketch-top-fare-per-driver.sql",
          code: `WITH eligible AS (
  SELECT id, driver_id, requested_at, fare_paise
  FROM trips
  WHERE status = 'completed'
    AND fare_paise IS NOT NULL
),
ranked AS (
  SELECT eligible.*,
         ROW_NUMBER() OVER (
           PARTITION BY driver_id
           ORDER BY fare_paise DESC, id
         ) AS rn
  FROM eligible
)
SELECT id, driver_id, requested_at, fare_paise
FROM ranked
WHERE rn = 1
ORDER BY driver_id;`,
        },
        {
          type: "callout",
          tone: "note",
          title: "There can be more than one correct query",
          text: "If the problem statement leaves tie handling, NULL treatment, or eligibility unclear, write down the assumption. A query cannot resolve an ambiguous business rule.",
        },
      ],
    },
    {
      title: "Practice: Diagnose the Bug",
      blocks: [
        {
          type: "code",
          language: "sql",
          title: "buggy-query.sql",
          code: `SELECT
  id,
  driver_id,
  fare_paise,
  ROW_NUMBER() OVER (
    ORDER BY requested_at
  ) AS rn,
  LAST_VALUE(fare_paise) OVER (
    PARTITION BY driver_id
    ORDER BY requested_at
  ) AS final_fare
FROM trips
WHERE rn <= 2
ORDER BY driver_id;`,
        },
        {
          type: "paragraph",
          text: "There are at least four issues. The `WHERE` cannot refer to `rn` in the same query block. " +
            "The row number is global because it has no driver partition. Its timestamp ordering has no id " +
            "tie-breaker. And the default frame for `LAST_VALUE` does not mean the last fare in the whole " +
            "partition. The outer ordering also does not specify a stable order within a driver.",
        },
        {
          type: "code",
          language: "sql",
          title: "corrected-query.sql",
          code: `WITH measured AS (
  SELECT
    id,
    driver_id,
    requested_at,
    fare_paise,
    ROW_NUMBER() OVER (
      PARTITION BY driver_id
      ORDER BY requested_at, id
    ) AS rn,
    LAST_VALUE(fare_paise) OVER (
      PARTITION BY driver_id
      ORDER BY requested_at, id
      ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
    ) AS final_fare
  FROM trips
)
SELECT id, driver_id, requested_at, fare_paise, final_fare
FROM measured
WHERE rn <= 2
ORDER BY driver_id, rn;`,
        },
        {
          type: "table",
          headers: ["Bug", "Correction"],
          rows: [
            ["Window alias used in WHERE", "Filter from an outer query block"],
            ["Rows numbered across all drivers", "Partition by `driver_id`"],
            ["Tied timestamps have unspecified sequence", "Add unique `id` to chronological order"],
            ["LAST_VALUE uses current frame endpoint", "Specify the whole-partition frame"],
            ["Unstable presentation within driver", "Order outer result by the computed sequence"],
          ],
        },
      ],
    },
    {
      title: "A Compact Decision Guide",
      blocks: [
        {
          type: "table",
          headers: ["If the question says...", "Consider...", "Check..."],
          rows: [
            ["Every row needs a unique position", "`ROW_NUMBER()`", "Unique, deterministic final order key"],
            ["Equal values share a competition rank", "`RANK()`", "Which expressions define a tie"],
            ["Equal values share rank without gaps", "`DENSE_RANK()`", "Whether rank is over all rows or a filtered population"],
            ["Top N rows per group", "`ROW_NUMBER` plus outer filter", "Whether ties should all be kept instead"],
            ["Top N distinct values", "`DENSE_RANK` plus outer filter", "Peer definition"],
            ["Previous/next observation", "`LAG` / `LEAD`", "Partition, tie order, missing-row and NULL policy"],
            ["Running value by physical event", "`ROWS UNBOUNDED PRECEDING`", "Unique sequence and frame start"],
            ["All equal order values enter together", "`RANGE`", "Peer semantics and supported order/frame syntax"],
            ["Approximate equal-count cohorts", "`NTILE(n)`", "Ties can cross bucket boundaries"],
            ["Final value for every partition row", "`LAST_VALUE` with full frame", "NULL value versus absent row"],
            ["Moving N observations", "Bounded `ROWS` frame", "Short frames at partition edges"],
            ["Moving calendar period", "Temporal range or calendar-grain relation", "Missing dates and zero-fill policy"],
          ],
        },
        {
          type: "paragraph",
          text: "The decision guide is a starting point, not a substitution for checking the exact result. The " +
            "strongest review habit is to write one sentence for the population, one for the partition, one for " +
            "the order and tie policy, and one for the frame. If those sentences are clear, the SQL usually is too.",
        },
        {
          type: "callout",
          tone: "tip",
          title: "The four-question review",
          text: "Which rows compete? Which rows are in the same partition? What defines sequence and ties? Which rows are in the frame for this row?",
        },
      ],
    },
    {
      title: "Summary",
      blocks: [
        {
          type: "paragraph",
          text: "Window functions preserve detail while adding context from related rows. The core syntax is `OVER`, " +
            "with an optional partition, order, and frame. Ranking functions differ in their treatment of ties; " +
            "offset functions need a deterministic sequence and partition; aggregate and value functions depend " +
            "on frames. The default ordered `RANGE` frame is peer-aware, while `ROWS` counts physical positions. " +
            "A query block boundary is how MySQL filters a window result.",
        },
        {
          type: "paragraph",
          text: "For correctness, define the input grain, eligibility filters, tie policy, NULL semantics, frame " +
            "and final output order. For performance, measure actual plans on representative row counts and " +
            "partition distributions, use indexes only when they serve a workload, and distinguish sort cost " +
            "from elapsed-time noise. In Java, map window outputs like any other result column and preserve SQL " +
            "NULLs intentionally.",
        },
        {
          type: "qa",
          items: [
            {
              question: "What is the shortest accurate definition of a window function?",
              answer: "A calculation across a related set of rows that returns a value for each input row instead of collapsing the set into one row.",
            },
            {
              question: "What is the most important difference between ROWS and RANGE?",
              answer: "`ROWS` uses row positions; `RANGE` uses ordering values and peer groups.",
            },
            {
              question: "What is the safe MySQL pattern for filtering a rank?",
              answer: "Compute the rank in an inner query or CTE and filter its alias in the outer query.",
            },
            {
              question: "What should be measured before calling a window query fast?",
              answer: "The exact query, MySQL version, input and partition sizes, indexes, actual plan, cache state, and repeatable elapsed-time range.",
            },
          ],
        },
      ],
    },
  ],
};
