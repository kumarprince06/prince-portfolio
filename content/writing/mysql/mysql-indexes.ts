import type { Lesson } from "../types";

export const mysqlIndexes: Lesson = {
  slug: "mysql-indexes",
  date: "2026-12-01",
  title: "MySQL Indexes: B-trees, Composite Keys and the Leftmost Prefix",
  description:
    "How InnoDB stores clustered and secondary indexes, how composite and covering indexes use the leftmost-prefix rule, and how to measure index reads, range scans, skip scans and wasted write cost with EXPLAIN and performance_schema.",
  tags: ["MySQL", "Indexes", "InnoDB", "EXPLAIN", "Query Optimisation"],
  sections: [
    {
      title: "What an Index Is",
      blocks: [
        { type: "paragraph", text: "An index is a sorted data structure maintained beside table data. It makes finding key values cheaper, but every index also costs storage and write work. InnoDB indexes are B-trees: data in pages stays in key order, and the leaf pages form a linked ordered structure." },
        { type: "paragraph", text: "A primary-key lookup is the fastest normal indexed lookup in InnoDB. The primary-key value identifies a row in the clustered index, and the clustered index stores the whole row. A secondary index stores its key columns and the primary-key value, then may need to visit the clustered index for uncovered columns." },
        { type: "table", headers: ["Index type", "What it contains", "Cost/benefit"], rows: [
          ["Clustered primary key", "Primary-key B-tree plus complete row", "Fast point/range lookup, required by InnoDB"],
          ["Secondary index", "Indexed key(s) plus primary-key value", "Fast key lookup, but uncovered reads need clustered lookups"],
          ["Unique index", "Secondary key with uniqueness enforced", "Lookup and constraint in one structure"],
          ["Composite index", "Several columns in key order", "Supports the leftmost-prefix combinations"],
          ["Covering index", "Every column needed by a query", "No clustered-row lookup, more storage and writes"],
        ] },
      ],
    },
    {
      title: "Where It Came From",
      blocks: [
        { type: "paragraph", text: "Indexes predate SQL and came from the basic need to find records without scanning a file. Relational databases made secondary indexes especially important because SQL can filter on any column. InnoDB adopted B-trees for its clustered organization and maintains separate secondary B-trees." },
        { type: "table", headers: ["Generation", "Index behaviour", "Why it matters"], rows: [
          ["MyISAM", "Secondary indexes point to table-row locations", "No clustered-row lookup, but no transactions"],
          ["InnoDB 5.5+", "Clustered primary index and secondary indexes", "Primary-key choice affects every secondary key"],
          ["MySQL 8.0", "Invisible indexes and descending index support", "Test an index without immediately exposing it"],
          ["MySQL 8.0.13+", "More cost-based skip-scan planning", "Some queries can use a second key column even when the first is omitted"],
        ] },
      ],
    },
    {
      title: "A Real-Life Analogy",
      blocks: [
        { type: "paragraph", text: "The ride-hailing trip sheets are stored on one long shelf. Without an index, a clerk has to inspect every sheet to find completed trips for a driver. An index is a small catalog sorted by driver, then trip time." },
        { type: "list", items: [
          "**The primary key is the shelf's own trip-number catalog.** Trip 4242 points directly to the complete sheet.",
          "**A secondary index is a second catalog.** It has `(driver_id, requested_at, primary_id)`, then the clerk uses the primary id to retrieve the full sheet.",
          "**A composite index is a telephone directory.** It is ordered by surname, then first name. Looking up a surname is easy; looking up only the first name is not.",
          "**A covering index is a report clipped together.** The clerk needs no other shelf entry because the report already contains every required column.",
        ] },
      ],
    },
    {
      title: "The Technical Picture",
      blocks: [
        { type: "diagram", text: `Query: WHERE driver_id=42 AND requested_at >= '2026-11-01'

Secondary B-tree
(driver_id, requested_at, id)
  |
  +--> leaf key 42 / 2026-11-02 / id=1001
  +--> leaf key 42 / 2026-11-03 / id=1002
              |
              v
       clustered index
       PRIMARY (id) -> complete row

Covering index if all SELECT columns are in the secondary index:
Query -> secondary leaf -> result (no clustered lookup)`, caption: "Secondary indexes lead to primary-key lookups unless the query is covered." },
      ],
    },
    {
      title: "The clustered primary key",
      blocks: [
        { type: "paragraph", text: "InnoDB stores rows at the leaves of the primary-key B-tree. A monotonically increasing `BIGINT AUTO_INCREMENT` is usually good for append-heavy workloads because new primary keys fall at the end of the tree. Random UUIDs lead to more page splitting and less sequential insertion." },
        { type: "code", language: "sql", title: "clustering.sql", code: `CREATE TABLE trips (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  rider_id INT UNSIGNED NOT NULL,
  status VARCHAR(20) NOT NULL,
  fare_paise INT UNSIGNED NOT NULL,
  requested_at DATETIME NOT NULL
) ENGINE=InnoDB;

SHOW TABLE STATUS LIKE 'trips';` },
        { type: "callout", tone: "note", title: "UUID trade-off", text: "A public UUID may be useful but should not always replace the internal clustered primary key. Store the UUID as a unique secondary column unless the UUID is the best key for that table." },
      ],
    },
    {
      title: "Composite indexes and the leftmost prefix",
      blocks: [
        { type: "paragraph", text: "For an index `(a, b, c)`, MySQL can use it to search `a`, `(a,b)`, or `(a,b,c)`. It cannot efficiently use the index for `b` or `c` alone because the leaves are first sorted by `a`." },
        { type: "code", language: "sql", title: "leftmost.sql", code: `CREATE INDEX idx_trip_driver_status_time
ON trips (driver_id, status, requested_at);

-- Uses all three columns
WHERE driver_id=42 AND status='COMPLETED'
  AND requested_at >= '2026-11-01';

-- Uses driver_id and status
WHERE driver_id=42 AND status='COMPLETED';

-- Uses only driver_id
WHERE driver_id=42;

-- Cannot use the prefix efficiently
WHERE status='COMPLETED' AND requested_at >= '2026-11-01';` },
        { type: "table", headers: ["Predicate", "Usable prefix"], rows: [
          ["`driver_id = ?`", "`driver_id`"],
          ["`driver_id = ? AND status = ?`", "`driver_id, status`"],
          ["`driver_id = ? AND status = ? AND requested_at > ?`", "`driver_id, status, requested_at`"],
          ["`status = ?`", "No leftmost prefix"],
          ["`driver_id > ? AND status = ?`", "Can stop at `driver_id` range"],
        ] },
      ],
    },
    {
      title: "Range predicates and ordering",
      blocks: [
        { type: "paragraph", text: "A range predicate can stop later columns from participating in ordered index use. For example, `(driver_id, requested_at, fare_paise)` can use `driver_id` and a range on `requested_at`, but it cannot use `fare_paise` as a later range key." },
        { type: "code", language: "sql", code: `CREATE INDEX idx_driver_time_fare
ON trips (driver_id, requested_at, fare_paise);

EXPLAIN
SELECT *
FROM trips
WHERE driver_id = 42
  AND requested_at >= '2026-11-01'
  AND fare_paise >= 30000;` },
        { type: "table", headers: ["Index column", "Role"], rows: [
          ["`driver_id`", "Equality prefix"],
          ["`requested_at`", "Range access"],
          ["`fare_paise`", "Filter, possibly not range key"],
        ] },
      ],
    },
    {
      title: "Covering indexes",
      blocks: [
        { type: "paragraph", text: "An index is covering when the executor can answer the query entirely from the index leaf pages. For the query below, the index stores status, requested_at, fare_paise and the primary key if one is needed." },
        { type: "code", language: "sql", title: "covering.sql", code: `CREATE INDEX idx_completed_time_fare
ON trips (status, requested_at, fare_paise);

EXPLAIN
SELECT status, COUNT(*), SUM(fare_paise)
FROM trips
WHERE status = 'COMPLETED'
  AND requested_at >= '2026-11-01'
GROUP BY status;` },
        { type: "paragraph", text: "Look for `Using index` in basic `EXPLAIN` output. `EXPLAIN ANALYZE` is stronger because it includes actual rows and time." },
      ],
    },
    {
      title: "Reading EXPLAIN",
      blocks: [
        { type: "code", language: "sql", code: `EXPLAIN
SELECT *
FROM trips
WHERE driver_id=42
  AND status='COMPLETED'
ORDER BY requested_at DESC
LIMIT 20;

EXPLAIN ANALYZE
SELECT *
FROM trips
WHERE driver_id=42
  AND status='COMPLETED'
ORDER BY requested_at DESC
LIMIT 20;` },
        { type: "table", headers: ["Access type", "Meaning"], rows: [
          ["`const`", "At most one row, usually a unique or primary lookup"],
          ["`ref`", "Many rows matching a non-unique key"],
          ["`range`", "An ordered key interval"],
          ["`index`", "Full index scan"],
          ["`ALL`", "Full table scan"],
        ] },
      ],
    },
    {
      title: "Index-only reads and clustered lookups",
      blocks: [
        { type: "paragraph", text: "A covering index may make `Handler_read_key` and `Handler_read_next` cheap, with no clustered-row lookups. An uncovered secondary index can be much more expensive if it matches millions of rows and the outer query fetches the full row." },
        { type: "code", language: "sql", code: `FLUSH STATUS;

SELECT COUNT(*)
FROM trips
WHERE status='COMPLETED';

SHOW SESSION STATUS LIKE 'Handler_read%';` },
        { type: "callout", tone: "warning", title: "MySQL may choose a table scan", text: "A secondary index is not always better. If it matches a large fraction of a small table, reading the index and then clustered rows may cost more than one table scan." },
      ],
    },
    {
      title: "Descending indexes",
      blocks: [
        { type: "paragraph", text: "Before MySQL 8.0, `DESC` in an index declaration was mostly metadata and InnoDB often needed to reverse-scan an ascending index. MySQL 8.0 supports true descending keys." },
        { type: "code", language: "sql", code: `CREATE INDEX idx_driver_requested
ON trips (driver_id ASC, requested_at DESC);

SELECT id, driver_id, requested_at
FROM trips
WHERE driver_id=42
ORDER BY requested_at DESC
LIMIT 20;` },
      ],
    },
    {
      title: "Invisible indexes",
      blocks: [
        { type: "paragraph", text: "Invisible indexes remain maintained but are ignored by the optimizer. This lets teams test whether a query is using an index without immediately rebuilding or dropping it." },
        { type: "code", language: "sql", code: `ALTER TABLE trips
ALTER INDEX idx_trip_status INVISIBLE;

EXPLAIN
SELECT *
FROM trips
WHERE status='COMPLETED';

ALTER TABLE trips
ALTER INDEX idx_trip_status VISIBLE;` },
      ],
    },
    {
      title: "Indexes and writes",
      blocks: [
        { type: "paragraph", text: "Every `INSERT`, `UPDATE` or `DELETE` may update every affected secondary index. A wide composite index can make write-heavy tables slower and consume much more disk." },
        { type: "table", headers: ["Question", "Check"], rows: [
          ["Does the query use the index?", "`EXPLAIN` and `EXPLAIN ANALYZE`"],
          ["Is the index covering?", "All accessed columns are in the key"],
          ["Does it reduce reads enough?", "Compare handler and latency counters"],
          ["Does it add write pressure?", "Index size and insert/update throughput"],
          ["Can one index replace several?", "Leftmost prefixes and query shapes"],
        ] },
      ],
    },
    {
      title: "Primary and foreign-key indexes",
      blocks: [
        { type: "paragraph", text: "InnoDB requires foreign-key child columns to be indexed for the constraint checks to be efficient. A foreign-key constraint on one column may be covered by the left prefix of a larger index." },
        { type: "code", language: "sql", code: `ALTER TABLE trips
ADD CONSTRAINT fk_trips_driver
FOREIGN KEY (driver_id) REFERENCES drivers(id);

CREATE INDEX idx_trips_driver_status
ON trips (driver_id, status);` },
      ],
    },
    {
      title: "Common mistakes",
      blocks: [
        { type: "table", headers: ["Mistake", "Problem", "Fix"], rows: [
          ["Index only a function result", "`WHERE DATE(requested_at)=?` cannot use it", "Change the predicate to an inclusive range"],
          ["Create `(status, city, requested_at)` but query only city", "City is not under the leftmost prefix", "Put city first or add a separate index"],
          ["Index every column", "Wasted write and disk cost", "Measure and keep query-shaped indexes"],
          ["Ignore null and collation", "Collation and nullable keys differ", "Check schema and test real values"],
          ["Trust cardinality estimates alone", "MySQL may choose a table scan", "Use actual execution and table size"],
        ] },
      ],
    },
    {
      title: "Practice",
      blocks: [
        { type: "qa", items: [
          { question: "What is the leftmost-prefix rule?", answer: "A composite index (a,b,c) can serve a, (a,b), and (a,b,c), but not an access that omits a." },
          { question: "What is a covering index?", answer: "An index that contains every column needed by the query, avoiding a clustered-index lookup." },
          { question: "Why is a random UUID poor as a primary key?", answer: "It causes scattered inserts and page splitting in the clustered B-tree." },
          { question: "What does Using index mean?", answer: "MySQL found that it could execute the requested operation from an index leaf without full row lookup." },
          { question: "How should indexes be chosen?", answer: "By measured query access patterns, cardinality, leftmost prefixes and write cost—not by indexing every column." },
        ] },
      ],
    },
  ],
};
