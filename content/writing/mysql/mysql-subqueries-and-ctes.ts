import type { Lesson } from "../types";

export const mysqlSubqueriesAndCtes: Lesson = {
  slug: "mysql-subqueries-and-ctes",
  date: "2026-11-16",
  title: "Subqueries, EXISTS and CTEs",
  description:
    "Subqueries and common table expressions in MySQL 8.0.45, run and measured on 20,000 drivers, 100,000 riders and 500,000 trips: scalar, row and table subqueries with errors 1242 and 1248, a correlated subquery in SELECT that ran 4,035 times per dashboard (0.42 to 0.68 s with an index, about 1.16 s per driver without one), a correlated subquery in WHERE that ran 450,438 times and took 24 to 34 s against 1.5 to 3.8 s for a derived-table join and 1.7 to 3.1 s after subquery_to_derived rewrote it, IN and EXISTS turned into the same semi join, each of the five semi join strategies forced with hints (FirstMatch 827 to 1,064 ms, Materialization 126 to 128 ms, DuplicateWeedout 138 to 153 ms, LooseScan 132 to 136 ms, table pullout as a plain join) and the optimizer trace that costed them, IN-to-EXISTS at 1,366 ms with the switches off, NOT EXISTS as a Nested loop antijoin while NOT IN on a nullable column stays a subquery and one phone-only opt-out row shrank a re-engagement audience from 29,568 riders to 0, derived tables merged or materialized and derived_condition_pushdown (0.12 to 0.26 ms on, 124 to 130 ms off), LATERAL for the latest trips per driver, a CTE used twice and built once (0.43 to 0.48 s against 0.71 to 0.73 s for two derived tables), a wrong ORDER BY ... LIMIT result from a twice-referenced CTE on 8.0.45, recursive CTEs for an 11-hop driver referral chain, a referral forest 17 levels deep, a zero-filled calendar report and error 3636 after 1,001 iterations, a referral cycle caught with a visited path, error 1093 on a self-referencing DELETE and the derived-table workaround (which first deleted a legitimate split payment), dynamic IN lists from JDBC against JSON_TABLE and a temporary table (113 against 171 ms for 10,000 ids, a silent fallback past 65,535 placeholders and error 1390), and a driver dashboard that hit ERROR 3024 after examining 44,361,226 rows because an archive table built with CREATE TABLE ... AS SELECT had no indexes.",
  tags: ["MySQL", "SQL", "Subqueries", "CTE", "Query Optimisation"],
  sections: [
    {
      title: "What Subqueries, EXISTS and CTEs Are",
      blocks: [
        {
          type: "paragraph",
          text: "The previous lesson, GROUP BY, HAVING and Aggregate Functions, kept reaching for a query inside a query: a derived table to pre-aggregate trips before joining payments, a `MAX` per driver joined back to find the latest trip, a `NOT EXISTS` that took 33.6 seconds. This lesson is about those inner queries themselves: what kinds there are, what MySQL 8.0 actually does with each one before running it, and when the way you wrote it changes the cost by a factor of ten or the answer from 29,568 rows to 0.",
        },
        {
          type: "paragraph",
          text: "A **subquery** is a `SELECT` inside another statement. It can return one value (a **scalar subquery**, usable anywhere an expression is), one row of several columns (a **row subquery**, compared with `(a, b) = (...)`), or a whole table (a **table subquery**: after `IN`, `EXISTS`, `ANY`/`ALL`, or in `FROM`, where it's called a **derived table**). A subquery is **correlated** when it refers to a column of the outer query (`WHERE t.driver_id = d.id`), so in principle it has to be evaluated once per outer row; a **non-correlated** one could be run once. `EXISTS (subquery)` is true when the subquery returns at least one row. A **CTE** (common table expression) is a named subquery defined up front with `WITH name AS (...)` and then used like a table; a **recursive CTE** (`WITH RECURSIVE`) refers to itself, which is how SQL walks a referral chain or generates a list of dates.",
        },
        {
          type: "paragraph",
          text: "The way you write these is only a starting point for MySQL. Since 5.6 the optimizer rewrites `IN (SELECT ...)` into a **semi join** and picks one of five execution strategies; since 8.0.16 `EXISTS` gets the same treatment, and since 8.0.17 `NOT EXISTS` becomes an **anti join**. Simple derived tables are **merged** into the outer query, others are **materialized** into a temporary table. Correlated scalar subqueries in `SELECT` and `WHERE` usually aren't rewritten at all, and that's where queries that were fine on 50,000 rows time out on 500,000. Joins: INNER, LEFT, Self and Anti Joins showed the anti join and the `NOT IN` trap on eight trips; here I go deeper on the subquery side: every strategy forced and timed, the optimizer trace that chooses between them, `EXPLAIN ANALYZE` for each, derived tables and `LATERAL`, CTEs and recursion limits, `UPDATE`/`DELETE` with subqueries and error 1093, and how a Java service should pass a list of ids. The next lesson, Window Functions: ROW_NUMBER, RANK, LAG and Running Totals, replaces several of the self-referencing subqueries here with a single pass over sorted rows.",
        },
      ],
    },
    {
      title: "Where It Came From",
      blocks: [
        {
          type: "paragraph",
          text: "Subqueries were in SQL from the start (the \"structured\" in SQL is the nesting of queries), but MySQL didn't support them at all until 4.1. For years after that, `WHERE id IN (SELECT ...)` had a bad reputation in MySQL specifically: the server rewrote it into a correlated `EXISTS` and ran it once per outer row, so the advice was \"always rewrite subqueries as joins\". That advice is mostly obsolete since 5.6, and the measurements below show when it still holds.",
        },
        {
          type: "table",
          headers: ["Version", "Change", "Why it matters here"],
          rows: [
            ["MySQL 4.1 (2004)", "Subqueries, derived tables", "Before this, every subquery had to be written as a join"],
            ["MySQL 5.0 to 5.5", "`IN (SELECT ...)` executed as a correlated `EXISTS` (`DEPENDENT SUBQUERY`)", "The origin of \"subqueries are slow in MySQL\""],
            ["MySQL 5.6 (2013)", "Semi join strategies: table pullout, FirstMatch, LooseScan, Materialization, DuplicateWeedout; subquery materialization; derived tables get automatic indexes", "`IN` became as fast as a join in most cases"],
            ["MySQL 5.7 (2015)", "Derived tables and views merged into the outer query (`derived_merge`); optimizer hints", "`NO_MERGE`, `SEMIJOIN(...)` hints used below"],
            ["MySQL 8.0.1 / 8.0.11 GA (2018)", "`WITH` and `WITH RECURSIVE` CTEs, window functions, `cte_max_recursion_depth`", "The CTE half of this lesson"],
            ["MySQL 8.0.4", "`JSON_TABLE`", "Turning one JSON parameter into rows, for id lists from Java"],
            ["MySQL 8.0.14", "`LATERAL` derived tables", "A derived table that can see the row to its left"],
            ["MySQL 8.0.16 / 8.0.17", "`EXISTS` converted to semi join; `NOT EXISTS` and `NOT IN` to anti join", "`Nested loop antijoin` in the plans below"],
            ["MySQL 8.0.18", "`EXPLAIN ANALYZE`, hash join", "Every timing in this lesson"],
            ["MySQL 8.0.19", "`LIMIT` allowed in the recursive part of a CTE", "A loop guard that doesn't need a counter"],
            ["MySQL 8.0.21", "`subquery_to_derived` optimizer switch (off by default)", "Rewrites a correlated scalar subquery into a grouped derived table"],
            ["MySQL 8.0.22", "`derived_condition_pushdown`", "Outer `WHERE` pushed into a materialized derived table"],
          ],
        },
        {
          type: "paragraph",
          text: "Everything here ran on MySQL 8.0.45 in Docker. The semi join code is shared lineage with MariaDB (which shipped it in 5.3), so the strategy names match there, but I only ran 8.0.",
        },
      ],
    },
    {
      title: "A Real-Life Analogy",
      blocks: [
        {
          type: "paragraph",
          text: "An operations manager at a ride-hailing company has to answer questions about drivers, using a filing room of trip sheets.",
        },
        {
          type: "list",
          items: [
            "**A correlated subquery is walking to the filing room once per driver.** \"For each of the 4,035 Pune drivers, go and count their October trips.\" If the trip sheets are filed by driver (an index), each walk is short. If they're in one pile in date order, each walk is a search of all 500,000 sheets, and the manager never finishes.",
            "**A derived table or CTE is making one summary sheet first.** Go to the filing room once, write each driver's count on one page, and then read the page for every driver. That's one long trip instead of thousands of short ones; whether it's faster depends on how short the short ones were.",
            "**A semi join is a checklist: \"has this driver done at least one trip over 449 rupees?\"** You can check each driver's folder until the first hit (FirstMatch), make a list of every driver who appears on such a sheet and tick against it (Materialization), or go through the sheets and cross off drivers already ticked (DuplicateWeedout). Same answer, different walking.",
            "**`NOT IN` with a `NULL` is a blank line on the opt-out list.** \"Call every inactive rider who isn't on this list.\" One line says only \"someone called\": the manager can't be sure any given rider isn't that someone, and strict SQL logic says: call nobody.",
            "**A recursive CTE is following referral slips**: start with one driver, read who referred them, fetch that driver's slip, and repeat until a slip says \"nobody\". `cte_max_recursion_depth` is the rule \"stop after 1,000 slips\", which saves you when two slips point at each other.",
          ],
        },
        {
          type: "paragraph",
          text: "Where it breaks down: a human manager decides the walking strategy once. MySQL's optimizer re-decides on every execution from cost estimates, so the same query can switch from FirstMatch to Materialization when the statistics or the buffer pool change, and the strategy you'd pick by reading the SQL is often not the one that runs.",
        },
      ],
    },
    {
      title: "The Technical Picture",
      blocks: [
        {
          type: "image",
          src: "/images/mysql/mysql-subqueries-and-ctes-strategies.svg",
          alt: "A diagram of what MySQL 8.0.45 does with a subquery, measured on big_drivers (20,000 rows) and big_trips (500,000 rows). Top row: an IN (SELECT) or EXISTS subquery that is in WHERE or ON, AND-ed, with no GROUP BY, aggregate or LIMIT, is transformed into a semi join (the optimizer trace says from IN (SELECT) to semijoin), and the optimizer then picks one of five strategies by cost. Middle row, five boxes. Table pullout: when the subquery table is unique on the join key it becomes a plain join, shown as two SIMPLE rows with eq_ref. FirstMatch: for each driver dive into idx_driver and stop at the first matching trip, Nested loop semijoin with Extra FirstMatch(d); with a fare filter that is 20,000 dives reading 23.8 rows each, 827 to 1,064 ms, and 76 to 113 ms without the filter. LooseScan: walk idx_driver in order taking one entry per distinct driver_id, Remove duplicates from input sorted on idx_driver, 132 to 136 ms when forced on the any-trip query. Materialization: run the subquery once into a deduplicated temporary table, keeping 1,116 trips and 1,060 distinct drivers, then look it up; 126 to 128 ms, chosen by the optimizer. DuplicateWeedout: run it as a normal join and drop repeated driver rows with a temporary table, Start temporary and End temporary in EXPLAIN, 1,097 joined rows with 37 duplicates removed, 138 to 153 ms when forced. Bottom row, four boxes. NOT EXISTS becomes a Nested loop antijoin, but NOT IN on a nullable column stays a subquery and one NULL makes every row unknown: a campaign audience fell from 29,568 riders to 0 after one NULL opt-out row. Correlated subqueries in SELECT or WHERE run once per outer row (loops=450438): the fare-above-driver-average query took 24 to 34 s correlated and 1.5 to 3.8 s as a derived join, and a dashboard without an index hit ERROR 3024 after 30 s and 44,361,226 rows examined. Derived tables: simple ones are merged into the outer query, ones with GROUP BY or LIMIT are materialized; pushing the outer WHERE inside took 0.12 to 0.26 ms instead of 124 to 130 ms; LATERAL derived tables may refer to earlier tables and are re-run per row. CTEs: a CTE used twice is built once (Materialize CTE daily if needed), 0.43 to 0.48 s against 0.71 to 0.73 s for two identical derived tables; recursive CTEs iterate until no new rows appear and fail with ERROR 3636 after 1001 iterations by default.",
          caption: "The SQL you write is an input to the optimizer. Most of the cost differences in this lesson come from which box a subquery ends up in.",
        },
        {
          type: "heading",
          text: "Kinds of subquery",
        },
        {
          type: "table",
          headers: ["Kind", "Returns", "Typical place", "Example"],
          rows: [
            ["Scalar", "One column, at most one row (none means `NULL`)", "`SELECT` list, `WHERE x = (...)`, `SET col = (...)`", "`(SELECT AVG(fare_paise) FROM trips)`"],
            ["Row", "One row, several columns", "`WHERE (a, b) = (...)`", "`(rider_id, driver_id) = (SELECT rider_id, driver_id ...)`"],
            ["Table", "Any number of rows and columns", "`IN`, `NOT IN`, `EXISTS`, `ANY`, `ALL`", "`driver_id IN (SELECT id FROM drivers WHERE ...)`"],
            ["Derived table", "A table with an alias", "`FROM (...) AS x`, `JOIN (...) AS x`", "`JOIN (SELECT driver_id, SUM(...) ... GROUP BY driver_id) a`"],
            ["`LATERAL` derived table (8.0.14)", "A table per outer row", "`JOIN LATERAL (...) AS x ON TRUE`", "Latest three trips of each driver"],
            ["CTE", "A named table for one statement", "`WITH x AS (...) SELECT ...`", "Daily revenue used twice"],
            ["Recursive CTE", "Rows built iteratively", "`WITH RECURSIVE x AS (anchor UNION ALL step)`", "Referral chains, calendars"],
          ],
        },
        {
          type: "heading",
          text: "What MySQL 8.0 does with each",
        },
        {
          type: "table",
          headers: ["You write", "MySQL usually runs it as", "What you see in EXPLAIN", "Correlated per row?"],
          rows: [
            ["`x IN (SELECT ...)` in `WHERE`", "Semi join: pullout, FirstMatch, LooseScan, Materialization or DuplicateWeedout", "`SIMPLE`/`MATERIALIZED`, `FirstMatch(d)`, `LooseScan`, `Start temporary`", "No"],
            ["`EXISTS (SELECT ...)` (8.0.16+)", "The same semi join", "Same as `IN`", "No"],
            ["`NOT EXISTS`, `NOT IN` on `NOT NULL` columns (8.0.17+)", "Anti join", "`Nested loop antijoin`, `Not exists`", "No"],
            ["`NOT IN` on a nullable column", "Subquery, materialized once, `... is false`", "`SUBQUERY`, `<in_optimizer>`", "Probed per row"],
            ["Scalar subquery in `SELECT`/`WHERE`, correlated", "Dependent subquery (unless `subquery_to_derived=on`)", "`DEPENDENT SUBQUERY`, `loops=` outer rows", "Yes"],
            ["Scalar subquery, not correlated", "Run once and cached", "`SUBQUERY`, `run only once`", "No"],
            ["Derived table without aggregation/`LIMIT`/`DISTINCT`/`UNION`", "Merged into the outer query", "Nothing: just the base table", "No"],
            ["Derived table with `GROUP BY`, `LIMIT`, ...", "Materialized, with an automatic index", "`<derived2>`, `<auto_key0>`, `Materialize`", "No (unless `LATERAL`)"],
            ["CTE referenced once / twice", "Merged or materialized / materialized once", "`Materialize CTE x if needed`", "No"],
          ],
        },
      ],
    },
    {
      title: "Internal Working",
      blocks: [
        {
          type: "paragraph",
          text: "All the measurements use one database of my own, `mysql_subqueries_and_ctes`, with the small tables from Joins: INNER, LEFT, Self and Anti Joins (6 riders, 5 drivers, 8 trips, 7 payments, the same names) copied in for readable examples, and three big tables generated with a recursive CTE. `CRC32(i)` gives deterministic pseudo-random values, so every run builds the same data.",
        },
        {
          type: "code",
          language: "sql",
          title: "setup.sql (big tables)",
          code: `CREATE TABLE big_drivers (
  id INT PRIMARY KEY, name VARCHAR(40) NOT NULL, city VARCHAR(30) NOT NULL,
  vehicle VARCHAR(12) NOT NULL, referred_by INT NULL
);
CREATE TABLE big_riders (
  id INT PRIMARY KEY, name VARCHAR(40) NOT NULL, city VARCHAR(30) NOT NULL, signed_up DATE NOT NULL
);
CREATE TABLE big_trips (
  id INT PRIMARY KEY, rider_id INT NOT NULL, driver_id INT NULL, status VARCHAR(12) NOT NULL,
  requested_at DATETIME NOT NULL, fare_paise INT NOT NULL
);
SET SESSION cte_max_recursion_depth = 1000000;
INSERT INTO big_drivers
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i < 20000)
SELECT i, CONCAT('driver-', i),
       ELT(1 + CRC32(i) % 5, 'Kolkata','Bengaluru','Pune','Mumbai','Delhi'),
       ELT(1 + CRC32(i*3) % 4, 'sedan','hatchback','auto','bike'),
       IF(i <= 100, NULL, 1 + CRC32(i*7) % (i-1))        -- referred by an earlier driver
FROM n;
INSERT INTO big_riders
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i < 100000)
SELECT i, CONCAT('rider-', i), ELT(1 + CRC32(i) % 5, 'Kolkata','Bengaluru','Pune','Mumbai','Delhi'),
       DATE '2025-01-01' + INTERVAL (CRC32(i*5) % 600) DAY
FROM n;
INSERT INTO big_trips
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i < 500000)
SELECT i,
       1 + CRC32(i) % 80000,                                       -- riders 80,001..100,000 never ride
       IF(CRC32(i*11) % 50 = 0, NULL, 1 + CRC32(i*13) % 20000),    -- 2% have no driver
       IF(CRC32(i*17) % 10 = 0, 'cancelled', 'completed'),
       TIMESTAMP '2026-08-01 00:00:00' + INTERVAL (CRC32(i*19) % (92*86400)) SECOND,
       5000 + CRC32(i*23) % 40000
FROM n;
UPDATE big_trips SET fare_paise = 0 WHERE status = 'cancelled';
ALTER TABLE big_trips ADD INDEX idx_driver (driver_id), ADD INDEX idx_rider (rider_id);
ANALYZE TABLE big_drivers, big_riders, big_trips;
SELECT COUNT(*), COUNT(driver_id), SUM(status='cancelled'), COUNT(DISTINCT rider_id),
       MIN(requested_at), MAX(requested_at) FROM big_trips;`,
        },
        {
          type: "output",
          text: `+----------+------------------+-------------------------+--------------------------+---------------------+---------------------+
| COUNT(*) | COUNT(driver_id) | SUM(status='cancelled') | COUNT(DISTINCT rider_id) | MIN(requested_at)   | MAX(requested_at)   |
+----------+------------------+-------------------------+--------------------------+---------------------+---------------------+
|   500000 |           490093 |                   49562 |                    79843 | 2026-08-01 00:00:31 | 2026-10-31 23:59:51 |
+----------+------------------+-------------------------+--------------------------+---------------------+---------------------+`,
        },
        {
          type: "paragraph",
          text: "The whole load took about 7 seconds. Each city has about 4,000 drivers (Pune has 4,035), each driver about 25 trips. Buffer pool: 256 MB, so all of it fits in memory and the timings below are CPU and B-tree work, not disk reads. Other agents were running queries on the same server and machine while I measured, so I ran everything at least twice and quote ranges.",
        },
        {
          type: "heading",
          text: "Step 1: the rewrite, visible in SHOW WARNINGS",
        },
        {
          type: "paragraph",
          text: "After `EXPLAIN`, `SHOW WARNINGS` prints note 1003: the query as the optimizer rewrote it. The simplest rewrite is **table pullout**: the subquery selects `big_drivers.id`, the primary key, so each trip can match at most one driver, duplicates are impossible, and the subquery table can be pulled into the outer `FROM` as an ordinary join.",
        },
        {
          type: "code",
          language: "sql",
          title: "pullout.sql",
          code: `EXPLAIN SELECT COUNT(*) FROM big_trips
WHERE driver_id IN (SELECT id FROM big_drivers WHERE city = 'Pune');
SHOW WARNINGS;`,
        },
        {
          type: "output",
          text: `+----+-------------+-------------+------------+------+---------------+------------+---------+------------------------------------------+-------+----------+-------------+
| id | select_type | table       | partitions | type | possible_keys | key        | key_len | ref                                      | rows  | filtered | Extra       |
+----+-------------+-------------+------------+------+---------------+------------+---------+------------------------------------------+-------+----------+-------------+
|  1 | SIMPLE      | big_drivers | NULL       | ALL  | PRIMARY       | NULL       | NULL    | NULL                                     | 20336 |    10.00 | Using where |
|  1 | SIMPLE      | big_trips   | NULL       | ref  | idx_driver    | idx_driver | 5       | mysql_subqueries_and_ctes.big_drivers.id |    25 |   100.00 | Using index |
+----+-------------+-------------+------------+------+---------------+------------+---------+------------------------------------------+-------+----------+-------------+

Note  1003  /* select#1 */ select count(0) AS \`COUNT(*)\` from \`mysql_subqueries_and_ctes\`.\`big_drivers\` join \`mysql_subqueries_and_ctes\`.\`big_trips\` where ((\`mysql_subqueries_and_ctes\`.\`big_trips\`.\`driver_id\` = \`mysql_subqueries_and_ctes\`.\`big_drivers\`.\`id\`) and (\`mysql_subqueries_and_ctes\`.\`big_drivers\`.\`city\` = 'Pune'))`,
        },
        {
          type: "list",
          items: [
            "**Both rows have `select_type` `SIMPLE` and `id` 1**: there's no subquery left. The rewritten text is a plain `join` with the `IN` condition turned into `driver_id = id`.",
            "**Pulling the table out let the optimizer reorder it.** I wrote trips first; MySQL drives from the 4,035 Pune drivers and looks up their trips in `idx_driver`. That join order isn't available to a subquery that runs \"inside\" the outer table.",
            "Before I added `idx_driver`, the same pullout produced the opposite order: a full scan of `big_trips` with an `eq_ref` lookup on `big_drivers.PRIMARY` per trip. The rewrite is the same; the join order is a separate, cost-based decision.",
          ],
        },
        {
          type: "heading",
          text: "Step 2: the decision, visible in the optimizer trace",
        },
        {
          type: "paragraph",
          text: "When the subquery table isn't unique on the join column, duplicates are possible (a driver with three expensive trips must still be counted once), so MySQL keeps a **semi join** and has to choose how to remove the duplicates. The optimizer trace records the choice. It's per session: turn it on, run the query, read `information_schema.OPTIMIZER_TRACE`.",
        },
        {
          type: "code",
          language: "sql",
          title: "trace.sql",
          code: `SET optimizer_trace = 'enabled=on', optimizer_trace_max_mem_size = 4000000;
SELECT COUNT(*) FROM big_drivers d
WHERE d.id IN (SELECT driver_id FROM big_trips WHERE fare_paise > 44900);
SELECT TRACE FROM information_schema.OPTIMIZER_TRACE;`,
        },
        {
          type: "output",
          text: `            "transformation": {
              "select#": 2,
              "from": "IN (SELECT)",
              "to": "semijoin",
              "chosen": true,
              "transformation_to_semi_join": {
                "subquery_predicate": "\`d\`.\`id\` in (/* select#2 */ select \`big_trips\`.\`driver_id\` from \`big_trips\` where (\`big_trips\`.\`fare_paise\` > 44900))",
                "embedded in": "WHERE",
                "semi-join condition": "((\`big_trips\`.\`fare_paise\` > 44900) and (\`d\`.\`id\` = \`big_trips\`.\`driver_id\`))",
                "decorrelated_predicates": [
                  { "outer": "\`d\`.\`id\`", "inner": "\`big_trips\`.\`driver_id\`" }
                ]
              }
            }
            ...
            "expanded_query": "/* select#1 */ select count(0) AS \`COUNT(*)\` from \`big_drivers\` \`d\` semi join (\`big_trips\`) where ((\`big_trips\`.\`fare_paise\` > 44900) and (\`d\`.\`id\` = \`big_trips\`.\`driver_id\`))"
            ...
            "pulled_out_semijoin_tables": [ ]
            ...
                    "semijoin_strategy_choice": [
                      { "strategy": "FirstMatch",        "cost": 180324,  "rows": 20336, "chosen": true },
                      { "strategy": "MaterializeLookup", "cost": 70997.1, "rows": 20336, "duplicate_tables_left": false, "chosen": true },
                      { "strategy": "DuplicatesWeedout", "cost": 199335,  "rows": 20336, "duplicate_tables_left": false, "chosen": false }
                    ]
            ...
                "final_semijoin_strategy": "MaterializeLookup"`,
        },
        {
          type: "list",
          items: [
            "**`\"from\": \"IN (SELECT)\", \"to\": \"semijoin\"`** is the transformation itself, done once at prepare time. `decorrelated_predicates` shows the `IN` turned into the equality `d.id = big_trips.driver_id`, which is what lets it behave like a join.",
            "**`pulled_out_semijoin_tables` is empty**: `driver_id` isn't unique in `big_trips`, so table pullout isn't possible.",
            "**Three strategies were costed for the order drivers-then-trips.** Each later candidate is marked `chosen: true` if it beats the best so far, so `FirstMatch` was chosen first (180,324), then replaced by `MaterializeLookup` (70,997), and `DuplicatesWeedout` (199,335) lost. For the order trips-then-drivers the trace also costed LooseScan and MaterializeScan, and that whole plan was `pruned_by_cost`.",
            "**`final_semijoin_strategy: MaterializeLookup`**: build a deduplicated temporary table of the matching `driver_id`s and look each driver up in it. The measured times below agree with this choice.",
          ],
        },
        {
          type: "heading",
          text: "Step 3: the switches",
        },
        {
          type: "paragraph",
          text: "Every rewrite has a flag in `optimizer_switch`. The defaults on 8.0.45 (from `SELECT @@optimizer_switch`, the subquery-related flags only):",
        },
        {
          type: "table",
          headers: ["Flag", "Default", "Controls"],
          rows: [
            ["`semijoin`", "on", "Turning `IN`/`EXISTS` into a semi join, and `NOT IN`/`NOT EXISTS` into an anti join"],
            ["`firstmatch`, `loosescan`, `duplicateweedout`", "on", "Each semi join strategy individually"],
            ["`materialization`", "on", "Semi join materialization **and** non-semi-join subquery materialization"],
            ["`subquery_materialization_cost_based`", "on", "Choose between materialization and IN-to-EXISTS by cost (off: always materialize)"],
            ["`derived_merge`", "on", "Merging derived tables, views and CTEs into the outer query"],
            ["`derived_condition_pushdown`", "on", "Pushing outer `WHERE` conditions into materialized derived tables (8.0.22)"],
            ["`subquery_to_derived`", "**off**", "Rewriting scalar and some `IN`/`EXISTS` subqueries into derived tables (8.0.21)"],
          ],
        },
        {
          type: "paragraph",
          text: "Turning off both `semijoin` and `materialization` shows what MySQL did before 5.6, the plan behind the old \"subqueries are slow\" reputation (session setting, so nothing else on the server is affected):",
        },
        {
          type: "code",
          language: "sql",
          title: "in_to_exists.sql",
          code: `SET SESSION optimizer_switch = 'semijoin=off,materialization=off';
EXPLAIN SELECT COUNT(*) FROM big_drivers d
WHERE d.id IN (SELECT driver_id FROM big_trips WHERE fare_paise > 44900);
SHOW WARNINGS;
EXPLAIN ANALYZE SELECT COUNT(*) FROM big_drivers d
WHERE d.id IN (SELECT driver_id FROM big_trips WHERE fare_paise > 44900);`,
        },
        {
          type: "output",
          text: `+----+--------------------+-----------+------------+----------------+---------------+------------+---------+------+-------+----------+--------------------------+
| id | select_type        | table     | partitions | type           | possible_keys | key        | key_len | ref  | rows  | filtered | Extra                    |
+----+--------------------+-----------+------------+----------------+---------------+------------+---------+------+-------+----------+--------------------------+
|  1 | PRIMARY            | d         | NULL       | index          | NULL          | PRIMARY    | 4       | NULL | 20336 |   100.00 | Using where; Using index |
|  2 | DEPENDENT SUBQUERY | big_trips | NULL       | index_subquery | idx_driver    | idx_driver | 5       | func |    25 |    33.33 | Using where              |
+----+--------------------+-----------+------------+----------------+---------------+------------+---------+------+-------+----------+--------------------------+

Note  1003  /* select#1 */ select count(0) AS \`COUNT(*)\` from \`mysql_subqueries_and_ctes\`.\`big_drivers\` \`d\` where <in_optimizer>(\`mysql_subqueries_and_ctes\`.\`d\`.\`id\`,<exists>(<index_lookup>(<cache>(\`mysql_subqueries_and_ctes\`.\`d\`.\`id\`) in big_trips on idx_driver where (\`mysql_subqueries_and_ctes\`.\`big_trips\`.\`fare_paise\` > 44900))))

-> Aggregate: count(0)  (cost=4091 rows=1) (actual time=1366..1366 rows=1 loops=1)
    -> Filter: <in_optimizer>(d.id,<exists>(select #2))  (cost=2058 rows=20336) (actual time=7.45..1365 rows=1060 loops=1)
        -> Covering index scan on d using PRIMARY  (cost=2058 rows=20336) (actual time=0.482..5.52 rows=20000 loops=1)
        -> Select #2 (subquery in condition; dependent)
            -> Limit: 1 row(s)  (actual time=0.0676..0.0676 rows=0.053 loops=20000)
                -> Filter: (big_trips.fare_paise > 44900)  (actual time=0.0674..0.0674 rows=0.053 loops=20000)
                    -> Index lookup on big_trips using idx_driver (driver_id=<cache>(d.id))  (cost=25.9 rows=25) (actual time=0.0601..0.0659 rows=23.8 loops=20000)`,
        },
        {
          type: "list",
          items: [
            "**`<exists>(<index_lookup>(<cache>(d.id) ...))`** is the IN-to-EXISTS rewrite: the uncorrelated `IN` was made correlated on purpose, by pushing `driver_id = d.id` into the subquery so it can use `idx_driver`. `select_type` becomes `DEPENDENT SUBQUERY` and `type` `index_subquery`.",
            "**`loops=20000`** under `Select #2`: one execution per driver, each reading 23.8 index entries and their rows to check the fare, stopping at the first match (`Limit: 1 row(s)`). **1,366 ms**, against 126 to 128 ms for the Materialization plan the optimizer picks with the switches on (measured in the semi join section).",
            "This is still the plan for subqueries the semi join transformation can't handle (an `IN` inside an `OR`, a subquery with `GROUP BY` or `LIMIT`, an `IN` in the `SELECT` list), so recognising `DEPENDENT SUBQUERY` and `<exists>` in a plan is still worth it.",
          ],
        },
      ],
    },
    {
      title: "Scalar, Row and Table Subqueries",
      blocks: [
        {
          type: "paragraph",
          text: "On the small tables first, where the rows can be checked by eye. A **scalar subquery** must return at most one row of one column. If it returns no row, its value is `NULL`; if it returns two, the statement fails at run time, not at parse time.",
        },
        {
          type: "code",
          language: "sql",
          title: "scalar.sql",
          code: `-- scalar subquery in SELECT and WHERE
SELECT id, rider_id, fare_paise,
       fare_paise - (SELECT ROUND(AVG(fare_paise)) FROM trips WHERE status = 'completed') AS vs_avg
FROM trips WHERE status = 'completed' ORDER BY id;
SELECT name FROM drivers WHERE id = (SELECT driver_id FROM trips ORDER BY fare_paise DESC LIMIT 1);
-- scalar subquery that finds nothing -> NULL
SELECT (SELECT name FROM drivers WHERE city = 'Chennai') AS chennai_driver;
-- scalar subquery that finds two rows -> error
SELECT name, (SELECT id FROM trips WHERE trips.driver_id = drivers.id) AS trip_id FROM drivers;`,
        },
        {
          type: "output",
          text: `+-----+----------+------------+--------+
| id  | rider_id | fare_paise | vs_avg |
+-----+----------+------------+--------+
| 101 |        1 |      24000 |   4000 |
| 102 |        2 |      18000 |  -2000 |
| 103 |        1 |      31000 |  11000 |
| 104 |        3 |      15000 |  -5000 |
| 107 |        3 |      12000 |  -8000 |
+-----+----------+------------+--------+
5 rows in set (0.00 sec)

+--------+
| name   |
+--------+
| Sunita |
+--------+
1 row in set (0.00 sec)

+----------------+
| chennai_driver |
+----------------+
| NULL           |
+----------------+
1 row in set (0.00 sec)

ERROR 1242 (21000): Subquery returns more than 1 row`,
        },
        {
          type: "list",
          items: [
            "**The average (20,000 paise) is not correlated**, so it's computed once and reused for every row; `EXPLAIN` shows it as `SUBQUERY` and the tree says `run only once`.",
            "**`ORDER BY ... LIMIT 1` makes a scalar subquery safe** from error 1242 by construction. Without the `LIMIT`, it depends on the data.",
            "**Error 1242 depends on data, not on the SQL.** The last query is fine for drivers with zero or one trip; Vikram has two, so the statement failed. On a test database with one trip per driver it passes; in production it fails the first time a driver has a second trip. Aggregate it (`MAX(id)`, `COUNT(*)`) or add `LIMIT 1` with an `ORDER BY` that says which row you mean.",
          ],
        },
        {
          type: "paragraph",
          text: "A **row subquery** compares several columns at once, and a **table subquery** in `FROM` is a derived table. MySQL insists on an alias for every derived table:",
        },
        {
          type: "code",
          language: "sql",
          title: "row.sql",
          code: `-- row subquery: compare two columns at once
SELECT id, rider_id, driver_id, fare_paise FROM trips
WHERE (rider_id, driver_id) = (SELECT rider_id, driver_id FROM trips WHERE id = 101);
-- row constructor with IN: pairs
SELECT id, rider_id, driver_id FROM trips
WHERE (rider_id, driver_id) IN (SELECT rider_id, driver_id FROM trips WHERE status = 'cancelled');
-- table subquery (derived table): per-driver totals, then filter on the total
SELECT d.name, t.trips, t.earned_paise
FROM drivers d
JOIN (SELECT driver_id, COUNT(*) AS trips, SUM(fare_paise) AS earned_paise
      FROM trips WHERE status = 'completed' GROUP BY driver_id) AS t ON t.driver_id = d.id
WHERE t.earned_paise > 20000
ORDER BY t.earned_paise DESC;
-- derived table without an alias
SELECT * FROM (SELECT 1);`,
        },
        {
          type: "output",
          text: `+-----+----------+-----------+------------+
| id  | rider_id | driver_id | fare_paise |
+-----+----------+-----------+------------+
| 101 |        1 |         1 |      24000 |
+-----+----------+-----------+------------+
1 row in set (0.00 sec)

+-----+----------+-----------+
| id  | rider_id | driver_id |
+-----+----------+-----------+
| 105 |        4 |         3 |
| 108 |        4 |         5 |
+-----+----------+-----------+
2 rows in set (0.00 sec)

+--------+-------+--------------+
| name   | trips | earned_paise |
+--------+-------+--------------+
| Vikram |     2 |        42000 |
| Sunita |     1 |        31000 |
| Arjun  |     2 |        27000 |
+--------+-------+--------------+
3 rows in set (0.00 sec)

ERROR 1248 (42000): Every derived table must have its own alias`,
        },
        {
          type: "list",
          items: [
            "**Three trips are cancelled (105, 106, 108), but only two came back.** Trip 106 is `(2, NULL)`: Ravi's request no driver accepted. `(2, NULL) = (2, NULL)` is not true, it's `NULL`, because a row comparison is `rider_id = rider_id AND driver_id = driver_id` and `NULL = NULL` is unknown. So 106 doesn't even match itself. The same three-valued logic is behind the `NOT IN` trap later.",
            "**The derived table answers a question `WHERE` alone can't**: filter on a per-driver total. `HAVING` would do it too, as GROUP BY, HAVING and Aggregate Functions showed; the derived table is the form that also works when the total has to be joined to something else.",
            "**Error 1248 is purely syntactic**: `FROM (SELECT 1) AS x` works.",
          ],
        },
      ],
    },
    {
      title: "Correlated Subqueries and What They Cost per Row",
      blocks: [
        {
          type: "paragraph",
          text: "A correlated subquery in `SELECT` or `WHERE` is normally not rewritten: it runs once per outer row. Its total cost is therefore **(outer rows) x (cost of one execution)**, and both factors grow with the data. The driver dashboard for operations shows, for every driver in a city, completed trips and earnings since 1 October and the time of their last trip. The natural first version has three correlated scalar subqueries:",
        },
        {
          type: "code",
          language: "sql",
          title: "dashboard_correlated.sql",
          code: `EXPLAIN ANALYZE
SELECT d.id, d.name,
  (SELECT COUNT(*) FROM big_trips t WHERE t.driver_id = d.id AND t.status = 'completed' AND t.requested_at >= '2026-10-01') AS trips_30d,
  (SELECT SUM(fare_paise) FROM big_trips t WHERE t.driver_id = d.id AND t.status = 'completed' AND t.requested_at >= '2026-10-01') AS earned_30d,
  (SELECT MAX(requested_at) FROM big_trips t WHERE t.driver_id = d.id) AS last_trip
FROM big_drivers d WHERE d.city = 'Pune';`,
        },
        {
          type: "output",
          text: `-> Filter: (d.city = 'Pune')  (cost=2058 rows=2034) (actual time=0.0809..48.4 rows=4035 loops=1)
    -> Table scan on d  (cost=2058 rows=20336) (actual time=0.078..45.5 rows=20000 loops=1)
-> Select #2 (subquery in projection; dependent)
    -> Aggregate: count(0)  (cost=6.43 rows=1) (actual time=0.115..0.115 rows=1 loops=4035)
        -> Filter: ((t.\`status\` = 'completed') and (t.requested_at >= TIMESTAMP'2026-10-01 00:00:00'))  (cost=6.34 rows=0.835) (actual time=0.103..0.114 rows=7.47 loops=4035)
            -> Index lookup on t using idx_driver (driver_id=d.id)  (cost=6.34 rows=25) (actual time=0.101..0.107 rows=24.6 loops=4035)
-> Select #3 (subquery in projection; dependent)
    -> Aggregate: sum(t.fare_paise)  (cost=6.43 rows=1) (actual time=0.0431..0.0432 rows=1 loops=4035)
        -> Filter: ((t.\`status\` = 'completed') and (t.requested_at >= TIMESTAMP'2026-10-01 00:00:00'))  (cost=6.34 rows=0.835) (actual time=0.0314..0.0417 rows=7.47 loops=4035)
            -> Index lookup on t using idx_driver (driver_id=d.id)  (cost=6.34 rows=25) (actual time=0.0299..0.0349 rows=24.6 loops=4035)
-> Select #4 (subquery in projection; dependent)
    -> Aggregate: max(t.requested_at)  (cost=11.3 rows=1) (actual time=0.0352..0.0352 rows=1 loops=4035)
        -> Index lookup on t using idx_driver (driver_id=d.id)  (cost=8.77 rows=25) (actual time=0.0277..0.0322 rows=24.6 loops=4035)`,
        },
        {
          type: "list",
          items: [
            "**`subquery in projection; dependent` with `loops=4035`**: each of the three subqueries ran once per Pune driver, 12,105 executions in all. The tree prints them as separate blocks after the main plan because they hang off the `SELECT` list, not off a join.",
            "**Each execution is an `idx_driver` lookup of 24.6 trips** followed by row reads for `status`, `requested_at` and `fare_paise` (not in the index). That's about 300,000 row reads for the page, and the three subqueries read the **same** 24.6 rows three times.",
            "**With the index, it's fine**: 0.42 to 0.68 s over five runs (one burst under load reached 2.65 s). Correlated doesn't mean slow; it means \"slow if one execution is slow\".",
          ],
        },
        {
          type: "paragraph",
          text: "So I made one execution slow: `IGNORE INDEX (idx_driver)` in each subquery, as if the index didn't exist, for only the first 10 Pune drivers:",
        },
        {
          type: "code",
          language: "sql",
          title: "dashboard_no_index.sql",
          code: `EXPLAIN ANALYZE
SELECT d.id, d.name,
  (SELECT COUNT(*) FROM big_trips t IGNORE INDEX (idx_driver) WHERE t.driver_id = d.id AND t.status = 'completed' AND t.requested_at >= '2026-10-01') AS trips_30d,
  (SELECT SUM(fare_paise) FROM big_trips t IGNORE INDEX (idx_driver) WHERE t.driver_id = d.id AND t.status = 'completed' AND t.requested_at >= '2026-10-01') AS earned_30d,
  (SELECT MAX(requested_at) FROM big_trips t IGNORE INDEX (idx_driver) WHERE t.driver_id = d.id) AS last_trip
FROM big_drivers d WHERE d.city = 'Pune' ORDER BY d.id LIMIT 10;`,
        },
        {
          type: "output",
          text: `-> Limit: 10 row(s)  (cost=0.912 rows=1) (actual time=0.0164..4.22 rows=10 loops=1)
    -> Filter: (d.city = 'Pune')  (cost=0.912 rows=1) (actual time=0.0161..4.22 rows=10 loops=1)
        -> Index scan on d using PRIMARY  (cost=0.912 rows=10) (actual time=0.0138..4.17 rows=34 loops=1)
-> Select #2 (subquery in projection; dependent)
    -> Aggregate: count(0)  (cost=48956 rows=1) (actual time=466..466 rows=1 loops=10)
        -> Filter: ((t.\`status\` = 'completed') and (t.driver_id = d.id) and (t.requested_at >= TIMESTAMP'2026-10-01 00:00:00'))  (cost=48790 rows=1662) (actual time=60.2..466 rows=7.2 loops=10)
            -> Table scan on t  (cost=48790 rows=498612) (actual time=1.13..360 rows=500000 loops=10)
-> Select #3 (subquery in projection; dependent)
    -> Aggregate: sum(t.fare_paise)  (cost=48956 rows=1) (actual time=519..519 rows=1 loops=10)
        -> Filter: ((t.\`status\` = 'completed') and (t.driver_id = d.id) and (t.requested_at >= TIMESTAMP'2026-10-01 00:00:00'))  (cost=48790 rows=1662) (actual time=80.8..519 rows=7.2 loops=10)
            -> Table scan on t  (cost=48790 rows=498612) (actual time=1.38..410 rows=500000 loops=10)
-> Select #4 (subquery in projection; dependent)
    -> Aggregate: max(t.requested_at)  (cost=10397 rows=1) (actual time=179..179 rows=1 loops=10)
        -> Filter: (t.driver_id = d.id)  (cost=5411 rows=49861) (actual time=13.8..179 rows=26 loops=10)
            -> Table scan on t  (cost=5411 rows=498612) (actual time=0.396..151 rows=500000 loops=10)`,
        },
        {
          type: "list",
          items: [
            "**`Table scan on t ... rows=500000 loops=10`, three times**: 15 million rows read to show 10 drivers. One driver costs 466 + 519 + 179 ms, about **1.16 seconds**.",
            "**The full page would be 4,035 x 1.16 s, about 78 minutes.** I didn't wait: with `SET SESSION max_execution_time = 30000` the full query failed with `ERROR 3024 (HY000): Query execution was interrupted, maximum statement execution time exceeded` after 30.08 s of wall time. The production section shows the same thing happening by accident.",
            "**The same report without correlation doesn't care about the index nearly as much.** Rewritten as a join to one grouped derived table (`LEFT JOIN (SELECT driver_id, SUM(...), MAX(...) FROM big_trips GROUP BY driver_id) a`), it read `big_trips` once: 0.58 to 0.74 s with `IGNORE INDEX`, 0.99 to 1.07 s with the index (where the optimizer chose to aggregate in `idx_driver` order, which costs a row lookup per trip). As a plain `LEFT JOIN big_trips ... GROUP BY d.id`: 0.40 to 0.94 s without the index, 0.29 to 0.32 s with it.",
          ],
        },
        {
          type: "heading",
          text: "A correlated subquery in WHERE, per trip",
        },
        {
          type: "paragraph",
          text: "In `SELECT` the outer row count is the number of drivers on the page. In `WHERE` it's the number of rows being filtered, which can be the whole table. \"Completed trips whose fare is above that driver's own average\":",
        },
        {
          type: "code",
          language: "sql",
          title: "above_avg.sql",
          code: `-- E: correlated
SELECT COUNT(*) FROM big_trips t
WHERE t.status = 'completed'
  AND t.fare_paise > (SELECT AVG(t2.fare_paise) FROM big_trips t2
                      WHERE t2.driver_id = t.driver_id AND t2.status = 'completed');
-- F: join to a derived table of averages
SELECT COUNT(*) FROM big_trips t
JOIN (SELECT driver_id, AVG(fare_paise) AS avg_fare FROM big_trips
      WHERE status = 'completed' GROUP BY driver_id) a ON a.driver_id = t.driver_id
WHERE t.status = 'completed' AND t.fare_paise > a.avg_fare;`,
        },
        {
          type: "output",
          text: `E: correlated
-> Aggregate: count(0)  (cost=55272 rows=1) (actual time=33912..33912 rows=1 loops=1)
    -> Filter: ((t.\`status\` = 'completed') and (t.fare_paise > (select #2)))  (cost=50286 rows=49861) (actual time=2.69..33874 rows=220687 loops=1)
        -> Table scan on t  (cost=50286 rows=498612) (actual time=0.382..251 rows=500000 loops=1)
        -> Select #2 (subquery in condition; dependent)
            -> Aggregate: avg(t2.fare_paise)  (cost=6.76 rows=1) (actual time=0.0726..0.0726 rows=1 loops=450438)
                -> Filter: (t2.\`status\` = 'completed')  (cost=6.51 rows=2.5) (actual time=0.0552..0.069 rows=22.6 loops=450438)
                    -> Index lookup on t2 using idx_driver (driver_id=t.driver_id)  (cost=6.51 rows=25) (actual time=0.0547..0.0621 rows=25 loops=450438)

F: derived table
-> Aggregate: count(0)  (cost=446857 rows=1) (actual time=3813..3813 rows=1 loops=1)
    -> Nested loop inner join  (cost=442695 rows=41623) (actual time=1942..3790 rows=220687 loops=1)
        -> Filter: (a.driver_id is not null)  (cost=57262..5612 rows=49861) (actual time=1942..1951 rows=20000 loops=1)
            -> Table scan on a  (cost=57263..57514 rows=19908) (actual time=1942..1947 rows=20001 loops=1)
                -> Materialize  (cost=57263..57263 rows=19908) (actual time=1942..1942 rows=20001 loops=1)
                    -> Group aggregate: avg(big_trips.fare_paise)  (cost=55272 rows=19908) (actual time=39..1925 rows=20001 loops=1)
                        -> Filter: (big_trips.\`status\` = 'completed')  (cost=50286 rows=49861) (actual time=4.91..1822 rows=450438 loops=1)
                            -> Index scan on big_trips using idx_driver  (cost=50286 rows=498612) (actual time=4.91..1607 rows=500000 loops=1)
        -> Filter: ((t.\`status\` = 'completed') and (t.fare_paise > a.avg_fare))  (cost=6.26 rows=0.835) (actual time=0.0688..0.0907 rows=11 loops=20000)
            -> Index lookup on t using idx_driver (driver_id=a.driver_id)  (cost=6.26 rows=25) (actual time=0.0688..0.0764 rows=24.5 loops=20000)`,
        },
        {
          type: "list",
          items: [
            "**`loops=450438`**: the average was recomputed for every completed trip, although there are only 20,000 distinct drivers. Each driver's average was computed about 22 times. Total: **33.9 s**; two more runs took 28.2 and 24.1 s.",
            "**The derived table computes 20,001 averages once** (20,000 drivers plus the `NULL` group) and joins: 3.8 s here, 2.36 to 2.69 s in three more runs. Both return 220,687 trips.",
            "**Even the derived version wasted time** reading the table in `idx_driver` order with a row lookup per trip (1,607 ms of the materialization). With `IGNORE INDEX (idx_driver)` inside the derived table, it aggregated from a table scan into a temporary table instead: 1.50 to 2.09 s.",
            "MySQL does cache the result of a dependent subquery for repeated outer values in some cases, but only when consecutive rows have the same value; here the trips arrive in primary-key order with drivers shuffled, so nothing was reused.",
          ],
        },
        {
          type: "heading",
          text: "Letting the optimizer do the rewrite: subquery_to_derived",
        },
        {
          type: "paragraph",
          text: "MySQL 8.0.21 added a switch that performs the rewrite above automatically. It's off by default, because it's not always a win (the dashboard above was faster correlated with a good index).",
        },
        {
          type: "code",
          language: "sql",
          title: "to_derived.sql",
          code: `SET SESSION optimizer_switch = 'subquery_to_derived=on';
EXPLAIN ANALYZE SELECT COUNT(*) FROM big_trips t
WHERE t.status = 'completed'
  AND t.fare_paise > (SELECT AVG(t2.fare_paise) FROM big_trips t2
                      WHERE t2.driver_id = t.driver_id AND t2.status = 'completed');`,
        },
        {
          type: "output",
          text: `-> Aggregate: count(0)  (cost=446857 rows=1) (actual time=3098..3098 rows=1 loops=1)
    -> Nested loop inner join  (cost=442695 rows=41623) (actual time=1309..3078 rows=220687 loops=1)
        -> Filter: (derived_1_2.driver_id is not null)  (cost=57262..5612 rows=49861) (actual time=1309..1318 rows=20000 loops=1)
            -> Table scan on derived_1_2  (cost=57263..57514 rows=19908) (actual time=1309..1315 rows=20001 loops=1)
                -> Materialize  (cost=57263..57263 rows=19908) (actual time=1309..1309 rows=20001 loops=1)
                    -> Group aggregate: avg(t2.fare_paise)  (cost=55272 rows=19908) (actual time=25.2..1297 rows=20001 loops=1)
                        -> Filter: (t2.\`status\` = 'completed')  (cost=50286 rows=49861) (actual time=3.13..1228 rows=450438 loops=1)
                            -> Index scan on t2 using idx_driver  (cost=50286 rows=498612) (actual time=3.12..1102 rows=500000 loops=1)
        -> Filter: ((t.\`status\` = 'completed') and (t.fare_paise > derived_1_2.\`AVG(t2.fare_paise)\`))  (cost=6.26 rows=0.835) (actual time=0.067..0.0867 rows=11 loops=20000)
            -> Index lookup on t using idx_driver (driver_id=derived_1_2.driver_id)  (cost=6.26 rows=25) (actual time=0.0649..0.0735 rows=24.5 loops=20000)`,
        },
        {
          type: "paragraph",
          text: "The plan is my hand-written version F, down to the generated name `derived_1_2` (query block 1, subquery 2) and a column literally called ``AVG(t2.fare_paise)``. 3.1 s here, 1.69 to 1.95 s in three more runs, against 24 to 34 s with the switch off. I'd still write the derived table by hand: it documents the intent, and it doesn't depend on a session flag someone has to remember.",
        },
      ],
    },
    {
      title: "IN, EXISTS and JOIN: the Semi Join Strategies",
      blocks: [
        {
          type: "paragraph",
          text: "Joins: INNER, LEFT, Self and Anti Joins showed that a join returns a driver once per matching trip and a semi join returns them once. On the big tables, drivers with at least one trip over 44,900 paise:",
        },
        {
          type: "code",
          language: "sql",
          title: "in_exists_join.sql",
          code: `SELECT COUNT(*) AS in_form FROM big_drivers d
WHERE d.id IN (SELECT driver_id FROM big_trips WHERE fare_paise > 44900);
SELECT COUNT(*) AS exists_form FROM big_drivers d
WHERE EXISTS (SELECT 1 FROM big_trips t WHERE t.driver_id = d.id AND t.fare_paise > 44900);
SELECT COUNT(*) AS join_form FROM big_drivers d JOIN big_trips t ON t.driver_id = d.id WHERE t.fare_paise > 44900;
SELECT COUNT(DISTINCT d.id) AS join_distinct FROM big_drivers d JOIN big_trips t ON t.driver_id = d.id WHERE t.fare_paise > 44900;`,
        },
        {
          type: "output",
          text: `+---------+
| in_form |
+---------+
|    1060 |
+---------+
1 row in set (0.24 sec)

+-------------+
| exists_form |
+-------------+
|        1060 |
+-------------+
1 row in set (0.26 sec)

+-----------+
| join_form |
+-----------+
|      1097 |
+-----------+
1 row in set (0.24 sec)

+---------------+
| join_distinct |
+---------------+
|          1060 |
+---------------+
1 row in set (0.24 sec)`,
        },
        {
          type: "list",
          items: [
            "**`IN` and `EXISTS` produced byte-for-byte the same `EXPLAIN FORMAT=TREE`**: `Nested loop inner join` of `d` with `Single-row index lookup on <subquery2> using <auto_distinct_key>` over `Materialize with deduplication`. The only difference is a note from `EXPLAIN` of the `EXISTS` version (`1 warning`), which is the rewritten query. Since 8.0.16 the \"`EXISTS` is faster than `IN`\" (or the reverse) folklore doesn't apply to these forms.",
            "**The join counted 1,097**: 37 drivers had two such trips. `COUNT(DISTINCT d.id)` fixes the count, by building and deduplicating the 1,097 joined rows, which is the DuplicateWeedout strategy written by hand.",
            "All four took 0.24 to 0.26 s as plain queries; the differences show up in the strategies below, which I forced one at a time.",
          ],
        },
        {
          type: "heading",
          text: "Forcing each strategy with hints",
        },
        {
          type: "paragraph",
          text: "`QB_NAME(sq)` names the subquery's query block; `SEMIJOIN(@sq STRATEGY)` in the outer `SELECT` restricts the optimizer to that strategy, and `NO_SEMIJOIN(@sq)` disables the transformation. I ran each `EXPLAIN ANALYZE` twice and show the second run.",
        },
        {
          type: "code",
          language: "sql",
          title: "strategies.sql",
          code: `EXPLAIN ANALYZE SELECT /*+ SEMIJOIN(@sq FIRSTMATCH) */ COUNT(*) FROM big_drivers d
WHERE d.id IN (SELECT /*+ QB_NAME(sq) */ driver_id FROM big_trips WHERE fare_paise > 44900);
-- ... and the same with MATERIALIZATION, DUPSWEEDOUT, and NO_SEMIJOIN(@sq)`,
        },
        {
          type: "output",
          text: `FIRSTMATCH
-> Aggregate: count(0)  (cost=197300 rows=1) (actual time=827..827 rows=1 loops=1)
    -> Nested loop semijoin  (cost=180324 rows=169760) (actual time=0.74..827 rows=1060 loops=1)
        -> Covering index scan on d using PRIMARY  (cost=2058 rows=20336) (actual time=0.197..4.51 rows=20000 loops=1)
        -> Filter: (big_trips.fare_paise > 44900)  (cost=52.3 rows=8.35) (actual time=0.041..0.041 rows=0.053 loops=20000)
            -> Index lookup on big_trips using idx_driver (driver_id=d.id)  (cost=52.3 rows=25) (actual time=0.0359..0.0398 rows=23.8 loops=20000)

MATERIALIZATION
-> Aggregate: count(0)  (cost=676e+6 rows=1) (actual time=126..126 rows=1 loops=1)
    -> Nested loop inner join  (cost=338e+6 rows=3.38e+9) (actual time=117..126 rows=1060 loops=1)
        -> Covering index scan on d using PRIMARY  (cost=2058 rows=20336) (actual time=0.187..3.5 rows=20000 loops=1)
        -> Single-row index lookup on <subquery2> using <auto_distinct_key> (driver_id=d.id)  (cost=66905..66905 rows=1) (actual time=0.00606..0.00606 rows=0.053 loops=20000)
            -> Materialize with deduplication  (cost=66905..66905 rows=166187) (actual time=116..116 rows=1060 loops=1)
                -> Filter: (big_trips.driver_id is not null)  (cost=50286 rows=166187) (actual time=0.237..116 rows=1097 loops=1)
                    -> Filter: (big_trips.fare_paise > 44900)  (cost=50286 rows=166187) (actual time=0.236..116 rows=1116 loops=1)
                        -> Table scan on big_trips  (cost=50286 rows=498612) (actual time=0.222..94.6 rows=500000 loops=1)

DUPSWEEDOUT
-> Aggregate: count(0)  (cost=125070 rows=1) (actual time=138..138 rows=1 loops=1)
    -> Remove duplicate d rows using temporary table (weedout)  (cost=108452 rows=166187) (actual time=0.484..138 rows=1060 loops=1)
        -> Nested loop inner join  (cost=108452 rows=166187) (actual time=0.48..138 rows=1097 loops=1)
            -> Filter: ((big_trips.fare_paise > 44900) and (big_trips.driver_id is not null))  (cost=50286 rows=166187) (actual time=0.467..134 rows=1097 loops=1)
                -> Table scan on big_trips  (cost=50286 rows=498612) (actual time=0.437..106 rows=500000 loops=1)
            -> Single-row covering index lookup on d using PRIMARY (id=big_trips.driver_id)  (cost=2.04 rows=1) (actual time=0.00329..0.0033 rows=1 loops=1097)

NO_SEMIJOIN (subquery materialization, not a semi join)
-> Aggregate: count(0)  (cost=4091 rows=1) (actual time=129..129 rows=1 loops=1)
    -> Filter: <in_optimizer>(d.id,d.id in (select #2))  (cost=2058 rows=20336) (actual time=115..129 rows=1060 loops=1)
        -> Covering index scan on d using PRIMARY  (cost=2058 rows=20336) (actual time=0.185..3.21 rows=20000 loops=1)
        -> Select #2 (subquery in condition; run only once)
            -> Filter: ((d.id = \`<materialized_subquery>\`.driver_id))  (cost=66905..66905 rows=1) (actual time=0.00614..0.00614 rows=0.053 loops=20001)
                -> Limit: 1 row(s)  (cost=66905..66905 rows=1) (actual time=0.00606..0.00606 rows=0.053 loops=20001)
                    -> Index lookup on <materialized_subquery> using <auto_distinct_key> (driver_id=d.id)  (actual time=0.00599..0.00599 rows=0.053 loops=20001)
                        -> Materialize with deduplication  (cost=66905..66905 rows=166187) (actual time=115..115 rows=1061 loops=1)
                            -> Filter: (big_trips.fare_paise > 44900)  (cost=50286 rows=166187) (actual time=0.288..115 rows=1116 loops=1)
                                -> Table scan on big_trips  (cost=50286 rows=498612) (actual time=0.274..92.4 rows=500000 loops=1)`,
        },
        {
          type: "table",
          headers: ["Strategy", "How it avoids duplicates", "Traditional EXPLAIN marker", "Two runs"],
          rows: [
            ["FirstMatch", "Stop reading a driver's trips at the first match", "`FirstMatch(d)` in `Extra`", "827 and 1,064 ms"],
            ["Materialization (lookup)", "Deduplicated temp table with a unique key", "`<subquery2>` with `eq_ref` on `<auto_distinct_key>`, `select_type MATERIALIZED`", "126 and 128 ms"],
            ["DuplicateWeedout", "Join, then drop repeated outer row ids via a temp table", "`Start temporary` / `End temporary`", "138 and 153 ms"],
            ["No semi join (subquery materialization)", "Materialize once, probe from a filter", "`SUBQUERY`, `<in_optimizer>`", "129 and 134 ms"],
            ["IN-to-EXISTS (switches off)", "Correlated probe per driver, `LIMIT 1`", "`DEPENDENT SUBQUERY`, `index_subquery`", "1,366 ms"],
          ],
        },
        {
          type: "list",
          items: [
            "**FirstMatch was 7 times slower here** although it sounds cheapest. The fare isn't in `idx_driver`, so each of the 20,000 dives read 23.8 index entries **and their rows** to check the fare, and only 1,060 drivers ever found a match early. That's about 476,000 random row reads, against one sequential scan for the other strategies. The optimizer's cost estimate (180,324 against 70,997) predicted this.",
            "**The materialization numbers trace the data exactly**: 500,000 trips scanned, 1,116 over the fare, 1,097 left after dropping the 19 with no driver (`driver_id is not null` was added by the optimizer, since `NULL` can never match), 1,060 after deduplication.",
            "**DuplicateWeedout drives from trips**: 1,097 joined rows, then 37 repeated `d` row ids thrown away by `Remove duplicate d rows using temporary table (weedout)`. It's the plan `COUNT(DISTINCT d.id)` gets, done automatically.",
            "**My `SEMIJOIN(@sq LOOSESCAN)` hint on this query fell back to DuplicateWeedout** (the plan showed `Start temporary`), because LooseScan needs to read distinct `driver_id`s from an index, and the fare condition needs columns outside it. A hint names strategies the optimizer may use; it can't make an impossible one possible.",
          ],
        },
        {
          type: "heading",
          text: "LooseScan and FirstMatch when the index covers the subquery",
        },
        {
          type: "paragraph",
          text: "Without the fare filter (\"drivers with any trip\"), `idx_driver` alone answers the subquery, and the picture flips:",
        },
        {
          type: "code",
          language: "sql",
          title: "any_trip.sql",
          code: `EXPLAIN SELECT COUNT(*) FROM big_drivers d WHERE d.id IN (SELECT driver_id FROM big_trips);
EXPLAIN ANALYZE SELECT /*+ SEMIJOIN(@sq LOOSESCAN) */ COUNT(*) FROM big_drivers d
WHERE d.id IN (SELECT /*+ QB_NAME(sq) */ driver_id FROM big_trips);`,
        },
        {
          type: "output",
          text: `+----+-------------+-----------+------------+-------+---------------+------------+---------+--------------------------------+-------+----------+----------------------------+
| id | select_type | table     | partitions | type  | possible_keys | key        | key_len | ref                            | rows  | filtered | Extra                      |
+----+-------------+-----------+------------+-------+---------------+------------+---------+--------------------------------+-------+----------+----------------------------+
|  1 | SIMPLE      | d         | NULL       | index | PRIMARY       | PRIMARY    | 4       | NULL                           | 20336 |   100.00 | Using index                |
|  1 | SIMPLE      | big_trips | NULL       | ref   | idx_driver    | idx_driver | 5       | mysql_subqueries_and_ctes.d.id |    25 |   100.00 | Using index; FirstMatch(d) |
+----+-------------+-----------+------------+-------+---------------+------------+---------+--------------------------------+-------+----------+----------------------------+

-> Aggregate: count(0)  (cost=131173 rows=1) (actual time=136..136 rows=1 loops=1)
    -> Nested loop inner join  (cost=129182 rows=19908) (actual time=1.73..136 rows=20000 loops=1)
        -> Remove duplicates from input sorted on idx_driver  (cost=2538 rows=19908) (actual time=1.73..118 rows=20000 loops=1)
            -> Filter: (big_trips.driver_id is not null)  (cost=2538 rows=19908) (actual time=1.72..101 rows=490093 loops=1)
                -> Covering index scan on big_trips using idx_driver  (cost=2538 rows=498612) (actual time=0.705..76.4 rows=500000 loops=1)
        -> Single-row covering index lookup on d using PRIMARY (id=big_trips.driver_id)  (cost=124653 rows=1) (actual time=725e-6..746e-6 rows=1 loops=20000)`,
        },
        {
          type: "list",
          items: [
            "**The optimizer chose FirstMatch**, and this time it's the right call: each dive reads one index entry (`Using index`, no row lookup) and stops. 76 to 113 ms over two runs.",
            "**LooseScan** (`Extra: LooseScan` in traditional `EXPLAIN`) walks `idx_driver` in order, which groups equal `driver_id`s together, and passes on only the first entry of each group: `Remove duplicates from input sorted on idx_driver` turned 490,093 entries into 20,000. 132 to 136 ms.",
            "**Materialization**, forced: 179 to 243 ms, because it had to write 20,000 distinct ids into a temporary table before probing it.",
            "**Rules of thumb that held in both queries**: FirstMatch wins when the first match is found quickly and cheaply (covering index, most outer rows match); Materialization wins when few subquery rows qualify and checking them needs row reads; LooseScan needs the subquery column to lead an index; DuplicateWeedout is the fallback when the best join order starts from the subquery table. The optimizer costs them all, and on these two queries it picked the fastest each time.",
          ],
        },
      ],
    },
    {
      title: "NOT IN, NOT EXISTS and Anti Joins",
      blocks: [
        {
          type: "paragraph",
          text: "Joins: INNER, LEFT, Self and Anti Joins explained why `x NOT IN (..., NULL)` is never true. Here's what it does to the plan and to a real query. Riders with no trip at all, three ways, on 100,000 riders:",
        },
        {
          type: "code",
          language: "sql",
          title: "anti.sql",
          code: `EXPLAIN ANALYZE SELECT COUNT(*) FROM big_riders r WHERE NOT EXISTS (SELECT 1 FROM big_trips t WHERE t.rider_id = r.id);
EXPLAIN ANALYZE SELECT COUNT(*) FROM big_riders r WHERE r.id NOT IN (SELECT rider_id FROM big_trips);
EXPLAIN ANALYZE SELECT COUNT(*) FROM big_riders r LEFT JOIN big_trips t ON t.rider_id = r.id WHERE t.id IS NULL;
EXPLAIN ANALYZE SELECT /*+ NO_SEMIJOIN(@sq) */ COUNT(*) FROM big_riders r
WHERE NOT EXISTS (SELECT /*+ QB_NAME(sq) */ 1 FROM big_trips t WHERE t.rider_id = r.id);`,
        },
        {
          type: "output",
          text: `NOT EXISTS
-> Aggregate: count(0)  (cost=9.97e+9 rows=1) (actual time=252..252 rows=1 loops=1)
    -> Nested loop antijoin  (cost=4.98e+9 rows=49.8e+9) (actual time=188..251 rows=20157 loops=1)
        -> Covering index scan on r using PRIMARY  (cost=10084 rows=99960) (actual time=0.873..17.6 rows=100000 loops=1)
        -> Single-row index lookup on <subquery2> using <auto_distinct_key> (rider_id=r.id)  (cost=100147..100147 rows=1) (actual time=0.00226..0.00226 rows=0.798 loops=100000)
            -> Materialize with deduplication  (cost=100147..100147 rows=498612) (actual time=187..187 rows=79843 loops=1)
                -> Filter: (t.rider_id is not null)  (cost=50286 rows=498612) (actual time=1.02..98.2 rows=500000 loops=1)
                    -> Covering index scan on t using idx_rider  (cost=50286 rows=498612) (actual time=1.02..73.8 rows=500000 loops=1)

NOT IN (rider_id is NOT NULL)
-> Aggregate: count(0)  (cost=9.97e+9 rows=1) (actual time=242..242 rows=1 loops=1)
    -> Nested loop antijoin  (cost=4.98e+9 rows=49.8e+9) (actual time=182..241 rows=20157 loops=1)
        -> Covering index scan on r using PRIMARY  (cost=10084 rows=99960) (actual time=0.896..17 rows=100000 loops=1)
        -> Single-row index lookup on <subquery2> using <auto_distinct_key> (rider_id=r.id)  (cost=100147..100147 rows=1) (actual time=0.00217..0.00217 rows=0.798 loops=100000)
            -> Materialize with deduplication  ...  (actual time=181..181 rows=79843 loops=1)

LEFT JOIN ... IS NULL
-> Aggregate: count(0)  (cost=793767 rows=1) (actual time=223..223 rows=1 loops=1)
    -> Filter: (t.id is null)  (cost=731640 rows=621268) (actual time=2.01..223 rows=20157 loops=1)
        -> Nested loop antijoin  (cost=731640 rows=621268) (actual time=2.01..222 rows=20157 loops=1)
            -> Covering index scan on r using PRIMARY  (cost=10084 rows=99960) (actual time=0.909..17.1 rows=100000 loops=1)
            -> Covering index lookup on t using idx_rider (rider_id=r.id)  (cost=1 rows=6.22) (actual time=0.00197..0.00197 rows=0.798 loops=100000)

NOT EXISTS with NO_SEMIJOIN
-> Aggregate: count(0)  (cost=20080 rows=1) (actual time=239..239 rows=1 loops=1)
    -> Filter: exists(select #2) is false  (cost=10084 rows=99960) (actual time=1.96..238 rows=20157 loops=1)
        -> Covering index scan on r using PRIMARY  (cost=10084 rows=99960) (actual time=0.895..16.6 rows=100000 loops=1)
        -> Select #2 (subquery in condition; dependent)
            -> Limit: 1 row(s)  (cost=1.62 rows=1) (actual time=0.00191..0.00193 rows=0.798 loops=100000)
                -> Covering index lookup on t using idx_rider (rider_id=r.id)  (cost=1.62 rows=6.22) (actual time=0.00183..0.00183 rows=0.798 loops=100000)`,
        },
        {
          type: "list",
          items: [
            "**All four agree: 20,157 riders never rode** (100,000 minus the 79,843 distinct `rider_id`s), and all took 223 to 252 ms. The very first `NOT EXISTS` run took 591 ms, with the index pages not yet in the buffer pool.",
            "**`NOT IN` became an antijoin here because `big_trips.rider_id` is `NOT NULL`.** The optimizer can only make that rewrite when it can prove the subquery never returns `NULL`, so the schema decides the plan.",
            "**The dependent version was as fast as the antijoin** because one probe is a covering lookup of 1.9 microseconds. The antijoin's advantage is that the optimizer may also choose a different order or a materialized table; it isn't magic per row.",
          ],
        },
        {
          type: "paragraph",
          text: "Now the nullable column: `big_trips.driver_id`, which is `NULL` for 9,907 trips nobody accepted.",
        },
        {
          type: "code",
          language: "sql",
          title: "anti_nullable.sql",
          code: `EXPLAIN ANALYZE SELECT COUNT(*) FROM big_drivers d WHERE d.id NOT IN (SELECT driver_id FROM big_trips);
EXPLAIN ANALYZE SELECT COUNT(*) FROM big_drivers d WHERE NOT EXISTS (SELECT 1 FROM big_trips t WHERE t.driver_id = d.id);`,
        },
        {
          type: "output",
          text: `-> Aggregate: count(0)  (cost=4091 rows=1) (actual time=150..150 rows=1 loops=1)
    -> Filter: <in_optimizer>(d.id,d.id in (select #2) is false)  (cost=2058 rows=20336) (actual time=150..150 rows=0 loops=1)
        -> Covering index scan on d using PRIMARY  (cost=2058 rows=20336) (actual time=0.239..3.38 rows=20000 loops=1)
        -> Select #2 (subquery in condition; run only once)
            -> Filter: ((d.id = \`<materialized_subquery>\`.driver_id))  (cost=100147..100147 rows=1) (actual time=0.00718..0.00718 rows=1 loops=20001)
                -> Limit: 1 row(s)  (cost=100147..100147 rows=1) (actual time=0.00707..0.00707 rows=1 loops=20001)
                    -> Index lookup on <materialized_subquery> using <auto_distinct_key> (driver_id=d.id)  (actual time=0.007..0.007 rows=1 loops=20001)
                        -> Materialize with deduplication  (cost=100147..100147 rows=498612) (actual time=134..134 rows=20001 loops=1)
                            -> Covering index scan on big_trips using idx_driver  (cost=50286 rows=498612) (actual time=0.639..66.9 rows=500000 loops=1)

-> Aggregate: count(0)  (cost=124762 rows=1) (actual time=69.5..69.5 rows=1 loops=1)
    -> Nested loop antijoin  (cost=124762 rows=509332) (actual time=69.5..69.5 rows=0 loops=1)
        -> Covering index scan on d using PRIMARY  (cost=2058 rows=20336) (actual time=0.191..3.52 rows=20000 loops=1)
        -> Covering index lookup on t using idx_driver (driver_id=d.id)  (cost=25.7 rows=25) (actual time=0.00322..0.00322 rows=1 loops=20000)`,
        },
        {
          type: "list",
          items: [
            "**No antijoin for `NOT IN` on a nullable column**: the plan is `<in_optimizer>(d.id, d.id in (select #2) is false)`. `is false` is the key: `NOT IN` must return `NULL` (not `TRUE`) when there's no match but the subquery contains a `NULL`, and an antijoin can't express \"unknown\".",
            "**The materialized table has 20,001 rows**, the 20,000 drivers plus `NULL`. Here every driver has trips, so both forms return 0 and the difference is invisible. It becomes visible on a list where most outer rows are supposed to qualify.",
          ],
        },
        {
          type: "heading",
          text: "The re-engagement campaign that targeted nobody",
        },
        {
          type: "paragraph",
          text: "Marketing sends a re-engagement offer to riders with no trip since 1 October, minus everyone who opted out of marketing. Opt-outs normally carry a `rider_id`, but the support team can also record an opt-out by phone number for someone without an account, leaving `rider_id` `NULL`.",
        },
        {
          type: "code",
          language: "sql",
          title: "campaign.sql",
          code: `CREATE TABLE campaign_optouts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  rider_id INT NULL,          -- NULL when the opt-out came from a phone number with no account
  phone VARCHAR(15) NULL,
  opted_out_at DATETIME NOT NULL
);
INSERT INTO campaign_optouts (rider_id, phone, opted_out_at)
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 500)
SELECT i * 97, NULL, '2026-09-01' + INTERVAL i MINUTE FROM n;

SELECT COUNT(*) AS campaign_audience FROM big_riders r
WHERE NOT EXISTS (SELECT 1 FROM big_trips t WHERE t.rider_id = r.id AND t.requested_at >= '2026-10-01')
  AND r.id NOT IN (SELECT rider_id FROM campaign_optouts);

-- one phone-only opt-out arrives
INSERT INTO campaign_optouts (rider_id, phone, opted_out_at) VALUES (NULL, '+919800000000', '2026-11-10 09:00:00');

SELECT COUNT(*) AS campaign_audience FROM big_riders r
WHERE NOT EXISTS (SELECT 1 FROM big_trips t WHERE t.rider_id = r.id AND t.requested_at >= '2026-10-01')
  AND r.id NOT IN (SELECT rider_id FROM campaign_optouts);

-- fixed: NOT EXISTS ignores the NULL row
SELECT COUNT(*) AS campaign_audience FROM big_riders r
WHERE NOT EXISTS (SELECT 1 FROM big_trips t WHERE t.rider_id = r.id AND t.requested_at >= '2026-10-01')
  AND NOT EXISTS (SELECT 1 FROM campaign_optouts o WHERE o.rider_id = r.id);`,
        },
        {
          type: "output",
          text: `+-------------------+
| campaign_audience |
+-------------------+
|             29568 |
+-------------------+
1 row in set (0.34 sec)

Query OK, 1 row affected (0.03 sec)

+-------------------+
| campaign_audience |
+-------------------+
|                 0 |
+-------------------+
1 row in set (0.05 sec)

+-------------------+
| campaign_audience |
+-------------------+
|             29568 |
+-------------------+
1 row in set (0.28 sec)`,
        },
        {
          type: "list",
          items: [
            "**One row with a `NULL` `rider_id` turned 29,568 riders into 0.** No error, no warning, and the query even got faster (0.05 s), which in a dashboard looks like an improvement.",
            "**`NOT EXISTS` is immune**: `o.rider_id = r.id` is unknown for the `NULL` row, so that row simply doesn't count as a match. Same 29,568 before and after.",
            "**The plans explain the difference**: `NOT EXISTS` gave `Nested loop antijoin` over `Filter: (o.rider_id is not null)`; `NOT IN` gave `<in_optimizer>(r.id, r.id in (select #2) is false)`. Seeing `is false` on a nullable column in a plan is a reason to stop and check.",
            "If you must keep `NOT IN`, add `WHERE rider_id IS NOT NULL` inside the subquery, or make the column `NOT NULL` if the business rules allow it.",
          ],
        },
      ],
    },
    {
      title: "Derived Tables: Merged, Materialized and LATERAL",
      blocks: [
        {
          type: "paragraph",
          text: "A derived table is either **merged** (its `FROM` and `WHERE` are folded into the outer query, as if you'd written one `SELECT`) or **materialized** (run into an internal temporary table, which the outer query then reads). Merging is the default whenever it's legal; aggregation, `DISTINCT`, `LIMIT`, `UNION`, window functions and some others make it illegal, because folding them in would change the result.",
        },
        {
          type: "code",
          language: "sql",
          title: "derived.sql",
          code: `EXPLAIN SELECT * FROM (SELECT id, name, city FROM big_drivers WHERE vehicle = 'sedan') s WHERE s.city = 'Pune';
SHOW WARNINGS;
EXPLAIN SELECT /*+ NO_MERGE(s) */ * FROM (SELECT id, name, city FROM big_drivers WHERE vehicle = 'sedan') s WHERE s.city = 'Pune';
EXPLAIN FORMAT=TREE SELECT /*+ NO_MERGE(s) */ * FROM (SELECT id, name, city FROM big_drivers WHERE vehicle = 'sedan') s WHERE s.city = 'Pune';`,
        },
        {
          type: "output",
          text: `id  select_type  table        type  rows   filtered  Extra
1   SIMPLE       big_drivers  ALL   20336  1.00      Using where

Note  1003  /* select#1 */ select \`mysql_subqueries_and_ctes\`.\`big_drivers\`.\`id\` AS \`id\`,\`mysql_subqueries_and_ctes\`.\`big_drivers\`.\`name\` AS \`name\`,\`mysql_subqueries_and_ctes\`.\`big_drivers\`.\`city\` AS \`city\` from \`mysql_subqueries_and_ctes\`.\`big_drivers\` where ((\`mysql_subqueries_and_ctes\`.\`big_drivers\`.\`vehicle\` = 'sedan') and (\`mysql_subqueries_and_ctes\`.\`big_drivers\`.\`city\` = 'Pune'))

id  select_type  table        type  rows   filtered  Extra
1   PRIMARY      <derived2>   ALL   203    100.00    NULL
2   DERIVED      big_drivers  ALL   20336  1.00      Using where

-> Table scan on s  (cost=2150..2155 rows=203)
    -> Materialize  (cost=2150..2150 rows=203)
        -> Filter: ((big_drivers.city = 'Pune') and (big_drivers.vehicle = 'sedan'))  (cost=2130 rows=203)
            -> Table scan on big_drivers  (cost=2130 rows=20336)`,
        },
        {
          type: "list",
          items: [
            "**Merged: one `SIMPLE` row and no trace of the subquery.** The rewritten text has both conditions in one `WHERE`. (I trimmed the columns of the traditional `EXPLAIN` that were `NULL`.)",
            "**`NO_MERGE(s)` forces materialization**: `<derived2>` and `DERIVED` in `EXPLAIN`, `Materialize` in the tree. Notice the outer `city = 'Pune'` still ended up inside the materialization: that's derived condition pushdown, next.",
          ],
        },
        {
          type: "heading",
          text: "Condition pushdown into a materialized derived table",
        },
        {
          type: "code",
          language: "sql",
          title: "pushdown.sql",
          code: `EXPLAIN ANALYZE SELECT * FROM (SELECT driver_id, COUNT(*) AS trips FROM big_trips GROUP BY driver_id) x
WHERE x.driver_id BETWEEN 4242 AND 4251;
SET SESSION optimizer_switch = 'derived_condition_pushdown=off';
EXPLAIN ANALYZE SELECT * FROM (SELECT driver_id, COUNT(*) AS trips FROM big_trips GROUP BY driver_id) x
WHERE x.driver_id BETWEEN 4242 AND 4251;`,
        },
        {
          type: "output",
          text: `-> Table scan on x  (cost=108..114 rows=266) (actual time=0.21..0.211 rows=10 loops=1)
    -> Materialize  (cost=108..108 rows=266) (actual time=0.208..0.208 rows=10 loops=1)
        -> Group aggregate: count(0)  (cost=81.1 rows=266) (actual time=0.101..0.186 rows=10 loops=1)
            -> Filter: (big_trips.driver_id between 4242 and 4251)  (cost=54.5 rows=266) (actual time=0.0893..0.157 rows=266 loops=1)
                -> Covering index range scan on big_trips using idx_driver over (4242 <= driver_id <= 4251)  (cost=54.5 rows=266) (actual time=0.0884..0.129 rows=266 loops=1)

-> Filter: (x.driver_id between 4242 and 4251)  (cost=103411..56096 rows=55396) (actual time=1960..1963 rows=10 loops=1)
    -> Table scan on x  (cost=103411..103663 rows=19908) (actual time=1959..1961 rows=20001 loops=1)
        -> Materialize  (cost=103411..103411 rows=19908) (actual time=1959..1959 rows=20001 loops=1)
            -> Group aggregate: count(0)  (cost=101421 rows=19908) (actual time=2.97..1956 rows=20001 loops=1)
                -> Covering index scan on big_trips using idx_driver  (cost=51559 rows=498612) (actual time=1.48..1926 rows=500000 loops=1)`,
        },
        {
          type: "list",
          items: [
            "**With pushdown the `BETWEEN` moved inside the `GROUP BY`** (legal because it's on the grouping column), became an index range scan of 266 entries, and the derived table had 10 rows. 0.12 to 0.26 ms over three runs.",
            "**Without it, all 20,001 groups were built and 19,991 thrown away.** That run took 1,960 ms while the machine was busy; two quieter runs took 124 and 128 ms. Either way, three orders of magnitude.",
            "Pushdown doesn't apply to conditions on an aggregate (`WHERE x.trips > 30` stays outside, because it can only be checked after grouping), and before 8.0.22 nothing was pushed. Writing the filter inside the derived table yourself works on every version.",
            "When I tried an equality (`x.driver_id = 4242`), the tree printed only `Rows fetched before execution`: the pushed-down derived table had become a single-row constant evaluated during optimization.",
          ],
        },
        {
          type: "heading",
          text: "LATERAL: a derived table per outer row",
        },
        {
          type: "paragraph",
          text: "An ordinary derived table can't refer to tables before it in the `FROM` clause; it's evaluated independently. `LATERAL` (8.0.14) lifts that rule, which makes \"the top N rows per group\" easy to write: the latest two completed trips of each driver, and each driver's most expensive trip.",
        },
        {
          type: "code",
          language: "sql",
          title: "lateral.sql",
          code: `SELECT d.name, last2.id AS trip_id, last2.requested_at, last2.fare_paise
FROM drivers d
JOIN LATERAL (SELECT t.id, t.requested_at, t.fare_paise
              FROM trips t
              WHERE t.driver_id = d.id AND t.status = 'completed'
              ORDER BY t.requested_at DESC LIMIT 2) AS last2 ON TRUE
ORDER BY d.name, last2.requested_at DESC;
SELECT d.name, best.id, best.fare_paise
FROM drivers d
LEFT JOIN LATERAL (SELECT t.id, t.fare_paise FROM trips t WHERE t.driver_id = d.id
                   ORDER BY t.fare_paise DESC LIMIT 1) AS best ON TRUE
ORDER BY d.id;
-- without LATERAL, the derived table cannot see d
SELECT d.name, last2.id
FROM drivers d
JOIN (SELECT t.id FROM trips t WHERE t.driver_id = d.id ORDER BY t.requested_at DESC LIMIT 2) AS last2 ON TRUE;`,
        },
        {
          type: "output",
          text: `+--------+---------+---------------------+------------+
| name   | trip_id | requested_at        | fare_paise |
+--------+---------+---------------------+------------+
| Arjun  |     107 | 2026-11-02 10:26:00 |      12000 |
| Arjun  |     104 | 2026-11-02 10:00:00 |      15000 |
| Sunita |     103 | 2026-11-02 09:10:00 |      31000 |
| Vikram |     102 | 2026-11-02 08:31:00 |      18000 |
| Vikram |     101 | 2026-11-02 08:00:00 |      24000 |
+--------+---------+---------------------+------------+
5 rows in set (0.01 sec)

+--------+------+------------+
| name   | id   | fare_paise |
+--------+------+------------+
| Vikram |  101 |      24000 |
| Sunita |  103 |      31000 |
| Arjun  |  104 |      15000 |
| Neha   | NULL |       NULL |
| Imran  |  108 |          0 |
+--------+------+------------+
5 rows in set (0.00 sec)

ERROR 1054 (42S22): Unknown column 'd.id' in 'where clause'`,
        },
        {
          type: "list",
          items: [
            "**`JOIN LATERAL ... ON TRUE` behaves like an inner join**: Neha and Imran have no completed trips, so they're missing from the first result. `LEFT JOIN LATERAL` keeps Neha with `NULL`s, and Imran's only trip (cancelled, 0 paise) is his \"best\".",
            "**Without `LATERAL`, `d.id` is out of scope**: error 1054. Before 8.0.14 this needed a correlated subquery per column, or a self-join on the `MAX`.",
          ],
        },
        {
          type: "paragraph",
          text: "On the big tables, the latest three trips for each of the 4,035 Pune drivers:",
        },
        {
          type: "code",
          language: "sql",
          title: "lateral_big.sql",
          code: `EXPLAIN ANALYZE
SELECT d.id, last3.id, last3.fare_paise
FROM big_drivers d
JOIN LATERAL (SELECT t.id, t.fare_paise FROM big_trips t WHERE t.driver_id = d.id
              ORDER BY t.requested_at DESC LIMIT 3) AS last3 ON TRUE
WHERE d.city = 'Pune';`,
        },
        {
          type: "output",
          text: `-> Nested loop inner join  (cost=7928 rows=6101) (actual time=0.389..804 rows=12105 loops=1)
    -> Invalidate materialized tables (row from d)  (cost=2130 rows=2034) (actual time=0.14..13.7 rows=4035 loops=1)
        -> Filter: (d.city = 'Pune')  (cost=2130 rows=2034) (actual time=0.14..13.4 rows=4035 loops=1)
            -> Table scan on d  (cost=2130 rows=20336) (actual time=0.137..10.1 rows=20000 loops=1)
    -> Table scan on last3  (cost=28.7..30.4 rows=3) (actual time=0.195..0.195 rows=3 loops=4035)
        -> Materialize (invalidate on row from d)  (cost=27.8..27.8 rows=3) (actual time=0.195..0.195 rows=3 loops=4035)
            -> Limit: 3 row(s)  (cost=27.5 rows=3) (actual time=0.193..0.194 rows=3 loops=4035)
                -> Sort: t.requested_at DESC, limit input to 3 row(s) per chunk  (cost=27.5 rows=25) (actual time=0.193..0.193 rows=3 loops=4035)
                    -> Index lookup on t using idx_driver (driver_id=d.id)  (cost=27.5 rows=25) (actual time=0.176..0.187 rows=24.6 loops=4035)`,
        },
        {
          type: "list",
          items: [
            "**`Invalidate materialized tables (row from d)` and `Materialize (invalidate on row from d)`**: the lateral table is rebuilt for every outer row, `loops=4035`. A `LATERAL` derived table is a correlated subquery that can return several rows and several columns, and it costs like one.",
            "**Each rebuild sorts the driver's 24.6 trips** because `idx_driver` doesn't include `requested_at`. 804 ms here. An index on `(driver_id, requested_at)` would let it read three entries backwards and stop; Composite Indexes, the Leftmost Prefix Rule and Covering Indexes covers that.",
            "On the Pune dashboard, a `LATERAL` with the three aggregates in one derived table took 0.22 to 0.63 s against 0.42 to 0.68 s for the three correlated scalar subqueries: one pass over each driver's trips instead of three.",
          ],
        },
      ],
    },
    {
      title: "CTEs: WITH, Multiple CTEs and a CTE Used Twice",
      blocks: [
        {
          type: "paragraph",
          text: "A CTE gives a subquery a name, defined before the statement that uses it. Each CTE can refer to the ones defined before it, which turns a nested query inside out into a sequence of readable steps:",
        },
        {
          type: "code",
          language: "sql",
          title: "cte.sql",
          code: `WITH completed AS (
  SELECT id, rider_id, driver_id, fare_paise FROM trips WHERE status = 'completed'
),
per_driver AS (
  SELECT driver_id, COUNT(*) AS trips, SUM(fare_paise) AS earned_paise FROM completed GROUP BY driver_id
)
SELECT d.name, p.trips, p.earned_paise,
       ROUND(100 * p.earned_paise / (SELECT SUM(earned_paise) FROM per_driver), 1) AS pct_of_total
FROM per_driver p JOIN drivers d ON d.id = p.driver_id
ORDER BY p.earned_paise DESC;`,
        },
        {
          type: "output",
          text: `+--------+-------+--------------+--------------+
| name   | trips | earned_paise | pct_of_total |
+--------+-------+--------------+--------------+
| Vikram |     2 |        42000 |         42.0 |
| Sunita |     1 |        31000 |         31.0 |
| Arjun  |     2 |        27000 |         27.0 |
+--------+-------+--------------+--------------+
3 rows in set (0.00 sec)`,
        },
        {
          type: "paragraph",
          text: "`per_driver` is used twice: in the join and in the scalar subquery for the total. With derived tables, that would be the same `GROUP BY` written out twice. The difference isn't only readability. On the big table, revenue per day compared with the previous day, once with a CTE referenced twice and once with two identical derived tables:",
        },
        {
          type: "code",
          language: "sql",
          title: "cte_twice.sql",
          code: `WITH daily AS (
  SELECT DATE(requested_at) AS day, SUM(fare_paise) AS revenue_paise
  FROM big_trips WHERE status = 'completed' GROUP BY DATE(requested_at)
)
SELECT a.day, a.revenue_paise, a.revenue_paise - b.revenue_paise AS change_vs_previous_day
FROM daily a LEFT JOIN daily b ON b.day = a.day - INTERVAL 1 DAY
WHERE a.day >= '2026-10-28'
ORDER BY a.day;
-- the same with the derived table written out twice
SELECT a.day, a.revenue_paise, a.revenue_paise - b.revenue_paise AS change_vs_previous_day
FROM (SELECT DATE(requested_at) AS day, SUM(fare_paise) AS revenue_paise
      FROM big_trips WHERE status = 'completed' GROUP BY DATE(requested_at)) a
LEFT JOIN (SELECT DATE(requested_at) AS day, SUM(fare_paise) AS revenue_paise
      FROM big_trips WHERE status = 'completed' GROUP BY DATE(requested_at)) b ON b.day = a.day - INTERVAL 1 DAY
WHERE a.day >= '2026-10-28'
ORDER BY a.day;`,
        },
        {
          type: "output",
          text: `+------------+---------------+------------------------+
| day        | revenue_paise | change_vs_previous_day |
+------------+---------------+------------------------+
| 2026-10-28 |     120606314 |                -500697 |
| 2026-10-29 |     121634246 |                1027932 |
| 2026-10-30 |     120350289 |               -1283957 |
| 2026-10-31 |     122111774 |                1761485 |
+------------+---------------+------------------------+
(identical result from both)

CTE
-> Nested loop left join  (cost=41550 rows=0) (actual time=508..508 rows=4 loops=1)
    -> Sort: a.\`day\`  (cost=2.6..2.6 rows=0) (actual time=508..508 rows=4 loops=1)
        -> Filter: (a.\`day\` >= DATE'2026-10-28')  (cost=2.5..2.5 rows=0) (actual time=508..508 rows=4 loops=1)
            -> Table scan on a  (cost=2.5..2.5 rows=0) (actual time=508..508 rows=92 loops=1)
                -> Materialize CTE daily if needed  (cost=0..0 rows=0) (actual time=508..508 rows=92 loops=1)
                    -> Table scan on <temporary>  (actual time=508..508 rows=92 loops=1)
                        -> Aggregate using temporary table  (actual time=508..508 rows=92 loops=1)
                            -> Filter: (big_trips.\`status\` = 'completed')  (cost=50286 rows=49861) (actual time=0.381..282 rows=450438 loops=1)
                                -> Table scan on big_trips  (cost=50286 rows=498612) (actual time=0.379..176 rows=500000 loops=1)
    -> Filter: (b.\`day\` = (a.\`day\` - interval 1 day))  (cost=0.25..2.5 rows=10) (actual time=0.00287..0.00321 rows=1 loops=4)
        -> Index lookup on b using <auto_key0> (day=(a.\`day\` - interval 1 day))  (cost=0.25..2.5 rows=10) (actual time=0.00256..0.00285 rows=1 loops=4)
            -> Materialize CTE daily if needed (query plan printed elsewhere)  (cost=0..0 rows=0) (never executed)

Two derived tables
-> Nested loop left join  (cost=124658 rows=0) (actual time=884..884 rows=4 loops=1)
    -> Sort: a.\`day\`  (cost=2.6..2.6 rows=0) (actual time=335..335 rows=4 loops=1)
        -> Table scan on a  (cost=2.5..2.5 rows=0) (actual time=335..335 rows=4 loops=1)
            -> Materialize  (cost=0..0 rows=0) (actual time=335..335 rows=4 loops=1)
                -> Table scan on <temporary>  (actual time=335..335 rows=4 loops=1)
                    -> Aggregate using temporary table  (actual time=335..335 rows=4 loops=1)
                        -> Filter: ((big_trips.\`status\` = 'completed') and (cast(big_trips.requested_at as date) >= '2026-10-28'))  (cost=50286 rows=49861) (actual time=0.41..324 rows=19436 loops=1)
                            -> Table scan on big_trips  (cost=50286 rows=498612) (actual time=0.406..180 rows=500000 loops=1)
    -> Filter: (b.\`day\` = (a.\`day\` - interval 1 day))  (cost=0.25..2.5 rows=10) (actual time=137..137 rows=1 loops=4)
        -> Index lookup on b using <auto_key0> (day=(a.\`day\` - interval 1 day))  (cost=0.25..2.5 rows=10) (actual time=137..137 rows=1 loops=4)
            -> Materialize  (cost=0..0 rows=0) (actual time=548..548 rows=92 loops=1)
                -> Table scan on <temporary>  (actual time=548..548 rows=92 loops=1)
                    -> Aggregate using temporary table  (actual time=548..548 rows=92 loops=1)
                        -> Filter: (big_trips.\`status\` = 'completed')  (cost=50286 rows=49861) (actual time=0.407..302 rows=450438 loops=1)
                            -> Table scan on big_trips  (cost=50286 rows=498612) (actual time=0.406..190 rows=500000 loops=1)`,
        },
        {
          type: "list",
          items: [
            "**`Materialize CTE daily if needed` appears twice, but the second one says `(query plan printed elsewhere)` and `(never executed)`**: the CTE was built once (one scan of 500,000 trips, 92 daily rows), and the second reference reused the same temporary table, through an automatic index (`<auto_key0>`) on `day`.",
            "**The derived-table version scanned `big_trips` twice.** Interesting detail: it pushed `day >= '2026-10-28'` into `a` (only 19,436 rows aggregated, 4 groups), which a shared CTE can't do because `b` needs all the days. Still, two scans lost to one: 0.71 to 0.73 s over five runs, against 0.43 to 0.48 s for the CTE.",
            "**A CTE referenced only once is treated like a derived table**: merged if it can be, materialized otherwise. A CTE is not an optimization fence in MySQL, and it's not a cache across statements: it exists only for the statement that defines it.",
          ],
        },
        {
          type: "callout",
          tone: "warning",
          title: "A wrong result I hit on 8.0.45",
          text: "My first version of this query ended with `ORDER BY a.day DESC LIMIT 4` instead of the `WHERE`. With the CTE referenced twice it returned 2026-10-29, 2026-10-16, 2026-10-11 and 2026-08-14 (not the last four days), and its plan had no `Sort` node at all. The same query without `LIMIT` returned all 92 days in the right order; the two-derived-table version with `LIMIT` returned 10-31, 10-30, 10-29, 10-28; and adding a second sort key (`ORDER BY a.day DESC, a.revenue_paise`) to the CTE version fixed it. A single reference to the CTE (`SELECT ... FROM daily ORDER BY day DESC LIMIT 3`) was also correct. I didn't trace it further than that, but it looks like the optimizer wrongly treating the shared temporary table as already ordered. The lesson I take: check `EXPLAIN` for the `Sort` you expect on `ORDER BY ... LIMIT` queries over twice-used CTEs, and test report queries against an independent calculation.",
        },
      ],
    },
    {
      title: "Recursive CTEs: Referral Chains and a Calendar of Days",
      blocks: [
        {
          type: "paragraph",
          text: "A recursive CTE has two parts joined by `UNION ALL` (or `UNION`): an **anchor** `SELECT` that produces the starting rows, and a **recursive** `SELECT` that refers to the CTE itself. MySQL runs the anchor, then runs the recursive part against **only the rows produced by the previous iteration**, appends what it returns, and repeats until an iteration returns nothing. The rider referral tree on the small table, top-down and bottom-up:",
        },
        {
          type: "code",
          language: "sql",
          title: "referrals.sql",
          code: `-- who referred whom, top-down from the riders nobody referred
WITH RECURSIVE referral_tree AS (
  SELECT id, name, referred_by, 0 AS depth, CAST(name AS CHAR(200)) AS path
  FROM riders WHERE referred_by IS NULL
  UNION ALL
  SELECT r.id, r.name, r.referred_by, t.depth + 1, CONCAT(t.path, ' > ', r.name)
  FROM riders r JOIN referral_tree t ON r.referred_by = t.id
)
SELECT id, name, depth, path FROM referral_tree ORDER BY path;
-- bottom-up: Kabir's chain of referrers
WITH RECURSIVE chain AS (
  SELECT id, name, referred_by, 1 AS hop FROM riders WHERE name = 'Kabir'
  UNION ALL
  SELECT r.id, r.name, r.referred_by, c.hop + 1 FROM riders r JOIN chain c ON r.id = c.referred_by
)
SELECT * FROM chain;`,
        },
        {
          type: "output",
          text: `+------+--------+-------+-----------------------+
| id   | name   | depth | path                  |
+------+--------+-------+-----------------------+
|    1 | Asha   |     0 | Asha                  |
|    3 | Meera  |     1 | Asha > Meera          |
|    4 | Farhan |     2 | Asha > Meera > Farhan |
|    2 | Ravi   |     1 | Asha > Ravi           |
|    6 | Kabir  |     2 | Asha > Ravi > Kabir   |
|    5 | Priya  |     0 | Priya                 |
+------+--------+-------+-----------------------+
6 rows in set (0.01 sec)

+------+-------+-------------+------+
| id   | name  | referred_by | hop  |
+------+-------+-------------+------+
|    6 | Kabir |           2 |    1 |
|    2 | Ravi  |           1 |    2 |
|    1 | Asha  |        NULL |    3 |
+------+-------+-------------+------+
3 rows in set (0.00 sec)`,
        },
        {
          type: "list",
          items: [
            "**Sorting by `path` prints the tree in depth-first order**, because each path starts with its ancestors' path.",
            "**`CAST(name AS CHAR(200))` in the anchor is not decoration.** The anchor decides each column's type for the whole CTE. Here the paths happen to fit in `riders.name`'s `VARCHAR(40)`, so leaving the cast out gave the same result; on the driver chain below they don't.",
          ],
        },
        {
          type: "heading",
          text: "Driver referral chains on 20,000 drivers",
        },
        {
          type: "paragraph",
          text: "Every driver after the first 100 was referred by an earlier one, which makes a forest of referral trees. Who brought driver 19876 onto the platform, and who brought them? And how deep do the trees go?",
        },
        {
          type: "code",
          language: "sql",
          title: "driver_referrals.sql",
          code: `WITH RECURSIVE chain AS (
  SELECT id, referred_by, 1 AS hop, CAST(id AS CHAR(500)) AS path FROM big_drivers WHERE id = 19876
  UNION ALL
  SELECT d.id, d.referred_by, c.hop + 1, CONCAT(c.path, ' <- ', d.id)
  FROM big_drivers d JOIN chain c ON d.id = c.referred_by
)
SELECT hop, id, referred_by, path FROM chain;

WITH RECURSIVE tree AS (
  SELECT id, 0 AS depth FROM big_drivers WHERE referred_by IS NULL
  UNION ALL
  SELECT d.id, t.depth + 1 FROM big_drivers d JOIN tree t ON d.referred_by = t.id
)
SELECT depth, COUNT(*) AS drivers FROM tree GROUP BY depth ORDER BY depth;

-- the anchor decides the column type: name is VARCHAR(40)
WITH RECURSIVE chain AS (
  SELECT id, referred_by, name AS path FROM big_drivers WHERE id = 19876
  UNION ALL
  SELECT d.id, d.referred_by, CONCAT(c.path, ' <- ', d.name)
  FROM big_drivers d JOIN chain c ON d.id = c.referred_by
)
SELECT path FROM chain;`,
        },
        {
          type: "output",
          text: `+------+-------+-------------+-----------------------------------------------------------------------------------+
| hop  | id    | referred_by | path                                                                              |
+------+-------+-------------+-----------------------------------------------------------------------------------+
|    1 | 19876 |       14771 | 19876                                                                             |
|    2 | 14771 |       14111 | 19876 <- 14771                                                                    |
|    3 | 14111 |        5779 | 19876 <- 14771 <- 14111                                                           |
|    4 |  5779 |        3749 | 19876 <- 14771 <- 14111 <- 5779                                                   |
|    5 |  3749 |        2822 | 19876 <- 14771 <- 14111 <- 5779 <- 3749                                           |
|    6 |  2822 |         397 | 19876 <- 14771 <- 14111 <- 5779 <- 3749 <- 2822                                   |
|    7 |   397 |         288 | 19876 <- 14771 <- 14111 <- 5779 <- 3749 <- 2822 <- 397                            |
|    8 |   288 |         198 | 19876 <- 14771 <- 14111 <- 5779 <- 3749 <- 2822 <- 397 <- 288                     |
|    9 |   198 |         155 | 19876 <- 14771 <- 14111 <- 5779 <- 3749 <- 2822 <- 397 <- 288 <- 198              |
|   10 |   155 |          77 | 19876 <- 14771 <- 14111 <- 5779 <- 3749 <- 2822 <- 397 <- 288 <- 198 <- 155       |
|   11 |    77 |        NULL | 19876 <- 14771 <- 14111 <- 5779 <- 3749 <- 2822 <- 397 <- 288 <- 198 <- 155 <- 77 |
+------+-------+-------------+-----------------------------------------------------------------------------------+
11 rows in set (0.00 sec)

+-------+---------+
| depth | drivers |
+-------+---------+
|     0 |     100 |
|     1 |     502 |
|     2 |    1431 |
|     3 |    2498 |
|     4 |    3169 |
|     5 |    3356 |
|     6 |    3092 |
|     7 |    2389 |
|     8 |    1601 |
|     9 |     961 |
|    10 |     512 |
|    11 |     243 |
|    12 |      85 |
|    13 |      40 |
|    14 |      12 |
|    15 |       5 |
|    16 |       3 |
|    17 |       1 |
+-------+---------+
18 rows in set (0.11 sec)

ERROR 1406 (22001): Data too long for column 'path' at row 1`,
        },
        {
          type: "list",
          items: [
            "**The chain is 11 hops** up to driver 77, one of the 100 founders. Walking up is one primary-key lookup per hop.",
            "**The depth counts add up to exactly 20,000**: every driver is reachable from a founder, and the deepest is 17 referrals down.",
            "**Error 1406**: the anchor's `path` was `name`, a `VARCHAR(40)`, and `'driver-19876 <- driver-14771 <- ...'` passed 40 characters at the third hop. In strict mode (the default) that's an error; with strict mode off it would have been silently truncated. Cast anchor columns that grow to a size that fits the deepest case.",
          ],
        },
        {
          type: "paragraph",
          text: "How the forest query ran (`EXPLAIN ANALYZE`):",
        },
        {
          type: "output",
          text: `-> Sort: tree.depth  (actual time=236..236 rows=18 loops=1)
    -> Table scan on <temporary>  (actual time=236..236 rows=18 loops=1)
        -> Aggregate using temporary table  (actual time=236..236 rows=18 loops=1)
            -> Table scan on tree  (cost=4.55e+6..4.6e+6 rows=4.14e+6) (actual time=225..228 rows=20000 loops=1)
                -> Materialize recursive CTE tree  (cost=4.55e+6..4.55e+6 rows=4.14e+6) (actual time=225..225 rows=20000 loops=1)
                    -> Filter: (big_drivers.referred_by is null)  (cost=2130 rows=2034) (actual time=0.505..21.7 rows=100 loops=1)
                        -> Table scan on big_drivers  (cost=2130 rows=20336) (actual time=0.503..18.8 rows=20000 loops=1)
                    -> Repeat until convergence
                        -> Inner hash join (d.referred_by = t.id)  (cost=4.13e+6 rows=4.13e+6) (actual time=2.98..11 rows=1106 loops=18)
                            -> Table scan on d  (cost=0.152 rows=20336) (actual time=0.0912..7.13 rows=20000 loops=18)
                            -> Hash
                                -> Scan new records on t  (cost=231 rows=2033) (actual time=0.00121..0.0675 rows=1111 loops=18)`,
        },
        {
          type: "list",
          items: [
            "**`Materialize recursive CTE`**: the anchor ran once (100 founders), then **`Repeat until convergence`** ran the recursive part 18 times: 17 levels that produced rows and one that produced none, which ends the loop.",
            "**`Scan new records on t`** is the iteration rule in action: each round joins only the previous round's new rows (1,111 on average) to `big_drivers`, not the whole CTE so far.",
            "**`Table scan on d ... loops=18`**: there's no index on `referred_by`, so every round rebuilt a hash join over all 20,000 drivers. Fine at 18 rounds; with an index on `referred_by` each round would be lookups instead.",
            "**The optimizer's row estimate was 4.14 million**, against 20,000 real rows. It can't know how many rounds a recursion will take, which is one reason to keep recursive CTEs away from the start of a big join.",
          ],
        },
        {
          type: "heading",
          text: "A calendar of days for a zero-filled report",
        },
        {
          type: "paragraph",
          text: "A driver's daily earnings statement should have one line per day, including days with no trips. `GROUP BY DATE(...)` can't produce a row for a day that has no data. A recursive CTE can generate the days, and a `LEFT JOIN` fills them:",
        },
        {
          type: "code",
          language: "sql",
          title: "calendar.sql",
          code: `WITH RECURSIVE calendar AS (
  SELECT DATE '2026-10-01' AS day
  UNION ALL
  SELECT day + INTERVAL 1 DAY FROM calendar WHERE day < '2026-10-14'
)
SELECT c.day, COUNT(t.id) AS trips, COALESCE(SUM(t.fare_paise), 0) AS earned_paise
FROM calendar c
LEFT JOIN big_trips t ON t.driver_id = 4242 AND t.status = 'completed'
                     AND t.requested_at >= c.day AND t.requested_at < c.day + INTERVAL 1 DAY
GROUP BY c.day ORDER BY c.day;
-- the same report without the calendar: days with no trips simply vanish
SELECT DATE(requested_at) AS day, COUNT(*) AS trips, SUM(fare_paise) AS earned_paise
FROM big_trips WHERE driver_id = 4242 AND status = 'completed'
  AND requested_at >= '2026-10-01' AND requested_at < '2026-10-15'
GROUP BY day ORDER BY day;`,
        },
        {
          type: "output",
          text: `+------------+-------+--------------+
| day        | trips | earned_paise |
+------------+-------+--------------+
| 2026-10-01 |     0 |            0 |
| 2026-10-02 |     1 |         5729 |
| 2026-10-03 |     0 |            0 |
| 2026-10-04 |     0 |            0 |
| 2026-10-05 |     0 |            0 |
| 2026-10-06 |     0 |            0 |
| 2026-10-07 |     0 |            0 |
| 2026-10-08 |     0 |            0 |
| 2026-10-09 |     0 |            0 |
| 2026-10-10 |     0 |            0 |
| 2026-10-11 |     0 |            0 |
| 2026-10-12 |     0 |            0 |
| 2026-10-13 |     2 |        60916 |
| 2026-10-14 |     0 |            0 |
+------------+-------+--------------+
14 rows in set (0.24 sec)

+------------+-------+--------------+
| day        | trips | earned_paise |
+------------+-------+--------------+
| 2026-10-02 |     1 |         5729 |
| 2026-10-13 |     2 |        60916 |
+------------+-------+--------------+
2 rows in set (0.00 sec)`,
        },
        {
          type: "list",
          items: [
            "**14 rows against 2.** `COUNT(t.id)` (not `COUNT(*)`) counts 0 for days whose `LEFT JOIN` found nothing, and `COALESCE` turns the `NULL` sum into 0, as GROUP BY, HAVING and Aggregate Functions explained.",
            "**The join condition is a half-open range on the raw column** (`>= day AND < day + 1`) instead of `DATE(requested_at) = c.day`, so `idx_driver` still finds driver 4242's trips. The date boundaries are the server's time zone; the IST/UTC split from the previous lesson applies here too.",
          ],
        },
        {
          type: "heading",
          text: "cte_max_recursion_depth",
        },
        {
          type: "code",
          language: "sql",
          title: "depth.sql",
          code: `SELECT @@cte_max_recursion_depth;
-- a year of days: 365 rows
WITH RECURSIVE calendar AS (
  SELECT DATE '2026-01-01' AS day UNION ALL SELECT day + INTERVAL 1 DAY FROM calendar WHERE day < '2026-12-31'
) SELECT COUNT(*), MIN(day), MAX(day) FROM calendar;
-- three years of days
WITH RECURSIVE calendar AS (
  SELECT DATE '2024-01-01' AS day UNION ALL SELECT day + INTERVAL 1 DAY FROM calendar WHERE day < '2026-12-31'
) SELECT COUNT(*), MIN(day), MAX(day) FROM calendar;
-- raise the limit for this statement only
WITH RECURSIVE calendar AS (
  SELECT DATE '2024-01-01' AS day UNION ALL SELECT day + INTERVAL 1 DAY FROM calendar WHERE day < '2026-12-31'
) SELECT /*+ SET_VAR(cte_max_recursion_depth = 2000) */ COUNT(*), MIN(day), MAX(day) FROM calendar;`,
        },
        {
          type: "output",
          text: `+---------------------------+
| @@cte_max_recursion_depth |
+---------------------------+
|                      1000 |
+---------------------------+

+----------+------------+------------+
| COUNT(*) | MIN(day)   | MAX(day)   |
+----------+------------+------------+
|      365 | 2026-01-01 | 2026-12-31 |
+----------+------------+------------+

ERROR 3636 (HY000): Recursive query aborted after 1001 iterations. Try increasing @@cte_max_recursion_depth to a larger value.

+----------+------------+------------+
| COUNT(*) | MIN(day)   | MAX(day)   |
+----------+------------+------------+
|     1096 | 2024-01-01 | 2026-12-31 |
+----------+------------+------------+`,
        },
        {
          type: "list",
          items: [
            "**The limit counts iterations, not rows.** A calendar needs one iteration per day, so 1,096 days (2024 is a leap year) needs 1,095 iterations and failed at 1,001. The tree above needed only 18 iterations for 20,000 rows.",
            "**`SET SESSION cte_max_recursion_depth = 2000` works, and so does the `SET_VAR` hint**, which I'd prefer: it applies to one statement and can't leak into the next query on a pooled connection. The hint worked both in the outer `SELECT` and in the anchor `SELECT`.",
            "**The limit is a guard, not a tuning knob.** Its job is to stop an accidental infinite loop. Raise it only when you can say why the recursion is legitimately deeper, and by how much. For long number ranges, joining a small digits table to itself (10 x 10 x 10 ...) needs no recursion at all.",
          ],
        },
        {
          type: "heading",
          text: "A referral cycle, and how to survive one",
        },
        {
          type: "paragraph",
          text: "Real data has loops: a bad import sets Asha as \"referred by\" Kabir, who was referred (through Ravi) by Asha. Walking up from Kabir never reaches a `NULL`:",
        },
        {
          type: "code",
          language: "sql",
          title: "cycle.sql",
          code: `CREATE TABLE riders_cycle AS SELECT * FROM riders;
UPDATE riders_cycle SET referred_by = 6 WHERE id = 1;   -- bad data: Asha "referred by" Kabir
WITH RECURSIVE chain AS (
  SELECT id, name, referred_by, 1 AS hop FROM riders_cycle WHERE name = 'Kabir'
  UNION ALL
  SELECT r.id, r.name, r.referred_by, c.hop + 1 FROM riders_cycle r JOIN chain c ON r.id = c.referred_by
)
SELECT * FROM chain;
-- carry the visited ids and stop when one repeats
WITH RECURSIVE chain AS (
  SELECT id, name, referred_by, 1 AS hop, CAST(CONCAT(',', id, ',') AS CHAR(1000)) AS seen, 0 AS is_cycle
  FROM riders_cycle WHERE name = 'Kabir'
  UNION ALL
  SELECT r.id, r.name, r.referred_by, c.hop + 1, CONCAT(c.seen, r.id, ','),
         LOCATE(CONCAT(',', r.id, ','), c.seen) > 0
  FROM riders_cycle r JOIN chain c ON r.id = c.referred_by
  WHERE c.is_cycle = 0
)
SELECT id, name, hop, seen, is_cycle FROM chain;`,
        },
        {
          type: "output",
          text: `ERROR 3636 (HY000): Recursive query aborted after 1001 iterations. Try increasing @@cte_max_recursion_depth to a larger value.

+------+-------+------+-----------+----------+
| id   | name  | hop  | seen      | is_cycle |
+------+-------+------+-----------+----------+
|    6 | Kabir |    1 | ,6,       |        0 |
|    2 | Ravi  |    2 | ,6,2,     |        0 |
|    1 | Asha  |    3 | ,6,2,1,   |        0 |
|    6 | Kabir |    4 | ,6,2,1,6, |        1 |
+------+-------+------+-----------+----------+`,
        },
        {
          type: "list",
          items: [
            "**Without a guard the cycle runs until the depth limit**: error 3636 again, this time doing its real job. Raising the limit here would only make the failure slower.",
            "**The visited-path guard** stops one step after the repeat and flags it, so the query both terminates and reports the bad row (Kabir appears twice). `UNION DISTINCT` instead of `UNION ALL` doesn't help when each row carries a growing `hop` or `path`, because no two rows are ever identical.",
          ],
        },
        {
          type: "heading",
          text: "What the recursive part may not contain",
        },
        {
          type: "code",
          language: "sql",
          title: "rules.sql",
          code: `WITH RECURSIVE t AS (SELECT 1 AS n UNION ALL SELECT MAX(n) + 1 FROM t WHERE n < 5) SELECT * FROM t;
WITH RECURSIVE t AS (SELECT 1 AS n UNION ALL SELECT n + 1 FROM t WHERE n < 5 ORDER BY n DESC) SELECT * FROM t;
WITH RECURSIVE t AS (SELECT 1 AS n UNION ALL SELECT t1.n + 1 FROM t t1 JOIN t t2 ON t1.n = t2.n WHERE t1.n < 5) SELECT * FROM t;
WITH RECURSIVE t AS (SELECT 1 AS n UNION ALL SELECT n + 1 FROM t WHERE n < 5 LIMIT 3) SELECT * FROM t;`,
        },
        {
          type: "output",
          text: `ERROR 3575 (HY000): Recursive Common Table Expression 't' can contain neither aggregation nor window functions in recursive query block
ERROR 1235 (42000): This version of MySQL doesn't yet support 'ORDER BY over UNION in recursive Common Table Expression'
ERROR 3577 (HY000): In recursive query block of Recursive Common Table Expression 't', the recursive table must be referenced only once, and not in any subquery
+------+
| n    |
+------+
|    1 |
|    2 |
|    3 |
+------+`,
        },
        {
          type: "paragraph",
          text: "No aggregates or window functions in the recursive block (aggregate afterwards, in the outer query, as the depth count did), no `ORDER BY` over the `UNION`, and only one reference to the CTE in the recursive block. `LIMIT` is allowed since 8.0.19 and caps the total rows, which makes a cheap loop guard when you know the maximum size.",
        },
      ],
    },
    {
      title: "UPDATE and DELETE with Subqueries: Error 1093",
      blocks: [
        {
          type: "paragraph",
          text: "A payment webhook retried twice and inserted duplicate captured payments for trips 104 and 107. The clean-up keeps the first captured payment of each kind per trip and deletes the rest. The direct way reads the table it's deleting from:",
        },
        {
          type: "code",
          language: "sql",
          title: "dedupe.sql",
          code: `CREATE TABLE pay AS SELECT * FROM payments;
ALTER TABLE pay ADD PRIMARY KEY (id);
INSERT INTO pay VALUES (8, 104, 'upi', 15000, 'captured'), (9, 107, 'upi', 12000, 'captured');

DELETE FROM pay
WHERE status = 'captured'
  AND id NOT IN (SELECT MIN(id) FROM pay WHERE status = 'captured' GROUP BY trip_id, method, amount_paise);

-- workaround: wrap the subquery in a derived table
DELETE FROM pay
WHERE status = 'captured'
  AND id NOT IN (SELECT keep_id FROM (SELECT MIN(id) AS keep_id FROM pay WHERE status = 'captured'
                                      GROUP BY trip_id, method, amount_paise) AS keep);
SELECT * FROM pay ORDER BY trip_id, id;`,
        },
        {
          type: "output",
          text: `ERROR 1093 (HY000): You can't specify target table 'pay' for update in FROM clause

Query OK, 2 rows affected (0.04 sec)

+----+---------+--------+--------------+----------+
| id | trip_id | method | amount_paise | status   |
+----+---------+--------+--------------+----------+
|  1 |     101 | card   |        24000 | captured |
|  2 |     102 | wallet |        10000 | captured |
|  3 |     102 | card   |         8000 | captured |
|  4 |     103 | card   |        31000 | failed   |
|  5 |     103 | card   |        31000 | captured |
|  6 |     104 | upi    |        15000 | captured |
|  7 |     107 | upi    |        12000 | captured |
+----+---------+--------+--------------+----------+
7 rows in set (0.00 sec)`,
        },
        {
          type: "list",
          items: [
            "**Error 1093**: MySQL refuses a subquery that reads the table being modified, because deleting rows while a subquery is still reading them could change the subquery's answer midway.",
            "**Wrapping it in a derived table works because the derived table is materialized first**: the `MIN(id)` list is computed into a temporary table, then the `DELETE` runs against a fixed list. Payments 8 and 9 were deleted; the split payment for trip 102 (wallet plus card) survived.",
            "**My first version grouped only by `trip_id`**, and it deleted 3 rows: the two duplicates and payment 3, the card half of trip 102's legitimate split payment. The workaround fixed the error, not the logic. Before running a `DELETE` with a subquery, run the subquery as a `SELECT` and look at what it keeps.",
          ],
        },
        {
          type: "paragraph",
          text: "Does a derived table that could be merged bring the error back? MySQL 8.0 avoids that: when merging would recreate the conflict, it materializes instead. A CTE works the same way, and a multi-table `DELETE` with a self-join avoids subqueries altogether:",
        },
        {
          type: "code",
          language: "sql",
          title: "dml_forms.sql",
          code: `EXPLAIN UPDATE pay SET status = 'refunded'
WHERE id IN (SELECT id FROM (SELECT id FROM pay WHERE method = 'wallet') AS w);

WITH w AS (SELECT id FROM pay WHERE method = 'wallet')
UPDATE pay SET status = 'refunded' WHERE id IN (SELECT id FROM w);

-- on a fresh copy with the two duplicates: delete each row that has an older twin
DELETE dup FROM pay AS dup
JOIN pay AS keep ON keep.trip_id = dup.trip_id AND keep.method = dup.method
                AND keep.amount_paise = dup.amount_paise AND keep.status = 'captured'
                AND keep.id < dup.id
WHERE dup.status = 'captured';`,
        },
        {
          type: "output",
          text: `+----+--------------+-------------+------------+--------+---------------+---------+---------+----------------+------+----------+-------------+
| id | select_type  | table       | partitions | type   | possible_keys | key     | key_len | ref            | rows | filtered | Extra       |
+----+--------------+-------------+------------+--------+---------------+---------+---------+----------------+------+----------+-------------+
|  1 | PRIMARY      | <subquery2> | NULL       | ALL    | NULL          | NULL    | NULL    | NULL           | NULL |   100.00 | NULL        |
|  1 | UPDATE       | pay         | NULL       | eq_ref | PRIMARY       | PRIMARY | 4       | <subquery2>.id |    1 |   100.00 | NULL        |
|  2 | MATERIALIZED | <derived3>  | NULL       | ALL    | NULL          | NULL    | NULL    | NULL           |    2 |   100.00 | NULL        |
|  3 | DERIVED      | pay         | NULL       | ALL    | NULL          | NULL    | NULL    | NULL           |    7 |    14.29 | Using where |
+----+--------------+-------------+------------+--------+---------------+---------+---------+----------------+------+----------+-------------+

Query OK, 0 rows affected (0.01 sec)
Rows matched: 1  Changed: 0  Warnings: 0

Query OK, 2 rows affected (0.03 sec)`,
        },
        {
          type: "list",
          items: [
            "**`DERIVED` for `pay` in the plan**: the simple derived table (no `GROUP BY`) was materialized, not merged, because merging it would have put `pay` back into the subquery. The update itself ran as a semi join (`<subquery2>` driving an `eq_ref` on `PRIMARY`).",
            "**The CTE form ran without error** (`Changed: 0` because the wallet payment was already refunded by the previous statement).",
            "**The self-join `DELETE` removed the same 2 duplicates** and left payments 1, 2, 3, 5, 6, 7 captured. It's often the clearest form for de-duplication: \"delete a row if an older identical row exists\".",
          ],
        },
      ],
    },
    {
      title: "Dynamic IN Lists from Java",
      blocks: [
        {
          type: "paragraph",
          text: "The application side of `IN`: a payout service receives a list of driver ids (from a batch file, a UI multi-select, another service) and needs their trips. The list's length varies per call. Three ways to send it safely, measured from Java 21 with Connector/J 9.5.0 against the same server:",
        },
        {
          type: "code",
          language: "java",
          title: "DriverIdLists.java",
          code: `import java.sql.*;
import java.util.*;
import java.util.stream.*;

public class DriverIdLists {
    static final String URL = "jdbc:mysql://127.0.0.1:33306/mysql_subqueries_and_ctes?user=root&password=lesson";

    // 1. IN list with one placeholder per id
    static long viaPlaceholders(Connection c, List<Integer> ids) throws SQLException {
        String marks = String.join(",", Collections.nCopies(ids.size(), "?"));
        String sql = "SELECT COUNT(*) FROM big_trips WHERE driver_id IN (" + marks + ")";
        try (PreparedStatement ps = c.prepareStatement(sql)) {
            for (int i = 0; i < ids.size(); i++) ps.setInt(i + 1, ids.get(i));
            try (ResultSet rs = ps.executeQuery()) { rs.next(); return rs.getLong(1); }
        }
    }

    // 2. one JSON parameter, unpacked by JSON_TABLE on the server
    static long viaJsonTable(Connection c, List<Integer> ids) throws SQLException {
        String sql = """
            SELECT COUNT(*) FROM big_trips
            WHERE driver_id IN (SELECT j.id FROM JSON_TABLE(?, '$[*]' COLUMNS (id INT PATH '$')) AS j)""";
        String json = ids.stream().map(String::valueOf).collect(Collectors.joining(",", "[", "]"));
        try (PreparedStatement ps = c.prepareStatement(sql)) {
            ps.setString(1, json);
            try (ResultSet rs = ps.executeQuery()) { rs.next(); return rs.getLong(1); }
        }
    }

    // 3. temporary table filled with a JDBC batch, then a join
    static long viaTempTable(Connection c, List<Integer> ids) throws SQLException {
        try (Statement st = c.createStatement()) {
            st.execute("CREATE TEMPORARY TABLE IF NOT EXISTS tmp_driver_ids (id INT PRIMARY KEY)");
            st.execute("TRUNCATE TABLE tmp_driver_ids");
        }
        try (PreparedStatement ins = c.prepareStatement("INSERT INTO tmp_driver_ids (id) VALUES (?)")) {
            for (int id : ids) { ins.setInt(1, id); ins.addBatch(); }
            ins.executeBatch();
        }
        try (Statement st = c.createStatement();
             ResultSet rs = st.executeQuery(
                 "SELECT COUNT(*) FROM big_trips t JOIN tmp_driver_ids x ON x.id = t.driver_id")) {
            rs.next(); return rs.getLong(1);
        }
    }

    interface Way { long run(Connection c, List<Integer> ids) throws SQLException; }

    static void time(Connection c, String label, Way way, List<Integer> ids) throws SQLException {
        long best = Long.MAX_VALUE, result = 0;
        for (int r = 0; r < 5; r++) {
            long t0 = System.nanoTime();
            result = way.run(c, ids);
            best = Math.min(best, System.nanoTime() - t0);
        }
        System.out.printf("%-22s ids=%,6d  trips=%,7d  best of 5: %6.1f ms%n", label, ids.size(), result, best / 1e6);
    }

    public static void main(String[] args) throws Exception {
        Random rnd = new Random(42);
        try (Connection c = DriverManager.getConnection(URL + "&rewriteBatchedStatements=true")) {
            for (int n : new int[] {10, 1_000, 10_000}) {
                List<Integer> ids = rnd.ints(1, 20_001).distinct().limit(n).boxed().toList();
                time(c, "IN (?, ?, ...)", DriverIdLists::viaPlaceholders, ids);
                time(c, "JSON_TABLE(?)", DriverIdLists::viaJsonTable, ids);
                time(c, "temporary table", DriverIdLists::viaTempTable, ids);
            }

            // empty list: "IN ()" is a syntax error
            try {
                viaPlaceholders(c, List.of());
            } catch (SQLException e) {
                System.out.println("empty IN list -> " + e.getErrorCode() + ": " + e.getMessage());
            }
            System.out.println("empty JSON array -> trips=" + viaJsonTable(c, List.of()));

            // the string-concatenation version, fed a "driver id list" from a query parameter
            String fromRequest = "4242) OR (1=1";
            try (Statement st = c.createStatement();
                 ResultSet rs = st.executeQuery("SELECT COUNT(*) FROM big_trips WHERE driver_id IN (" + fromRequest + ")")) {
                rs.next();
                System.out.println("concatenated IN list with '" + fromRequest + "' -> trips=" + rs.getLong(1));
            }
        }

        // server-side prepared statements have a hard limit on placeholders
        List<Integer> many = IntStream.rangeClosed(1, 70_000).boxed().toList();
        try (Connection c = DriverManager.getConnection(URL)) {
            System.out.println("70,000 ids, client-side prepare -> trips=" + viaPlaceholders(c, many));
        }
        for (String props : List.of("&useServerPrepStmts=true", "&useServerPrepStmts=true&emulateUnsupportedPstmts=false")) {
            try (Connection c = DriverManager.getConnection(URL + props)) {
                System.out.println("70,000 ids, " + props + " -> trips=" + viaPlaceholders(c, many));
            } catch (SQLException e) {
                System.out.println("70,000 ids, " + props + " -> " + e.getErrorCode() + ": " + e.getMessage());
            }
        }
    }
}`,
        },
        {
          type: "code",
          language: "bash",
          code: "java -Xmx256m -cp ~/.m2/repository/com/mysql/mysql-connector-j/9.5.0/mysql-connector-j-9.5.0.jar DriverIdLists.java",
        },
        {
          type: "output",
          text: `IN (?, ?, ...)         ids=    10  trips=    234  best of 5:    2.5 ms
JSON_TABLE(?)          ids=    10  trips=    234  best of 5:    2.4 ms
temporary table        ids=    10  trips=    234  best of 5:    8.0 ms
IN (?, ?, ...)         ids= 1,000  trips= 24,460  best of 5:   29.2 ms
JSON_TABLE(?)          ids= 1,000  trips= 24,460  best of 5:   19.6 ms
temporary table        ids= 1,000  trips= 24,460  best of 5:   24.9 ms
IN (?, ?, ...)         ids=10,000  trips=244,949  best of 5:  168.9 ms
JSON_TABLE(?)          ids=10,000  trips=244,949  best of 5:  105.8 ms
temporary table        ids=10,000  trips=244,949  best of 5:  169.9 ms
empty IN list -> 1064: You have an error in your SQL syntax; check the manual that corresponds to your MySQL server version for the right syntax to use near ')' at line 1
empty JSON array -> trips=0
concatenated IN list with '4242) OR (1=1' -> trips=500000
70,000 ids, client-side prepare -> trips=490093
70,000 ids, &useServerPrepStmts=true -> trips=490093
70,000 ids, &useServerPrepStmts=true&emulateUnsupportedPstmts=false -> 1390: Prepared statement contains too many placeholders`,
        },
        {
          type: "list",
          items: [
            "**All three are safe and agree on every count.** For 10 ids the placeholder list and `JSON_TABLE` were about equal (2.2 to 2.6 ms over two runs) and the temporary table cost three extra round trips (8 to 8.7 ms). At 10,000 ids `JSON_TABLE` was fastest (106 to 113 ms against 169 to 171 ms for the other two, two runs).",
            "**`JSON_TABLE` becomes a semi join**: its plan is `Materialize table function`, then `Materialize with deduplication`, then a `Covering index lookup on big_trips using idx_driver` per id. Duplicate ids in the JSON are removed for free, and the SQL text is the same for every list length, so it's one prepared statement and one entry in the slow log digest, not a different query per size.",
            "**A literal `IN (4242, 17, 9001)` is planned as a range scan** (`Covering index range scan ... over (driver_id = 17) OR (driver_id = 4242) OR (driver_id = 9001)`). Above `eq_range_index_dive_limit` (200 values by default) the optimizer stops diving into the index per value and estimates from statistics, and a very long list can exceed `range_optimizer_max_mem_size` (8 MB here), after which the range plan is abandoned.",
            "**An empty list is a syntax error** with placeholders (`IN ()`); with `JSON_TABLE`, `[]` simply matches nothing. Either way, return early in Java for an empty list rather than making a round trip.",
            "**String concatenation is SQL injection**: an \"id list\" of `4242) OR (1=1` returned all 500,000 trips. Never build the list from strings, even when you \"know\" they're numbers.",
            "**65,535 placeholders is a server limit** for server-side prepared statements (the count is a 16-bit field in the protocol). Connector/J's default is client-side preparation, which has no such limit. With `useServerPrepStmts=true` the driver **silently fell back** to client-side for 70,000 placeholders; only with `emulateUnsupportedPstmts=false` did error 1390 surface. A list that big belongs in `JSON_TABLE` or a temporary table anyway.",
            "In Spring, `NamedParameterJdbcTemplate` expands a `Collection` parameter into `?, ?, ...` (method 1); Hibernate does the same and has `in_clause_parameter_padding` to round list sizes up to powers of two so fewer distinct statements reach the plan cache.",
          ],
        },
      ],
    },
    {
      title: "Execution Flow, Step by Step",
      blocks: [
        {
          type: "paragraph",
          text: "Tracing `SELECT COUNT(*) FROM big_drivers d WHERE d.id IN (SELECT driver_id FROM big_trips WHERE fare_paise > 44900)` from text to result:",
        },
        {
          type: "list",
          ordered: true,
          items: [
            "**Parse and resolve.** Two query blocks: `select#1` (drivers) and `select#2` (the subquery). Names are resolved; `driver_id` belongs to `big_trips`, so the subquery isn't correlated as written.",
            "**Transform (prepare phase).** The `IN` is in `WHERE`, AND-ed at the top level, with no `GROUP BY`, aggregate, `LIMIT` or `UNION` in the subquery, and `semijoin=on`: the optimizer converts it into a semi join (`\"from\": \"IN (SELECT)\", \"to\": \"semijoin\"`), adding the decorrelated predicate `d.id = big_trips.driver_id`. Had it been `EXISTS`, the same happens since 8.0.16; `NOT EXISTS` would become an anti join.",
            "**Pullout check.** Is the subquery's table unique on the join column? `driver_id` isn't, so `pulled_out_semijoin_tables` is empty and duplicates must be handled.",
            "**Join order and strategy search.** For each candidate order the optimizer costs the applicable strategies: FirstMatch 180,324, MaterializeLookup 70,997, DuplicatesWeedout 199,335 for drivers-first; LooseScan, MaterializeScan and DuplicatesWeedout for trips-first, pruned. It picks MaterializeLookup.",
            "**Execution, materialization.** Table scan of `big_trips` (500,000 rows), keep `fare_paise > 44900` (1,116), drop `NULL` driver ids (1,097), insert into an internal temporary table with a unique key (`<auto_distinct_key>`), which deduplicates to 1,060 rows. 116 ms of the 126.",
            "**Execution, lookup.** Covering scan of `big_drivers.PRIMARY` (20,000 ids); for each, a unique-key lookup in the temporary table: 1,060 hits.",
            "**Aggregate and return** `COUNT(*) = 1060`. The temporary table is dropped with the statement. Nothing is cached for the next execution; a second run materializes again.",
          ],
        },
      ],
    },
    {
      title: "Syntax at a Glance",
      blocks: [
        {
          type: "code",
          language: "sql",
          title: "tour.sql",
          code: `-- scalar subquery: one value
SELECT name, (SELECT COUNT(*) FROM trips t WHERE t.driver_id = d.id) AS trips FROM drivers d ORDER BY id;
-- IN / NOT EXISTS / comparison with ANY and ALL
SELECT name FROM riders WHERE id IN (SELECT rider_id FROM trips WHERE status = 'cancelled');
SELECT name FROM riders r WHERE NOT EXISTS (SELECT 1 FROM trips t WHERE t.rider_id = r.id);
SELECT id, fare_paise FROM trips WHERE fare_paise > ALL (SELECT fare_paise FROM trips WHERE driver_id = 3);
SELECT id, fare_paise FROM trips WHERE fare_paise = ANY (SELECT fare_paise FROM trips WHERE driver_id = 3);
-- derived table, CTE, recursive CTE
SELECT city, AVG(n) AS avg_trips
FROM (SELECT r.city, COUNT(t.id) AS n FROM riders r LEFT JOIN trips t ON t.rider_id = r.id GROUP BY r.id, r.city) x
GROUP BY city;
WITH busy AS (SELECT driver_id FROM trips GROUP BY driver_id HAVING COUNT(*) >= 2)
SELECT d.name FROM drivers d JOIN busy b ON b.driver_id = d.id;
WITH RECURSIVE n AS (SELECT 1 AS i UNION ALL SELECT i + 1 FROM n WHERE i < 3) SELECT * FROM n;`,
        },
        {
          type: "output",
          text: `+--------+-------+
| name   | trips |
+--------+-------+
| Vikram |     2 |
| Sunita |     1 |
| Arjun  |     3 |
| Neha   |     0 |
| Imran  |     1 |
+--------+-------+
+--------+
| name   |
+--------+
| Ravi   |
| Farhan |
+--------+
+-------+
| name  |
+-------+
| Priya |
| Kabir |
+-------+
+-----+------------+
| id  | fare_paise |
+-----+------------+
| 101 |      24000 |
| 102 |      18000 |
| 103 |      31000 |
+-----+------------+
+-----+------------+
| id  | fare_paise |
+-----+------------+
| 104 |      15000 |
| 105 |          0 |
| 106 |          0 |
| 107 |      12000 |
| 108 |          0 |
+-----+------------+
+-----------+-----------+
| city      | avg_trips |
+-----------+-----------+
| Kolkata   |    1.3333 |
| Bengaluru |    2.0000 |
| Pune      |    0.0000 |
+-----------+-----------+
+--------+
| name   |
+--------+
| Vikram |
| Arjun  |
+--------+
+------+
| i    |
+------+
|    1 |
|    2 |
|    3 |
+------+`,
        },
        {
          type: "list",
          items: [
            "**`COUNT(*)` in a correlated scalar subquery returns 0, not `NULL`**, for Neha: an aggregate without `GROUP BY` always returns one row. `SUM` there would return `NULL`.",
            "**`> ALL` means greater than the maximum** (Arjun's fares are 15,000, 0 and 12,000). Against an empty subquery, `> ALL` is true for every row, which surprises people.",
            "**`= ANY` is `IN`**, and it caught trips 105, 106 and 108 because Arjun's cancelled trip has fare 0 like theirs. A subquery's rows are values; it doesn't know which trip they came from.",
          ],
        },
        {
          type: "table",
          headers: ["Form", "Notes"],
          rows: [
            ["`(SELECT ...)` as an expression", "Scalar; `NULL` when empty; error 1242 for more than one row"],
            ["`(a, b) = (SELECT x, y ...)`", "Row subquery; `NULL` in any column makes the comparison unknown"],
            ["`x [NOT] IN (SELECT ...)`", "Semi/anti join when possible; `NOT IN` needs non-`NULL` values"],
            ["`[NOT] EXISTS (SELECT ...)`", "Select list ignored; prefer for \"not in\" questions"],
            ["`x op ANY / SOME / ALL (SELECT ...)`", "`= ANY` is `IN`; `<> ALL` is `NOT IN` (same `NULL` trap)"],
            ["`FROM (SELECT ...) AS alias`", "Alias mandatory (error 1248); merged or materialized"],
            ["`JOIN LATERAL (SELECT ...) AS x ON TRUE`", "8.0.14; may refer to earlier tables; re-run per row"],
            ["`WITH a AS (...), b AS (...) SELECT ...`", "Later CTEs may use earlier ones; also before `UPDATE`/`DELETE`"],
            ["`WITH RECURSIVE x (cols) AS (anchor UNION ALL step)`", "Iterates on new rows; `cte_max_recursion_depth` default 1000"],
            ["`/*+ SEMIJOIN(@q FIRSTMATCH) */ ... /*+ QB_NAME(q) */`", "Restrict strategies; also `NO_SEMIJOIN`, `NO_MERGE`, `SUBQUERY(INTOEXISTS)`"],
          ],
        },
      ],
    },
    {
      title: "Examples",
      blocks: [
        {
          type: "heading",
          text: "Example 1: driver top-ups against the city average, with two CTEs",
        },
        {
          type: "paragraph",
          text: "A guaranteed-earnings scheme tops up any driver who earned less than half their city's average in October. Two dependent aggregates (per driver, then per city over the per-driver numbers) are awkward as nested subqueries and natural as CTEs:",
        },
        {
          type: "code",
          language: "sql",
          title: "topups.sql",
          code: `WITH driver_month AS (
  SELECT d.id, d.city, COALESCE(SUM(t.fare_paise), 0) AS earned_paise
  FROM big_drivers d
  LEFT JOIN big_trips t ON t.driver_id = d.id AND t.status = 'completed'
                       AND t.requested_at >= '2026-10-01' AND t.requested_at < '2026-11-01'
  GROUP BY d.id, d.city
),
city_avg AS (
  SELECT city, AVG(earned_paise) AS avg_paise FROM driver_month GROUP BY city
)
SELECT m.city, ROUND(c.avg_paise) AS city_avg_paise,
       COUNT(*) AS drivers,
       SUM(m.earned_paise < 0.5 * c.avg_paise) AS below_half_avg,
       SUM(GREATEST(0, ROUND(0.5 * c.avg_paise) - m.earned_paise)) AS top_up_paise
FROM driver_month m JOIN city_avg c ON c.city = m.city
GROUP BY m.city, c.avg_paise
ORDER BY m.city;`,
        },
        {
          type: "output",
          text: `+-----------+----------------+---------+----------------+--------------+
| city      | city_avg_paise | drivers | below_half_avg | top_up_paise |
+-----------+----------------+---------+----------------+--------------+
| Bengaluru |         185430 |    4043 |            377 |      9492736 |
| Delhi     |         184976 |    4072 |            416 |     11283605 |
| Kolkata   |         185382 |    3913 |            384 |      9940855 |
| Mumbai    |         186015 |    3937 |            391 |      9321879 |
| Pune      |         186519 |    4035 |            396 |     10566834 |
+-----------+----------------+---------+----------------+--------------+
5 rows in set (2.93 sec)`,
        },
        {
          type: "list",
          items: [
            "**`driver_month` is used twice** (by `city_avg` and by the final join), so it's materialized once. The `LEFT JOIN` keeps drivers with no October trips at 0, which matters: they're exactly the ones who need a top-up, and an inner join would have dropped them and raised every city's average.",
            "**The conditions on trips are in `ON`, not `WHERE`**, for the reason Joins: INNER, LEFT, Self and Anti Joins measured: a `WHERE` on the right table would turn the `LEFT JOIN` into an inner join.",
            "2.93 s is the per-driver join over 450,438 completed trips; for a monthly batch job that's fine, and Window Functions: ROW_NUMBER, RANK, LAG and Running Totals shows `AVG(...) OVER (PARTITION BY city)` replacing the second CTE.",
          ],
        },
        {
          type: "heading",
          text: "Example 2: referral downline sizes with a recursive CTE",
        },
        {
          type: "paragraph",
          text: "Referral bonuses depend on how many people each rider or driver brought in, directly and indirectly. Carry the starting referrer (`root`) through the recursion, then aggregate outside it:",
        },
        {
          type: "code",
          language: "sql",
          title: "downline.sql",
          code: `WITH RECURSIVE downline AS (
  SELECT referred_by AS root, id AS member, 1 AS level FROM riders WHERE referred_by IS NOT NULL
  UNION ALL
  SELECT d.root, r.id, d.level + 1 FROM riders r JOIN downline d ON r.referred_by = d.member
)
SELECT r.name, COUNT(*) AS downline_size, SUM(level = 1) AS direct, MAX(level) AS deepest
FROM downline JOIN riders r ON r.id = downline.root
GROUP BY r.id, r.name ORDER BY downline_size DESC, r.name;

WITH RECURSIVE downline AS (
  SELECT referred_by AS root, id AS member, 1 AS level FROM big_drivers WHERE referred_by IS NOT NULL
  UNION ALL
  SELECT d.root, x.id, d.level + 1 FROM big_drivers x JOIN downline d ON x.referred_by = d.member
)
SELECT root AS driver_id, COUNT(*) AS downline_size, SUM(level = 1) AS direct, MAX(level) AS deepest
FROM downline GROUP BY root ORDER BY downline_size DESC LIMIT 5;`,
        },
        {
          type: "output",
          text: `+-------+---------------+--------+---------+
| name  | downline_size | direct | deepest |
+-------+---------------+--------+---------+
| Asha  |             4 |      2 |       2 |
| Meera |             1 |      1 |       1 |
| Ravi  |             1 |      1 |       1 |
+-------+---------------+--------+---------+
3 rows in set (0.01 sec)

+-----------+---------------+--------+---------+
| driver_id | downline_size | direct | deepest |
+-----------+---------------+--------+---------+
|        64 |          1160 |      8 |      12 |
|        12 |          1115 |      8 |      13 |
|        67 |           771 |      5 |      13 |
|       137 |           713 |      9 |      12 |
|        37 |           682 |      6 |      11 |
+-----------+---------------+--------+---------+
5 rows in set (0.20 sec)`,
        },
        {
          type: "list",
          items: [
            "**Asha's downline is Ravi, Meera (direct), Kabir and Farhan (second level)**: 4, two direct, two levels deep. Riders with no referrals don't appear, because they're never a `root`.",
            "**Driver 64 directly referred only 8 drivers but has 1,160 in their tree.** The anchor starts one row per referral edge and each row keeps its `root`, so the CTE holds one row per (ancestor, descendant) pair; the aggregation happens outside the recursion, where it's allowed.",
            "The pair count grows with depth times size, so on a graph with millions of members this is a batch job, not a request-time query.",
          ],
        },
      ],
    },
    {
      title: "When to Use Which",
      blocks: [
        {
          type: "table",
          headers: ["Need", "Use", "Avoid"],
          rows: [
            ["Rows that have at least one match", "`EXISTS` or `IN` (same plan in 8.0)", "`JOIN` + `DISTINCT` (builds the duplicates first)"],
            ["Rows that have no match", "`NOT EXISTS`, or `LEFT JOIN ... IS NULL`", "`NOT IN` on any nullable column"],
            ["A value per outer row, outer set small and the inner lookup indexed", "Correlated scalar subquery or `LATERAL`", "Grouping the whole child table for a few rows"],
            ["Values per outer row for most of a big table", "Join to a grouped derived table or CTE", "Correlated subquery in `WHERE` (`loops=` table size)"],
            ["Several aggregates of the same child rows", "One `LATERAL` or one grouped derived table", "One correlated subquery per column"],
            ["Top N rows per group", "`LATERAL ... ORDER BY ... LIMIT N`, or `ROW_NUMBER()` (next lesson)", "Self-joins with `COUNT` of greater rows"],
            ["The same intermediate result twice", "A CTE (materialized once)", "Copy-pasted derived tables"],
            ["Hierarchies, chains, generated series", "`WITH RECURSIVE` with a cycle guard", "Application loops issuing one query per level"],
            ["Delete/update based on the same table", "Derived table or CTE wrapper, or multi-table `UPDATE`/`DELETE` join", "Disabling safety settings to make error 1093 go away"],
            ["A variable list of ids from Java", "Placeholders up to hundreds; `JSON_TABLE` or a temporary table beyond", "String concatenation"],
          ],
        },
      ],
    },
    {
      title: "Common Mistakes",
      blocks: [
        {
          type: "heading",
          text: "NOT IN against a nullable column",
        },
        {
          type: "paragraph",
          text: "One `NULL` in the subquery makes every comparison unknown and the result empty: the campaign audience went from 29,568 to 0 after one phone-only opt-out. Use `NOT EXISTS`. If you see `<in_optimizer>(... in (select #2) is false)` in a plan, check the column's nullability.",
        },
        {
          type: "heading",
          text: "A correlated subquery in WHERE over a big table",
        },
        {
          type: "paragraph",
          text: "It runs once per row being filtered: 450,438 executions and 24 to 34 seconds for \"fare above the driver's average\", against 1.5 to 3.8 s with the averages computed once in a derived table.",
        },
        {
          type: "heading",
          text: "One correlated subquery per column",
        },
        {
          type: "paragraph",
          text: "Three subqueries over the same driver's trips read those trips three times. Put the aggregates in one `LATERAL` or one grouped derived table.",
        },
        {
          type: "heading",
          text: "Assuming a correlated subquery is always slow, or always fine",
        },
        {
          type: "paragraph",
          text: "With a covering index the correlated dashboard took 0.23 to 0.27 s and beat the grouped derived table (0.55 to 0.88 s), because it touched only one city's drivers. Without the index it would have taken over an hour. Read `loops=` and the per-loop time in `EXPLAIN ANALYZE`; don't decide from the shape of the SQL.",
        },
        {
          type: "heading",
          text: "A scalar subquery that can return two rows",
        },
        {
          type: "paragraph",
          text: "It passes tests until the data grows a second row, then fails with error 1242 in production. Aggregate, or `ORDER BY ... LIMIT 1` with an order that names the row you want.",
        },
        {
          type: "heading",
          text: "Joining instead of semi-joining, then patching with DISTINCT",
        },
        {
          type: "paragraph",
          text: "The join counted 1,097 for 1,060 drivers. `DISTINCT` fixes the count after building the duplicates, and if the join feeds a `SUM`, the sum is already wrong (the fan-out from Joins: INNER, LEFT, Self and Anti Joins).",
        },
        {
          type: "heading",
          text: "Forgetting the anchor sets the column types",
        },
        {
          type: "paragraph",
          text: "A path column started as `name` (`VARCHAR(40)`) failed with error 1406 at the third hop. Cast growing columns in the anchor (`CAST(... AS CHAR(500))`).",
        },
        {
          type: "heading",
          text: "Raising cte_max_recursion_depth to silence error 3636",
        },
        {
          type: "paragraph",
          text: "On a cycle the recursion never ends; a bigger limit only makes it fail later and use more memory. Add a visited-path check, then raise the limit for one statement with `SET_VAR` only if the data is legitimately deep.",
        },
        {
          type: "heading",
          text: "Fixing error 1093 and forgetting to check the logic",
        },
        {
          type: "paragraph",
          text: "The derived-table wrapper made my de-duplication `DELETE` run, and with the wrong grouping key it deleted a legitimate split payment. Run the subquery as a `SELECT` first, and take a backup or work in a transaction you can roll back.",
        },
        {
          type: "heading",
          text: "Building IN lists by string concatenation",
        },
        {
          type: "paragraph",
          text: "`4242) OR (1=1` returned all 500,000 trips. Use placeholders or a single JSON parameter, and handle the empty list in Java before calling the database.",
        },
      ],
    },
    {
      title: "Best Practices",
      blocks: [
        {
          type: "list",
          items: [
            "Write the subquery the clearest way first (`EXISTS`, `IN`, a CTE), then read `EXPLAIN FORMAT=TREE` and `EXPLAIN ANALYZE` and rewrite only what the plan shows is slow.",
            "For every `DEPENDENT SUBQUERY` or `subquery ... dependent` in a plan, multiply `loops` by the per-loop time. That product is the query.",
            "Make sure correlated lookups are indexed on the correlation column, and ideally covering, so one execution is a few index entries.",
            "Prefer `NOT EXISTS` for exclusion lists. Declare columns `NOT NULL` when they can't be missing; it also lets the optimizer turn `NOT IN` into an anti join.",
            "Give every derived table and CTE a name that says what it holds (`per_driver`, `city_avg`, `daily`), and filter inside it when the filter belongs to it.",
            "For recursive CTEs: cast growing columns in the anchor, add a cycle guard on real data, aggregate outside the recursion, and raise the depth limit per statement with `SET_VAR`.",
            "Use `SEMIJOIN(...)`, `NO_MERGE`, `optimizer_switch` and `optimizer_trace` in a session to understand a plan; be wary of shipping hints, because they freeze a decision the data may later reverse.",
            "In Java, bind every value. Use `?` lists for small lists, `JSON_TABLE(?)` or a temporary table for large ones, and never rely on silent driver fallbacks.",
            "Set `max_execution_time` (or a JDBC query timeout) on dashboard queries, so a regression fails fast instead of holding connections.",
            "When you build a table with `CREATE TABLE ... AS SELECT`, add the primary key and indexes immediately: it copies none of them.",
          ],
        },
      ],
    },
    {
      title: "Performance",
      blocks: [
        {
          type: "paragraph",
          text: "Everything measured in this lesson, MySQL 8.0.45, 256 MB buffer pool with all data in memory, other workloads running on the same machine (ranges are over the runs I did; single numbers are single runs):",
        },
        {
          type: "table",
          headers: ["Query", "Plan", "Time"],
          rows: [
            ["Drivers with a trip > 44,900 paise", "Materialization (optimizer's choice)", "126 to 128 ms"],
            ["Same", "DuplicateWeedout (forced)", "138 to 153 ms"],
            ["Same", "Subquery materialization (`NO_SEMIJOIN`)", "129 to 134 ms"],
            ["Same", "FirstMatch (forced)", "827 to 1,064 ms"],
            ["Same", "IN-to-EXISTS (`semijoin=off,materialization=off`)", "1,366 ms"],
            ["Drivers with any trip", "FirstMatch, covering (optimizer's choice)", "76 to 113 ms"],
            ["Same", "LooseScan / Materialization (forced)", "132 to 136 / 179 to 243 ms"],
            ["Riders with no trip (100,000)", "Antijoin, LEFT JOIN IS NULL, dependent", "223 to 252 ms (591 ms cold)"],
            ["Fare above the driver's average", "Correlated, `loops=450438`", "24.1 to 33.9 s"],
            ["Same", "Derived join / table-scan aggregate / `subquery_to_derived`", "2.36 to 3.81 / 1.50 to 2.09 / 1.69 to 3.10 s"],
            ["Pune dashboard, `idx_driver`", "3 correlated / LATERAL / join + GROUP BY / grouped derived", "0.42 to 0.68 / 0.22 to 0.63 / 0.29 to 0.32 / 0.99 to 1.07 s"],
            ["Pune dashboard, no index", "3 correlated", "about 1.16 s per driver; ERROR 3024 at 30 s"],
            ["Grouped derived table, 10 drivers wanted", "Condition pushdown on / off", "0.12 to 0.26 ms / 124 to 130 ms"],
            ["Daily revenue vs previous day", "CTE used twice / two derived tables", "0.43 to 0.48 / 0.71 to 0.73 s"],
            ["Driver referral forest, 18 iterations", "Recursive CTE, hash join per iteration", "236 ms"],
            ["10,000 driver ids from Java", "`JSON_TABLE` / placeholders / temp table", "106 to 113 / 169 to 171 / 170 to 174 ms"],
          ],
        },
        {
          type: "list",
          items: [
            "**The biggest differences come from the number of executions, not from the syntax.** `IN` against `EXISTS` was a tie; 450,438 executions against one was a factor of 10 to 20.",
            "**The optimizer's semi join choices were right on both test queries**, and forcing a different strategy only made them slower. Hints are for diagnosis.",
            "**Materializing has a fixed cost** (scan and temporary table) that pays off when the outer side is large. With a small outer side and a good index, per-row lookups win, as the indexed dashboard showed.",
            "These are wall-clock numbers from a shared machine, not a benchmark harness. The orderings were stable across runs; the absolute numbers moved by up to 3x when other agents' queries were running.",
          ],
        },
      ],
    },
    {
      title: "Subqueries in Production",
      blocks: [
        {
          type: "paragraph",
          text: "The operations dashboard of a ride-hailing backend lists, for a chosen city, the top 20 drivers by earnings since the 1st of the month, with their trip count and last trip. It had run for months in about 0.3 s. As part of a data-retention change, the team moved 2026's trips into a new table built with `CREATE TABLE trips_archive_2026 AS SELECT * FROM trips` and pointed the dashboard at it. The next morning the dashboard page timed out for every city, and the Hikari pool of the reporting service was exhausted by queries that never finished. I rebuilt it:",
        },
        {
          type: "code",
          language: "sql",
          title: "incident.sql",
          code: `CREATE TABLE trips_archive_2026 AS SELECT * FROM big_trips;
SHOW INDEX FROM trips_archive_2026;

SET SESSION max_execution_time = 30000;      -- what the reporting service's JDBC timeout amounted to
SELECT d.id, d.name,
  (SELECT COUNT(*) FROM trips_archive_2026 t
    WHERE t.driver_id = d.id AND t.status = 'completed' AND t.requested_at >= '2026-10-01') AS trips_30d,
  (SELECT SUM(fare_paise) FROM trips_archive_2026 t
    WHERE t.driver_id = d.id AND t.status = 'completed' AND t.requested_at >= '2026-10-01') AS earned_30d,
  (SELECT MAX(requested_at) FROM trips_archive_2026 t WHERE t.driver_id = d.id) AS last_trip
FROM big_drivers d
WHERE d.city = 'Pune'
ORDER BY earned_30d DESC
LIMIT 20;

SELECT ROUND(TIMER_WAIT/1e12, 2) AS seconds, ROWS_EXAMINED, MYSQL_ERRNO
FROM performance_schema.events_statements_history
WHERE THREAD_ID = PS_CURRENT_THREAD_ID() ORDER BY EVENT_ID DESC LIMIT 1;`,
        },
        {
          type: "output",
          text: `Query OK, 500000 rows affected (6.31 sec)
Records: 500000  Duplicates: 0  Warnings: 0

Empty set (0.14 sec)

ERROR 3024 (HY000): Query execution was interrupted, maximum statement execution time exceeded

+---------+---------------+-------------+
| seconds | ROWS_EXAMINED | MYSQL_ERRNO |
+---------+---------------+-------------+
|      30 |      44361226 |        3024 |
+---------+---------------+-------------+`,
        },
        {
          type: "paragraph",
          text: "`SHOW INDEX` returned an empty set: `CREATE TABLE ... AS SELECT` copies columns and rows, but no primary key and no secondary index. `EXPLAIN` of the dashboard query:",
        },
        {
          type: "output",
          text: `+----+--------------------+-------+------------+------+---------------+------+---------+------+--------+----------+----------------------------------------------+
| id | select_type        | table | partitions | type | possible_keys | key  | key_len | ref  | rows   | filtered | Extra                                        |
+----+--------------------+-------+------------+------+---------------+------+---------+------+--------+----------+----------------------------------------------+
|  1 | PRIMARY            | d     | NULL       | ALL  | NULL          | NULL | NULL    | NULL |  20336 |    10.00 | Using where; Using temporary; Using filesort |
|  4 | DEPENDENT SUBQUERY | t     | NULL       | ALL  | NULL          | NULL | NULL    | NULL | 498408 |    10.00 | Using where                                  |
|  3 | DEPENDENT SUBQUERY | t     | NULL       | ALL  | NULL          | NULL | NULL    | NULL | 498408 |     0.33 | Using where                                  |
|  2 | DEPENDENT SUBQUERY | t     | NULL       | ALL  | NULL          | NULL | NULL    | NULL | 498408 |     0.33 | Using where                                  |
+----+--------------------+-------+------------+------+---------------+------+---------+------+--------+----------+----------------------------------------------+`,
        },
        {
          type: "list",
          items: [
            "**Three `DEPENDENT SUBQUERY` rows with `type ALL` and 498,408 rows each**: a full scan of the archive, three times per Pune driver. The `ORDER BY earned_30d DESC LIMIT 20` doesn't help: to sort by earnings, every driver's subqueries must run first (`Using temporary; Using filesort`).",
            "**44,361,226 rows examined in 30 seconds** before the server killed it: about 88 full scans, roughly 30 drivers out of 4,035. At the 1.16 s per driver I measured earlier, the full page needed over an hour.",
            "**Nothing about the query changed.** Only the table did. That's why the review of the migration didn't catch it: the SQL diff was one table name.",
          ],
        },
        {
          type: "paragraph",
          text: "Two fixes, and I measured both. First, the query rewritten to read the table once, still without any index:",
        },
        {
          type: "code",
          language: "sql",
          title: "incident_rewrite.sql",
          code: `SELECT d.id, d.name, COALESCE(a.trips_30d, 0) AS trips_30d, a.earned_30d, a.last_trip
FROM big_drivers d
LEFT JOIN (
  SELECT driver_id,
         SUM(status = 'completed' AND requested_at >= '2026-10-01') AS trips_30d,
         SUM(CASE WHEN status = 'completed' AND requested_at >= '2026-10-01' THEN fare_paise END) AS earned_30d,
         MAX(requested_at) AS last_trip
  FROM trips_archive_2026
  GROUP BY driver_id
) AS a ON a.driver_id = d.id
WHERE d.city = 'Pune'
ORDER BY a.earned_30d DESC
LIMIT 20;`,
        },
        {
          type: "output",
          text: `+-------+--------------+-----------+------------+---------------------+
| id    | name         | trips_30d | earned_30d | last_trip           |
+-------+--------------+-----------+------------+---------------------+
| 11978 | driver-11978 |        16 |     519822 | 2026-10-29 07:13:56 |
| 14910 | driver-14910 |        17 |     497942 | 2026-10-31 20:31:34 |
| 14836 | driver-14836 |        16 |     478450 | 2026-10-30 19:48:10 |
| 14438 | driver-14438 |        14 |     468675 | 2026-10-30 10:38:42 |
| 11396 | driver-11396 |        17 |     461423 | 2026-10-31 20:56:43 |
...
| 5845  | driver-5845  |        15 |     411756 | 2026-10-29 22:32:25 |
+-------+--------------+-----------+------------+---------------------+
20 rows in set (0.69 sec)

-> Limit: 20 row(s)  (actual time=1821..1821 rows=20 loops=1)
    -> Sort: a.earned_30d DESC, limit input to 20 row(s) per chunk  (actual time=1821..1821 rows=20 loops=1)
        -> Stream results  (cost=14525 rows=0) (actual time=1801..1818 rows=4035 loops=1)
            -> Nested loop left join  (cost=14525 rows=0) (actual time=1801..1816 rows=4035 loops=1)
                -> Filter: (d.city = 'Pune')  (cost=2058 rows=2034) (actual time=25.2..33.9 rows=4035 loops=1)
                    -> Table scan on d  (cost=2058 rows=20336) (actual time=25.2..31.7 rows=20000 loops=1)
                -> Index lookup on a using <auto_key0> (driver_id=d.id)  (cost=0.25..6.13 rows=24.5) (actual time=0.441..0.441 rows=1 loops=4035)
                    -> Materialize  (cost=0..0 rows=0) (actual time=1776..1776 rows=20001 loops=1)
                        -> Table scan on <temporary>  (actual time=1740..1742 rows=20001 loops=1)
                            -> Aggregate using temporary table  (actual time=1740..1740 rows=20001 loops=1)
                                -> Table scan on trips_archive_2026  (cost=50342 rows=498687) (actual time=0.0119..1112 rows=500000 loops=1)`,
        },
        {
          type: "paragraph",
          text: "One table scan, 20,001 groups, an automatic index (`<auto_key0>`) on the materialized result, 4,035 lookups. 0.67 to 0.72 s over three runs (1.8 s in the `EXPLAIN ANALYZE` run above, taken while the machine was busy), with no index at all. Then the index the table should have had from the start, and all three versions timed again:",
        },
        {
          type: "code",
          language: "sql",
          title: "incident_index.sql",
          code: `ALTER TABLE trips_archive_2026
  ADD PRIMARY KEY (id),
  ADD INDEX idx_driver_status_time (driver_id, status, requested_at, fare_paise);`,
        },
        {
          type: "table",
          headers: ["Version", "No index", "With `(driver_id, status, requested_at, fare_paise)`"],
          rows: [
            ["3 correlated subqueries (original)", "ERROR 3024 at 30 s, about 78 min projected", "0.23 to 0.27 s"],
            ["Grouped derived table (rewrite)", "0.67 to 0.72 s", "0.55 to 0.88 s"],
            ["`LATERAL` with all three aggregates", "not run", "0.13 to 0.19 s"],
          ],
        },
        {
          type: "list",
          items: [
            "**With the covering index the original query was fine again**: each subquery became a `Covering index lookup on t using idx_driver_status_time (driver_id=d.id, status='completed')`, `loops=4035`, about 0.02 ms each. The `ALTER TABLE` took 29.8 s on 500,000 rows (an online operation in InnoDB, but still something to plan).",
            "**The rewrite was the safer immediate fix**: it needed no schema change and made the query's cost independent of indexes (one scan). With the index, `LATERAL` was fastest, because it reads each Pune driver's index entries once instead of three times and doesn't aggregate the other 16,000 drivers.",
            "**What I'd check first next time.** The slow query log or `performance_schema.events_statements_summary_by_digest` for the dashboard digest; `EXPLAIN` for `DEPENDENT SUBQUERY` with `type ALL`; and `SHOW INDEX` on every table touched by the last migration.",
            "**What prevents it.** Create new tables with `CREATE TABLE new LIKE old` (which copies indexes) followed by `INSERT ... SELECT`, never bare `CREATE TABLE ... AS SELECT`; a CI check that runs `EXPLAIN` on the dashboard queries against a schema-only copy and fails on `type ALL` under a dependent subquery; and a statement timeout on reporting connections so one bad query can't drain the pool.",
          ],
        },
      ],
    },
    {
      title: "Interview Questions",
      blocks: [
        {
          type: "heading",
          text: "Beginner",
        },
        {
          type: "qa",
          items: [
            {
              question: "What's the difference between a correlated and a non-correlated subquery?",
              answer:
                "A non-correlated subquery doesn't refer to the outer query, so it can be evaluated once (`SELECT AVG(fare_paise) FROM trips` used for every row). A correlated one refers to an outer column (`WHERE t.driver_id = d.id`), so logically it's evaluated once per outer row. In `EXPLAIN` that shows as `DEPENDENT SUBQUERY`, and in `EXPLAIN ANALYZE` as `loops=` equal to the outer row count: 450,438 in my fare-above-average query, which took 24 to 34 s.",
            },
            {
              question: "What happens when a scalar subquery returns no rows, or two rows?",
              answer:
                "No rows: its value is `NULL`. Two rows: the statement fails at run time with `ERROR 1242: Subquery returns more than 1 row`. Because it depends on the data, it often passes tests and fails in production when some driver gets a second trip. Aggregate it or use `ORDER BY ... LIMIT 1`.",
            },
            {
              question: "Why can NOT IN return no rows when you expect many?",
              answer:
                "`x NOT IN (a, b, NULL)` means `x <> a AND x <> b AND x <> NULL`, and the last term is unknown, so the whole condition is never true. One `NULL` in the subquery's result empties the result. In my campaign query, a single opt-out row with `rider_id NULL` turned 29,568 riders into 0. `NOT EXISTS` doesn't have the problem.",
            },
            {
              question: "What is a CTE, and how is it different from a derived table?",
              answer:
                "A named subquery defined with `WITH name AS (...)` before the statement. It can be referenced several times, later CTEs can use earlier ones, and with `RECURSIVE` it can refer to itself. A derived table is anonymous and defined inline in `FROM`. In MySQL a CTE used once is optimized like a derived table; a CTE used twice is materialized once and shared, which made my daily revenue comparison 0.43 to 0.48 s against 0.71 to 0.73 s for two identical derived tables.",
            },
            {
              question: "What does error 1093 mean?",
              answer:
                "\"You can't specify target table 'x' for update in FROM clause\": an `UPDATE` or `DELETE` has a subquery that reads the table being modified. Wrap the subquery in a derived table (which MySQL materializes first), use a CTE, or rewrite as a multi-table `UPDATE`/`DELETE` with a join.",
            },
          ],
        },
        {
          type: "heading",
          text: "Intermediate",
        },
        {
          type: "qa",
          items: [
            {
              question: "Is EXISTS faster than IN in MySQL 8?",
              answer:
                "For uncorrelated `IN (SELECT ...)` and the equivalent `EXISTS`, no: since 8.0.16 both become the same semi join, and my two versions produced identical `EXPLAIN FORMAT=TREE` output and both returned 1,060 in 0.24 to 0.26 s. The old rule came from MySQL 5.5 and earlier, which executed `IN` as a correlated `EXISTS`. The meaningful difference today is `NOT IN` against `NOT EXISTS`, which differ on `NULL`s and in whether an anti join is possible.",
            },
            {
              question: "Name the semi join strategies and when each wins.",
              answer:
                "Table pullout (subquery table unique on the key: becomes a plain join), FirstMatch (per outer row, stop at the first match; wins when the lookup is a cheap covering index), LooseScan (read the subquery's index in order, one entry per distinct value), Materialization (run the subquery once into a deduplicated temp table, then look up or scan it; wins when few inner rows qualify and checking them needs row reads), DuplicateWeedout (plain join, then drop repeated outer rows via a temp table). On my fare filter query, Materialization took 126 ms and FirstMatch 827 to 1,064 ms; on \"any trip\", FirstMatch took 76 to 113 ms and Materialization 179 to 243.",
            },
            {
              question: "When is a derived table merged and when is it materialized?",
              answer:
                "Merged when folding it into the outer query can't change the result: no aggregates, `GROUP BY`, `DISTINCT`, `LIMIT`, `UNION`, window functions, and similar. Otherwise materialized into an internal temp table, with an automatic index (`<auto_key0>`) if the outer query joins on it. `NO_MERGE` or `derived_merge=off` force materialization; `EXPLAIN` then shows `<derived2>` and `DERIVED`. Since 8.0.22, conditions on the derived table's grouping columns are pushed inside; in my test that was 0.12 to 0.26 ms against 124 to 130 ms without.",
            },
            {
              question: "What does LATERAL add, and what does it cost?",
              answer:
                "A `LATERAL` derived table (8.0.14) may refer to columns of tables earlier in the `FROM` clause, so it can compute something per outer row and return several rows and columns: the latest three trips per driver, or several aggregates in one pass. It's re-materialized for every outer row (`Materialize (invalidate on row from d)`, `loops=4035`), so it costs like a correlated subquery and needs an index on the correlation column.",
            },
            {
              question: "How does a recursive CTE execute, and what stops it?",
              answer:
                "The anchor runs once; then the recursive part runs repeatedly against only the rows produced by the previous iteration (`Scan new records`), appending its output, until an iteration produces no rows (`Repeat until convergence`). It also stops with error 3636 when the iteration count passes `cte_max_recursion_depth` (1,000 by default; my 3-year calendar failed after 1,001 iterations), and in 8.0.19+ when a `LIMIT` in the recursive part is reached. Cycles in the data need an explicit guard, such as a visited-ids path.",
            },
            {
              question: "How do you pass a variable-length list of ids from JDBC?",
              answer:
                "Never by concatenating strings (my test turned an id list into `4242) OR (1=1` and got all 500,000 trips). For tens to hundreds of ids, generate `?, ?, ...` and bind each. For thousands, send one JSON array and unpack it with `JSON_TABLE(?, '$[*]' COLUMNS (id INT PATH '$'))` (106 to 113 ms for 10,000 ids against about 170 ms for placeholders), or batch-insert into a temporary table and join. Handle the empty list in Java, since `IN ()` is a syntax error.",
            },
          ],
        },
        {
          type: "heading",
          text: "Advanced",
        },
        {
          type: "qa",
          items: [
            {
              question: "How would you find out why the optimizer chose a semi join strategy, and how would you test the alternatives?",
              answer:
                "Enable `optimizer_trace` in the session, run the query, and read `information_schema.OPTIMIZER_TRACE`: the `transformation` block shows `IN (SELECT)` to `semijoin`, `pulled_out_semijoin_tables` shows pullout, and `semijoin_strategy_choice` lists each strategy with its cost per join order and the `final_semijoin_strategy`. My trace showed FirstMatch 180,324, MaterializeLookup 70,997 and DuplicatesWeedout 199,335. To test, name the subquery with `QB_NAME(sq)` and force `SEMIJOIN(@sq FIRSTMATCH)` etc. in `EXPLAIN ANALYZE`, or toggle `optimizer_switch` flags per session. A hint can be silently ignored when a strategy isn't applicable (my LooseScan hint fell back to DuplicateWeedout).",
            },
            {
              question: "Why can't MySQL turn NOT IN into an anti join when the column is nullable?",
              answer:
                "An anti join returns outer rows with no match, a two-valued decision. `NOT IN` has a third outcome: when there's no match but the subquery contains `NULL`, the result is unknown, and the row must be excluded. The optimizer keeps it as `<in_optimizer>(x, x in (select #2) is false)` with a materialized subquery that includes the `NULL` (20,001 rows for 20,000 drivers in my plan). If the column is `NOT NULL`, or filtered with `IS NOT NULL`, the anti join is allowed, as it was for `big_trips.rider_id`.",
            },
            {
              question: "What does subquery_to_derived do, and why is it off by default?",
              answer:
                "Added in 8.0.21, it rewrites a correlated scalar subquery with an aggregate (and some `IN`/`EXISTS` forms) into a grouped derived table joined on the correlation column. My fare-above-average query went from 24 to 34 s to 1.7 to 3.1 s, with a generated `derived_1_2` in the plan. It's off because it always aggregates the whole inner table: when the outer side is small and the inner lookup is a cheap index probe, the correlated form is faster (my indexed dashboard: 0.23 to 0.27 s correlated against 0.55 to 0.88 s grouped).",
            },
            {
              question: "A CTE is referenced twice. Is it computed twice? Are there any trade-offs?",
              answer:
                "In MySQL 8.0 it's materialized once and both references read the same temp table (`Materialize CTE daily if needed` and `(query plan printed elsewhere) (never executed)` for the second). The trade-off: a shared materialization can't take a condition that only one reference has; the two-derived-table version pushed `day >= '2026-10-28'` into one copy and aggregated only 19,436 rows there. And on 8.0.45 I hit a wrong `ORDER BY ... LIMIT` result on a twice-referenced CTE whose plan had no Sort node, which a second sort key fixed, so I check plans for such queries.",
            },
            {
              question: "How does MySQL avoid error 1093 when a merged derived table would reference the target table?",
              answer:
                "It doesn't merge in that case. `UPDATE pay ... WHERE id IN (SELECT id FROM (SELECT id FROM pay WHERE method = 'wallet') AS w)` showed `DERIVED` for `pay` in `EXPLAIN` even though the derived table has no aggregation, so it's materialized before the update reads or writes `pay`. A CTE in front of the `UPDATE` behaves the same. That's also why the wrapper costs a temp table: the fix is semantic, not free.",
            },
          ],
        },
        {
          type: "heading",
          text: "Scenario-Based",
        },
        {
          type: "qa",
          items: [
            {
              question: "A driver dashboard that ran in 0.3 s starts timing out for every city the morning after a data migration. The query text didn't change. What do you check, and how do you fix it?",
              answer:
                "I'd `EXPLAIN` it against the new table first. In my rebuild, the migration had created the table with `CREATE TABLE ... AS SELECT`, which copies no indexes; the three correlated subqueries became `DEPENDENT SUBQUERY` with `type ALL`, the server killed the query with ERROR 3024 after 30 s and 44,361,226 rows examined, and the full page would have taken over an hour. Immediate fix: rewrite it to read the table once with a grouped derived table (0.67 to 0.72 s with no index), or add the missing index (the original then ran in 0.23 to 0.27 s, and a `LATERAL` version in 0.13 to 0.19 s). Prevention: create tables with `LIKE` plus `INSERT ... SELECT`, check `SHOW INDEX` in migration reviews, and put statement timeouts on reporting connections.",
            },
            {
              question: "Marketing says the re-engagement campaign went to zero riders this week, though nothing in the campaign query changed. What happened?",
              answer:
                "I'd look for `NOT IN (SELECT ...)` against a nullable column and check that column for `NULL`s added recently. In my reproduction, one phone-only opt-out with `rider_id NULL` turned the audience from 29,568 into 0; the query ran faster, so nothing alerted. Fix: `NOT EXISTS (SELECT 1 FROM campaign_optouts o WHERE o.rider_id = r.id)`, which returned 29,568 again. Also add a monitor on the audience size (a sudden drop to zero should page someone), and decide whether opt-outs without a rider should be matched by phone number instead.",
            },
            {
              question: "A report query with `WHERE t.fare_paise > (SELECT AVG(...) FROM trips t2 WHERE t2.driver_id = t.driver_id)` takes 30 seconds on 500,000 trips. The table has an index on driver_id. Why is it slow and what do you do?",
              answer:
                "The index makes each execution cheap (about 0.07 ms) but the subquery runs once per completed trip: `loops=450438`, so the average for each driver is recomputed about 22 times. Total 24 to 34 s in my runs. Compute the averages once in a derived table or CTE and join (1.5 to 3.8 s), or enable `subquery_to_derived` for the session if you can't change the SQL (1.7 to 3.1 s). In the next lesson's terms, `AVG(fare_paise) OVER (PARTITION BY driver_id)` does it in one pass.",
            },
            {
              question: "A Java service builds `WHERE driver_id IN (...)` by joining the ids from a request parameter into a string. What are the risks, and what would you change?",
              answer:
                "SQL injection first: an input of `4242) OR (1=1` returned all 500,000 trips in my test. Then a syntax error on an empty list, and a different SQL text for every list size, which defeats statement caching and floods the slow-log digests. Change it to bound parameters: placeholders for small lists, a single JSON parameter with `JSON_TABLE` for large ones (fastest in my test at 10,000 ids), and an early return for an empty list. Be aware that past 65,535 placeholders server-side prepares fail with error 1390, and Connector/J may silently fall back to client-side preparation.",
            },
            {
              question: "A nightly job computing every driver's referral downline started failing with error 3636 after a data import. It had run fine for months. Should you raise cte_max_recursion_depth?",
              answer:
                "Not first. The tree had been 17 levels deep and needed 18 iterations, so hitting 1,001 iterations means something changed shape, almost certainly a cycle introduced by the import (A referred by B, B by A). I'd add a visited-path guard to the recursion to find and flag the offending rows (my guard printed Kabir at hop 4 with `is_cycle = 1`), fix the data, and add a constraint or an import check that rejects cycles. Raising the limit would only make the job fail later after using more memory.",
            },
            {
              question: "A de-duplication script for double-captured payments failed with error 1093; a teammate wrapped the subquery in a derived table and it ran. Finance then reports a missing card payment on a trip paid half by wallet. What went wrong?",
              answer:
                "The wrapper fixed the error, not the logic. If the subquery keeps `MIN(id)` per `trip_id` only, a legitimate split payment (wallet plus card on the same trip) looks like a duplicate: my first version deleted 3 rows including the card half of trip 102. The key must describe a real duplicate (`trip_id, method, amount_paise` and status), and the check should be run as a `SELECT` first, inside a transaction, with the expected count compared before committing. A self-join `DELETE` (\"delete a row if an older identical row exists\") makes the duplicate definition explicit.",
            },
          ],
        },
      ],
    },
    {
      title: "Try It Yourself",
      blocks: [
        {
          type: "list",
          ordered: true,
          items: [
            "On the small tables, run `SELECT COUNT(*) FROM riders WHERE id NOT IN (SELECT referred_by FROM riders)` and the `NOT EXISTS` version (`WHERE NOT EXISTS (SELECT 1 FROM riders x WHERE x.referred_by = r.id)`). Which riders referred nobody?",
            "Set `optimizer_switch = 'derived_merge=off'` in your session and `EXPLAIN` `SELECT * FROM (SELECT id, name, city FROM big_drivers WHERE vehicle = 'sedan') s WHERE s.city = 'Pune'`. How many rows does `EXPLAIN` show, with which `select_type`s?",
            "Generate the numbers 1 to 1,000 with a recursive CTE (`WHERE n < 1000`), then 1 to 1,001. Which one fails, and why is it that one?",
            "Force each semi join strategy with `SEMIJOIN(@sq ...)` on a query of your own and compare `EXPLAIN ANALYZE` times with what the optimizer picks by itself.",
            "Run `EXPLAIN ANALYZE` on a correlated scalar subquery in `SELECT`, note `loops`, then add `LIMIT 10` to the outer query. What happens to `loops`?",
            "In Java, pass an empty list to the `JSON_TABLE` method and to the placeholder method from `DriverIdLists`.",
          ],
        },
        {
          type: "paragraph",
          text: "What to expect: step 1 prints 0 for `NOT IN` (`referred_by` is `NULL` for Asha and Priya) and 3 for `NOT EXISTS`: Farhan, Priya and Kabir. Step 2 shows two rows, `PRIMARY` on `<derived2>` (203 estimated rows) and `DERIVED` on `big_drivers`, the same as the `NO_MERGE` hint. Step 3: 1 to 1,000 works (1,000 rows); 1 to 1,001 fails with error 3636, `aborted after 1001 iterations`. The count includes the final iteration that would find nothing new, so with a one-row anchor the default limit allows at most 1,000 rows. Step 4 depends on your query; on mine the optimizer's pick was always the fastest. Step 5: `loops` falls to 10 when the outer query can stop early, but stays at the full count if the outer query sorts by the subquery's result, as the production dashboard did. Step 6: the JSON method returns 0 trips; the placeholder method throws error 1064 near `')'`.",
        },
      ],
    },
    {
      title: "Summary",
      blocks: [
        {
          type: "diagram",
          text: `KINDS      scalar (1 value, NULL if empty, ERROR 1242 if 2 rows)
           row (a,b)=(...)   table: IN / EXISTS / ANY / ALL
           derived FROM (...) AS x (alias required, 1248)   LATERAL (8.0.14)
           CTE WITH x AS (...)   WITH RECURSIVE (anchor UNION ALL step)

REWRITES   IN / EXISTS (8.0.16) -> semi join -> pullout | FirstMatch |
             LooseScan | Materialization | DuplicateWeedout  (cost-based)
           NOT EXISTS, NOT IN on NOT NULL (8.0.17) -> antijoin
           NOT IN on nullable -> "in (select) is false": one NULL = 0 rows
           correlated scalar in SELECT/WHERE -> DEPENDENT, loops = outer rows
           subquery_to_derived=on (8.0.21, off by default) -> grouped derived

DERIVED    simple -> merged; GROUP BY/LIMIT/DISTINCT -> materialized
           derived_condition_pushdown (8.0.22); NO_MERGE hint
CTE        used twice -> materialized once; not cached across statements
RECURSIVE  iterates on NEW rows until none; depth limit 1000 -> ERROR 3636
           anchor sets types (1406); guard cycles; aggregate outside

DML        subquery on target table -> ERROR 1093; wrap in derived/CTE,
           or multi-table UPDATE/DELETE join; check the logic, not just the error
JAVA       bind values: ?,?,? small | JSON_TABLE(?) / temp table large
           empty list -> 1064; > 65,535 server placeholders -> 1390

READ       EXPLAIN ANALYZE: loops x per-loop time; optimizer_trace for choice`,
          caption: "The one-screen version I'd want before an interview.",
        },
        {
          type: "list",
          items: [
            "MySQL 8.0 rewrites most `IN` and `EXISTS` subqueries into semi joins and picks a strategy by cost, so `IN` against `EXISTS` doesn't matter; what matters is how many times a subquery really executes (`loops`), what one execution costs, and whether `NULL`s can reach a `NOT IN`.",
            "Derived tables and CTEs move work out of the per-row path: a CTE used twice is built once, pushed-down conditions shrink derived tables, `LATERAL` gives per-row derived tables when you need them, and recursive CTEs handle chains and calendars as long as you guard their types, depth and cycles.",
            "Next comes Window Functions: ROW_NUMBER, RANK, LAG and Running Totals: how `OVER (PARTITION BY ... ORDER BY ...)` computes per-row results from a group without collapsing it, which replaces the per-driver average subquery, the latest-trip-per-driver queries and the day-over-day CTE self-join in this lesson with a single sorted pass, and what that sort costs.",
          ],
        },
      ],
    },
  ],
};
