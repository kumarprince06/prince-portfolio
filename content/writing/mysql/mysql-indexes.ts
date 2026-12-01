import type { Lesson, LessonBlock } from "../types";

const p = (...sentences: string[]): LessonBlock => ({
  type: "paragraph",
  text: sentences.join(" "),
});

const code = (
  source: string,
  title?: string,
  language = "sql",
): LessonBlock => ({
  type: "code",
  language,
  ...(title ? { title } : {}),
  code: source,
});

const table = (headers: string[], rows: string[][]): LessonBlock => ({
  type: "table",
  headers,
  rows,
});

const list = (...items: string[]): LessonBlock => ({
  type: "list",
  items,
});

const output = (text: string): LessonBlock => ({ type: "output", text });

const note = (
  tone: "note" | "tip" | "warning",
  title: string,
  text: string,
): LessonBlock => ({ type: "callout", tone, title, text });

const diagram = (text: string, caption: string): LessonBlock => ({
  type: "diagram",
  text,
  caption,
});

export const mysqlIndexes: Lesson = {
  slug: "mysql-indexes",
  date: "2026-12-01",
  title: "MySQL Indexes: B-trees, Composite Keys and the Leftmost Prefix",
  description:
    "A practical, internals-first guide to InnoDB B-tree pages, clustered and secondary records, " +
    "composite and covering keys, ranges, EXPLAIN, index dives, cardinality, invisible and " +
    "descending indexes, generated columns, write amplification, and a repeatable measurement lab.",
  tags: ["MySQL", "Indexes", "InnoDB", "EXPLAIN", "Query Optimisation"],
  sections: [
    {
      title: "What an Index Is",
      blocks: [
        p(
          "An index is an additional, ordered representation of selected table values, maintained so the storage engine can find rows without reading every row in the table.",
          "It is not a cache and it is not a promise that a query will use it.",
          "The optimizer compares available access paths and chooses one based on estimated cost, which includes the number of index entries visited, clustered-row lookups, sorting, and other work.",
          "An index can make reads dramatically cheaper while making inserts, updates, deletes, backups, and buffer-pool use more expensive."
        ),
        p(
          "InnoDB's ordinary ordered indexes are B-trees, more precisely B+ trees: internal pages direct the search and leaf pages hold the searchable records.",
          "The leaf pages are linked in key order, so the engine can seek to the beginning of a range and then read neighboring entries.",
          "The tree is balanced, which keeps lookup depth small as the table grows.",
          "The tree is a physical structure on disk and in the buffer pool, not an abstract O(log n) guarantee that makes all keys equally fast."
        ),
        table(
          ["Term", "Meaning", "Operational consequence"],
          [
            ["Index key", "The ordered column values declared in an index", "Determines search, order, and uniqueness semantics"],
            ["Index record", "A key plus row-identifying payload", "Payload differs between clustered and secondary trees"],
            ["Leaf page", "A page containing leaf records", "Point reads end here; ranges continue across leaves"],
            ["Internal page", "A page containing separator keys and child pointers", "Narrows the search to a child page"],
            ["Access path", "A way to retrieve rows, such as a scan or index range", "EXPLAIN shows the selected plan"],
            ["Covering", "The index contains all values needed by one query", "May avoid fetching the clustered row"],
          ]
        ),
        note(
          "tip",
          "Think in complete costs",
          "Ask how many leaf entries and table rows a query must visit, not simply whether an index name appears in EXPLAIN."
        ),
      ],
    },
    {
      title: "A Real-Life Analogy",
      blocks: [
        p(
          "Imagine a library where each complete book record is filed by an internal accession number.",
          "A catalogue sorted by author gives a second way to locate books, but the author catalogue must also tell the librarian which accession number to fetch.",
          "A catalogue sorted by author and then title helps with an author, or an author plus a title; it is not automatically a catalogue sorted by title alone.",
          "If a report needs only author and title and both are on the catalogue card, the librarian can answer without retrieving every book."
        ),
        list(
          "The InnoDB clustered index is the shelf order: its leaf records are the complete rows.",
          "A secondary index is another catalogue: it stores its declared key and the row's primary-key value.",
          "A composite key is a catalogue sorted lexicographically by multiple fields.",
          "A covering index is a catalogue card containing every value needed by a particular query.",
          "A range scan is finding the first matching card and walking adjacent cards until the range ends.",
          "A filesort is a separate sorting step after the catalogue has found candidate rows."
        ),
        note(
          "note",
          "Analogy boundary",
          "Unlike a paper catalogue, InnoDB updates indexes transactionally with row changes, applies locking rules, and may split pages when records are inserted."
        ),
      ],
    },
    {
      title: "Where Indexes Fit in a Query",
      blocks: [
        p(
          "A useful mental sequence is: parse and resolve names, transform the query, estimate candidate access paths, choose a plan, read records, apply residual predicates, produce rows, and possibly sort or aggregate.",
          "An index is selected during planning, but its actual page reads occur during execution.",
          "A syntactically matching predicate is not sufficient: the indexed expression, type, collation, leading key parts, and estimated selectivity all matter.",
          "Use EXPLAIN to inspect the chosen plan and EXPLAIN ANALYZE to compare estimated work with observed iterator work on supported MySQL versions."
        ),
        diagram(
          `SQL predicates and required output
                 |
                 v
          optimizer candidates
            /           \\
      table scan      B-tree paths
                         |
              equality prefix / range
                         |
                  leaf records read
                    /          \\
             index covers     clustered lookup
                    \\          /
                  residual filters
                         |
                 sort / aggregate
                         |
                     result rows`,
          "The index is one stage of a complete execution plan."
        ),
        table(
          ["Question", "Where to investigate"],
          [
            ["Which key was selected?", "EXPLAIN key and possible_keys"],
            ["How much of the key was used?", "key_len, used_key_parts in EXPLAIN FORMAT=JSON"],
            ["How many rows were expected?", "rows and filtered estimates"],
            ["How many rows were actually visited?", "EXPLAIN ANALYZE iterator rows and loops"],
            ["Did sorting or temporary work remain?", "Extra, JSON plan details, and ANALYZE output"],
            ["Did reads reach storage or hit memory?", "Performance Schema and buffer-pool instrumentation"],
          ]
        ),
      ],
    },
    {
      title: "B-tree Internals: Pages, Keys, and Height",
      blocks: [
        p(
          "InnoDB organizes each index as pages, commonly 16 KiB by default, although the configured page size can differ.",
          "A page has headers, a directory, record metadata, free space, and records; therefore its usable capacity is less than its nominal byte size.",
          "The root page is the entry point, internal pages contain separator keys and child-page references, and leaf pages contain the records for that index.",
          "As a tree grows, a full page may split and a separator is propagated upward; splits can add work and fragment locality, but they preserve the ordered tree."
        ),
        p(
          "A lookup follows a short path from root to leaf, then examines records in the leaf page.",
          "A range may cross several leaf pages; neighboring leaf pages are linked in key order, so a contiguous range is generally more efficient than many unrelated point lookups.",
          "The tree height depends on page fan-out and record width, not just row count.",
          "Wider keys reduce the number of records that fit in a page, can reduce internal-page fan-out, increase tree size, and amplify work in every secondary index that stores the primary key."
        ),
        diagram(
          `                         root page
                  [  30 |  60 |  90  ]
                  /      |      |      \\
                 v       v      v       v
        internal pages with separator keys
             /             |             \\
            v              v              v
      leaf [..30) <-> leaf [30..60) <-> leaf [60..90)
       ordered record links across leaf pages`,
          "A simplified B+ tree: internal records route searches; leaf records hold index entries."
        ),
        table(
          ["Structure", "Contains", "What it helps explain"],
          [
            ["Root", "Search separators and child pointers", "Why every point search starts at the same logical entry point"],
            ["Internal node", "Ordered separators and child references", "Fan-out and tree height"],
            ["Leaf page", "Ordered key records", "Range reads, coverage, and row payload"],
            ["Page directory", "Slots that help find records within a page", "A page is not a flat array scan in every lookup"],
            ["Sibling links", "References between neighboring leaves", "Forward and reverse range traversal"],
            ["Free space", "Space available for future record changes", "Insert locality and page split likelihood"],
          ]
        ),
        note(
          "note",
          "Page size is not record capacity",
          "Do not estimate rows per page as page_size divided by column bytes alone. Record headers, variable-length fields, page structures, and the clustered or secondary payload all use space."
        ),
      ],
    },
    {
      title: "B-tree Internals: Splits, Fill, and Locality",
      blocks: [
        p(
          "An insert must find its position in key order and make room in the target leaf page.",
          "If the page has enough free space, InnoDB inserts the record there; if it does not, the page is reorganized or split and records are redistributed.",
          "A split can dirty multiple pages and update parent separators, and a cascading split can propagate toward the root.",
          "This work is part of the write cost, not a one-time event."
        ),
        p(
          "Increasing sequential keys often direct new records toward the right edge of a B-tree, which gives favorable locality for append-oriented workloads.",
          "This is not a universal rule that every ascending key is always optimal: concurrency, page contention, insertion pattern, and actual workload matter.",
          "Random keys distribute inserts across the tree and can cause more page churn and less locality.",
          "A random UUID also widens every secondary record when it is the clustered primary key, because InnoDB includes the primary key in secondary indexes."
        ),
        table(
          ["Workload pattern", "Likely physical behavior", "What to measure"],
          [
            ["Increasing integer key", "Often appends near the right edge", "Insert throughput, page splits, hot-page contention"],
            ["Random UUID key", "Insert positions distributed across leaves", "Index size, buffer-pool residency, write latency"],
            ["Time-ordered UUID", "More locality than random UUIDs", "Actual key distribution and contention"],
            ["Update indexed value", "Delete/insert-like index maintenance may occur", "Affected index count and undo/redo work"],
            ["Bulk load in key order", "Can build more sequentially", "Load time, resulting index size, post-load statistics"],
          ]
        ),
        note(
          "warning",
          "Do not tune from folklore",
          "A page-split statistic or UUID type alone does not establish a performance problem. Reproduce the write pattern and measure its latency, size, and concurrency effects."
        ),
      ],
    },
    {
      title: "The Clustered Index",
      blocks: [
        p(
          "InnoDB stores each table's row data in the leaf records of one clustered index.",
          "If the table has a primary key, that primary key defines the clustered index.",
          "If no primary key exists, InnoDB selects the first suitable UNIQUE index whose columns are all NOT NULL; if no such key exists, InnoDB creates a hidden row identifier.",
          "A table therefore has one clustered row order, not multiple independently clustered indexes."
        ),
        p(
          "Choosing a primary key affects all secondary indexes because each secondary leaf record carries the primary-key value needed to find the clustered row.",
          "A narrow, stable primary key usually keeps secondary trees smaller than a wide natural key.",
          "The primary key should be immutable where practical: changing it changes the row's clustered identity and the row locator stored in secondary indexes.",
          "A surrogate key is not automatically superior; a natural key can be appropriate when it is narrow, stable, and matches the data model."
        ),
        code(
          `CREATE TABLE trips (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  driver_id    BIGINT UNSIGNED NOT NULL,
  rider_id     BIGINT UNSIGNED NOT NULL,
  status       VARCHAR(20) NOT NULL,
  fare_paise   INT UNSIGNED NOT NULL,
  requested_at DATETIME(6) NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB;`,
          "A narrow surrogate clustered key"
        ),
        table(
          ["Primary-key property", "Typical effect"],
          [
            ["Narrow", "Less primary-key payload in each secondary leaf record"],
            ["Stable", "Avoids relocating the clustered row and its secondary references"],
            ["Unique", "Provides an unambiguous row identity"],
            ["Monotonic", "May improve insertion locality for append-like workloads"],
            ["Meaningful", "Can simplify joins when the key is already the domain identity"],
          ]
        ),
        note(
          "tip",
          "Inspect the actual table",
          "SHOW CREATE TABLE reveals the declared key, while INFORMATION_SCHEMA.STATISTICS and INNODB_INDEXES provide complementary metadata about indexes."
        ),
      ],
    },
    {
      title: "Secondary Indexes and Row Lookups",
      blocks: [
        p(
          "A secondary index contains its declared key columns and the clustered primary-key columns needed to locate the row.",
          "If the query finds one secondary entry but requests an unindexed column, InnoDB uses the stored primary key to search the clustered index for the complete row.",
          "That second traversal is often called a row lookup or bookmark lookup.",
          "For a range returning many matches, repeated clustered lookups can dominate the cost, especially when rows are scattered and not already in memory."
        ),
        diagram(
          `secondary leaf:
  (status='COMPLETED', requested_at='2026-11-02', id=1001)
                    |
                    | id = 1001
                    v
clustered primary tree:
  PRIMARY(id=1001) -> all columns of the trip row`,
          "A secondary key locates an entry; the primary key locates the complete clustered row."
        ),
        code(
          `CREATE INDEX idx_trip_status_time
  ON trips (status, requested_at);

EXPLAIN
SELECT id, driver_id, fare_paise, requested_at
FROM trips
WHERE status = 'COMPLETED'
  AND requested_at >= '2026-11-01 00:00:00';`,
          "An uncovered secondary-index range"
        ),
        p(
          "The query can use the status and requested_at key parts to locate a range.",
          "The selected index already contains the primary key implicitly, so id may be available from the leaf without being repeated in the declared key.",
          "driver_id and fare_paise are not in this secondary record, so producing them requires clustered-row access unless the optimizer chooses a different plan.",
          "Whether the plan is cheaper than a table scan depends on the matching fraction, row width, data locality, buffer-pool state, and execution costs."
        ),
        note(
          "note",
          "Implicit primary-key suffix",
          "InnoDB secondary indexes include primary-key columns, but the precise ordering and visible EXPLAIN representation should be verified for the MySQL version and index definition in use."
        ),
      ],
    },
    {
      title: "The Cost of a Wide Primary Key",
      blocks: [
        p(
          "A secondary index needs the clustered key as its row locator.",
          "If the primary key is a composite `(tenant_id, external_id)`, its key material can make every secondary index wider.",
          "The effect multiplies with the number of secondary indexes and the number of rows.",
          "A design that saves a separate lookup in one query may increase the size of every index and reduce buffer-pool density."
        ),
        table(
          ["Design choice", "Secondary-entry implication", "Questions to ask"],
          [
            ["BIGINT primary key", "Usually compact row locator", "Does it fit the domain and remain stable?"],
            ["CHAR(36) UUID primary key", "Potentially wide text payload per secondary entry", "Can a binary or time-ordered representation help?"],
            ["Composite natural key", "All primary-key parts participate in row location", "Is it narrow and immutable?"],
            ["Surrogate plus UNIQUE natural key", "Compact locator plus one extra unique tree", "Does lookup simplicity justify that extra tree?"],
            ["Large text primary key", "Very wide clustered and secondary structures", "Can the identity be represented by a narrower key?"],
          ]
        ),
        code(
          `SHOW TABLE STATUS LIKE 'trips';

SELECT
  index_name,
  non_unique,
  seq_in_index,
  column_name,
  cardinality,
  sub_part,
  nullable,
  index_type
FROM information_schema.statistics
WHERE table_schema = DATABASE()
  AND table_name = 'trips'
ORDER BY index_name, seq_in_index;`,
          "Inspect declared index shape"
        ),
        note(
          "tip",
          "Compare bytes, not just columns",
          "Use index size from InnoDB metadata and a representative row count to compare key choices; a single column name does not tell you its real payload width."
        ),
      ],
    },
    {
      title: "Unique Indexes and NULL Semantics",
      blocks: [
        p(
          "A UNIQUE index is both an access path and a constraint checked during writes.",
          "It prevents duplicate indexed values according to the column types and collation.",
          "In MySQL, a UNIQUE index can contain multiple NULL values because NULL is treated as distinct for uniqueness checks.",
          "A NOT NULL declaration is needed when the domain requires exactly one non-null value for each unique identity."
        ),
        code(
          `CREATE TABLE user_handles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NOT NULL,
  handle VARCHAR(64) NOT NULL,
  deleted_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tenant_handle (tenant_id, handle)
) ENGINE=InnoDB;

-- A duplicate (tenant_id, handle) fails even if the lookup query
-- does not mention the primary key.
INSERT INTO user_handles (tenant_id, handle)
VALUES (7, 'prince');`,
          "Uniqueness is enforced by the index"
        ),
        table(
          ["Definition", "Important behavior"],
          [
            ["UNIQUE (email)", "No duplicate non-NULL email values"],
            ["UNIQUE (tenant_id, email)", "Uniqueness is scoped to the tenant and email pair"],
            ["UNIQUE nullable_column", "Multiple NULLs are allowed"],
            ["UNIQUE with a collation", "Case and accent behavior follow the collation"],
            ["Unique prefix index", "Only the indexed prefix participates in uniqueness"],
          ]
        ),
        note(
          "warning",
          "Soft delete is not automatic",
          "A plain unique index still considers soft-deleted rows. Model active uniqueness deliberately, for example with a generated key or a schema design appropriate to the exact MySQL version."
        ),
      ],
    },
    {
      title: "Composite Indexes: Lexicographic Order",
      blocks: [
        p(
          "A composite index `(a, b, c)` is ordered lexicographically: compare `a` first, then `b` among equal `a` values, then `c` among equal `(a,b)` values.",
          "It is not three independent indexes stored together.",
          "The order affects which predicates can seek to a narrow interval, which rows are adjacent, and whether the index can provide the requested ordering.",
          "Index-column order is therefore part of query and workload design."
        ),
        diagram(
          `(tenant_id, status, requested_at)
  (1, 'COMPLETED', 10:00)
  (1, 'COMPLETED', 11:00)
  (1, 'PENDING',   09:00)
  (2, 'COMPLETED', 08:00)
  (2, 'PENDING',   12:00)

All rows for tenant 1 are adjacent.
Within a tenant, status groups are adjacent.
Time order is local to each (tenant, status) group.`,
          "Each key part sorts only within the equal values of earlier parts."
        ),
        code(
          `CREATE INDEX idx_trip_tenant_status_time
  ON trips (driver_id, status, requested_at);

-- Equality on the leading columns, followed by a time range.
SELECT id, requested_at
FROM trips
WHERE driver_id = 42
  AND status = 'COMPLETED'
  AND requested_at >= '2026-11-01'
ORDER BY requested_at
LIMIT 100;`,
          "A common composite access path"
        ),
        table(
          ["Predicate / ordering", "How the index can help"],
          [
            ["driver_id = ?", "Seek on the first key part"],
            ["driver_id = ? AND status = ?", "Seek on the first two key parts"],
            ["driver_id = ? AND status = ? AND requested_at >= ?", "Equality prefix followed by a range"],
            ["status = ?", "No direct leftmost seek on this index"],
            ["driver_id = ? ORDER BY status, requested_at", "May use the ordering within this driver group"],
            ["driver_id = ? ORDER BY requested_at", "Status grouping interrupts global time order"],
          ]
        ),
      ],
    },
    {
      title: "The Leftmost-Prefix Rule",
      blocks: [
        p(
          "For an index `(a, b, c)`, ordinary B-tree access can use a leading prefix such as `a`, `(a,b)`, or `(a,b,c)`.",
          "A predicate on `b` alone does not describe one contiguous interval in the full index because every `a` group has its own `b` ordering.",
          "This rule concerns how the B-tree is ordered; it does not mean later columns are wholly useless when a leading key part is absent.",
          "Index Condition Pushdown, skip scan, a full index scan, or another plan may still use the index in some cases, but these are not equivalent to a direct leading-prefix seek."
        ),
        code(
          `CREATE INDEX idx_a_b_c ON sample (a, b, c);

-- Direct leading-prefix access:
SELECT * FROM sample WHERE a = 10;
SELECT * FROM sample WHERE a = 10 AND b = 20;
SELECT * FROM sample WHERE a = 10 AND b = 20 AND c = 30;

-- Not a direct leftmost-prefix search:
SELECT * FROM sample WHERE b = 20;
SELECT * FROM sample WHERE c = 30;

-- A predicate on a can still bound a region; b may then filter it.
SELECT * FROM sample WHERE a = 10 AND c = 30;`,
          "Prefix examples"
        ),
        table(
          ["Index `(a,b,c)`", "Leading search key parts", "Caveat"],
          [
            ["a = 1", "a", "One equality group"],
            ["a = 1 AND b = 2", "a, b", "A narrower equality group"],
            ["a = 1 AND b = 2 AND c = 3", "a, b, c", "Full equality key"],
            ["a = 1 AND c = 3", "a", "c can be evaluated as a residual or pushed condition"],
            ["b = 2", "None as a normal leftmost seek", "Optimizer may consider a skip scan in eligible cases"],
            ["a IN (1,2) AND b = 3", "a and b across multiple ranges", "Actual range construction is plan-dependent"],
          ]
        ),
        note(
          "note",
          "Prefix is a starting point",
          "Always verify the selected access path. A full scan of a narrow covering index can be reasonable even when a predicate is not a leftmost prefix."
        ),
      ],
    },
    {
      title: "Choosing Composite Column Order",
      blocks: [
        p(
          "A frequent starting heuristic is to put equality-constrained columns before a range-constrained column.",
          "Then compare the candidate orders against all important query shapes, including their ORDER BY and GROUP BY requirements.",
          "Selectivity alone is not a universal rule for ordering columns: equalities on multiple columns can often be used together, and physical ordering and workload coverage can matter more than whichever column is most selective in isolation.",
          "A useful design is one that serves a defined set of high-value queries without creating too much write and storage cost."
        ),
        table(
          ["Workload predicate", "Candidate key", "Why it may fit"],
          [
            ["tenant = ? AND status = ? AND time >= ?", "(tenant_id, status, requested_at)", "Equality prefix then range"],
            ["tenant = ? AND time >= ?", "(tenant_id, requested_at)", "Avoids an unconstrained status between tenant and time"],
            ["status = ? AND time >= ?", "(status, requested_at)", "Useful if this query is frequent and status is acceptable first"],
            ["driver = ? ORDER BY time DESC LIMIT 20", "(driver_id, requested_at DESC)", "Can seek to one driver and walk recent entries"],
            ["tenant = ? AND status IN (...) ORDER BY time", "Several possible orders", "IN-list ordering may require merging or sorting"],
          ]
        ),
        list(
          "List the production query shapes and their frequency before proposing a key.",
          "Mark each predicate as equality, range, expression, or optional.",
          "Mark output columns, sort order, grouping, and LIMIT for each query.",
          "Identify the longest useful equality prefix and the first range key part.",
          "Check whether one candidate can serve multiple queries without harming the common path.",
          "Validate with actual plans and representative data rather than relying on a slogan."
        ),
      ],
    },
    {
      title: "Equality, IN, and Range Boundaries",
      blocks: [
        p(
          "Equality predicates can narrow an index search to one key value, and consecutive equality parts can form a composite prefix.",
          "An `IN` list may be represented as multiple equality ranges; the number and cost of ranges grow with the list and with duplicates or overlapping values.",
          "A range predicate such as `<`, `>=`, `BETWEEN`, or a prefix pattern generally defines an interval on the next usable key part.",
          "After a range key part, later parts are often useful for filtering within scanned entries or for coverage, but generally do not further narrow the same simple contiguous range."
        ),
        code(
          `CREATE INDEX idx_driver_time_fare
  ON trips (driver_id, requested_at, fare_paise);

EXPLAIN
SELECT id, fare_paise
FROM trips
WHERE driver_id = 42
  AND requested_at >= '2026-11-01'
  AND requested_at <  '2026-12-01'
  AND fare_paise >= 30000;`,
          "Equality, range, then residual condition"
        ),
        table(
          ["Key part", "Likely role for this query"],
          [
            ["driver_id", "Equality prefix"],
            ["requested_at", "Range boundary after the equality prefix"],
            ["fare_paise", "May filter index entries; not necessarily another contiguous range bound"],
            ["id", "Implicit primary-key payload in the secondary index"],
          ]
        ),
        note(
          "warning",
          "Use half-open time ranges",
          "For timestamp windows, `>= start AND < next_start` avoids ambiguous end-of-day precision and composes cleanly across adjacent intervals."
        ),
      ],
    },
    {
      title: "Index Order, ORDER BY, and LIMIT",
      blocks: [
        p(
          "An index can provide rows in key order when the requested ORDER BY matches the index order after fixed equality key parts are removed.",
          "A `LIMIT` query can benefit enormously when the engine can stop after finding a small number of matching rows in the desired order.",
          "If an intervening key part varies, later columns are ordered only within each value of that part, not globally across the result.",
          "A filesort in EXPLAIN does not necessarily mean a disk sort; it names a sorting operation and the implementation may keep it in memory."
        ),
        code(
          `CREATE INDEX idx_driver_time
  ON trips (driver_id, requested_at);

EXPLAIN
SELECT id, requested_at, status
FROM trips
WHERE driver_id = 42
ORDER BY requested_at DESC
LIMIT 20;

-- Contrast: status intervenes before requested_at.
CREATE INDEX idx_driver_status_time
  ON trips (driver_id, status, requested_at);

EXPLAIN
SELECT id, requested_at, status
FROM trips
WHERE driver_id = 42
ORDER BY requested_at DESC
LIMIT 20;`,
          "Ordering can depend on intermediate key parts"
        ),
        table(
          ["Index", "Predicate", "Requested order", "Potential issue"],
          [
            ["(driver, time)", "driver = 42", "time DESC", "Reverse traversal may satisfy the order"],
            ["(driver, status, time)", "driver = 42", "time DESC", "Rows are grouped by status before time"],
            ["(status, time)", "status = 'DONE'", "time DESC", "Equality removes the leading status group"],
            ["(status, time)", "status IN ('DONE','OPEN')", "time DESC", "Several status groups may not form one global time order"],
          ]
        ),
      ],
    },
    {
      title: "Descending Indexes",
      blocks: [
        p(
          "MySQL 8.0 supports physical descending key parts in InnoDB indexes.",
          "Before descending-index support, a DESC declaration was not equivalent to a physically descending key in the same way, although a B-tree can often be scanned in reverse.",
          "A key with mixed directions can be useful when the query needs mixed-order columns, and explicit direction communicates the intended order.",
          "For a single uniformly reversed order, an ascending index may still be traversed backward; verify rather than assuming that a DESC index is always faster."
        ),
        code(
          `CREATE INDEX idx_driver_recent
  ON trips (driver_id ASC, requested_at DESC, id DESC);

EXPLAIN
SELECT id, requested_at
FROM trips
WHERE driver_id = 42
ORDER BY requested_at DESC, id DESC
LIMIT 50;`,
          "A deterministic recent-trip ordering"
        ),
        p(
          "Adding the primary key as a tie-breaker makes pagination order deterministic when timestamps collide.",
          "The declared direction of that primary-key suffix can matter for the requested mixed ordering.",
          "Descending key parts add no special mechanism for a non-sargable predicate, and they do not make a query selective by themselves.",
          "Check version support, SHOW CREATE TABLE, EXPLAIN, and measured work on the deployed server."
        ),
        note(
          "tip",
          "Index for the whole ORDER BY",
          "Match the complete ordering, including tie-breakers, and test the equality prefix and LIMIT together."
        ),
      ],
    },
    {
      title: "Covering Indexes",
      blocks: [
        p(
          "An index is covering for a particular query when the engine can obtain every value that query needs from the index record.",
          "Coverage is query-specific: the same index may cover a count or narrow listing but not `SELECT *`.",
          "A covered secondary range can avoid traversing the clustered tree for each matching row, which can greatly reduce random page access.",
          "Covering does not mean zero work: the engine still reads index pages, evaluates predicates, performs visibility checks as needed, and may sort or aggregate."
        ),
        code(
          `CREATE INDEX idx_completed_time_fare
  ON trips (status, requested_at, fare_paise);

EXPLAIN
SELECT status, requested_at, fare_paise
FROM trips
WHERE status = 'COMPLETED'
  AND requested_at >= '2026-11-01'
  AND requested_at <  '2026-12-01';`,
          "A narrow reporting query may be covered"
        ),
        table(
          ["Query requirement", "Stored in this secondary entry?"],
          [
            ["status", "Yes: declared key part"],
            ["requested_at", "Yes: declared key part"],
            ["fare_paise", "Yes: declared key part"],
            ["primary key id", "Implicitly present as row locator"],
            ["driver_id", "No: requires a row lookup unless another plan is chosen"],
          ]
        ),
        p(
          "Traditional EXPLAIN may show `Using index` when a query is covered by the index.",
          "The phrase `Using index condition` is different: Index Condition Pushdown evaluates a condition from index data before fetching the clustered row, but it does not by itself mean the query is covered.",
          "A covering index can be much larger than the minimal filtering index; measure saved clustered reads against added page and write cost."
        ),
        note(
          "warning",
          "Do not append every SELECT column",
          "A very wide covering index consumes buffer-pool capacity, increases redo and write work, and can slow all modifications. Add payload columns only for a demonstrated workload."
        ),
      ],
    },
    {
      title: "Index Condition Pushdown",
      blocks: [
        p(
          "Index Condition Pushdown (ICP) lets InnoDB evaluate eligible conditions using fields available in a secondary index before fetching the full clustered row.",
          "This can reduce clustered-row lookups when the index scan visits candidates that fail a later condition.",
          "ICP is not the same as extending the B-tree search interval: it may filter entries after the range has already been selected.",
          "It also is not the same as covering: rows that pass the pushed condition may still require clustered lookup for output columns."
        ),
        code(
          `CREATE INDEX idx_driver_time_fare
  ON trips (driver_id, requested_at, fare_paise);

EXPLAIN
SELECT id, driver_id, requested_at, fare_paise, status
FROM trips
WHERE driver_id = 42
  AND requested_at >= '2026-11-01'
  AND fare_paise >= 30000
  AND status = 'COMPLETED';`,
          "Inspect range access and pushed conditions"
        ),
        table(
          ["Mechanism", "What it does", "What it does not guarantee"],
          [
            ["Range access", "Selects an interval using usable key parts", "Does not mean every condition became a range bound"],
            ["ICP", "Filters using index columns before row fetch", "Does not necessarily avoid all clustered lookups"],
            ["Covering", "Supplies all required columns from the index", "Does not guarantee the index is smallest or fastest"],
            ["Residual filter", "Checks a condition after candidate retrieval", "Does not imply the plan is wrong"],
          ]
        ),
      ],
    },
    {
      title: "Prefix Indexes for Long Strings",
      blocks: [
        p(
          "A prefix index indexes only the first N characters or bytes of a string column.",
          "It can reduce index size for long strings when the prefix is selective enough for the workload.",
          "Because many values may share a prefix, the engine must inspect candidate records to distinguish full values for equality and uniqueness semantics.",
          "A prefix index cannot cover the full string value, and a unique prefix index enforces uniqueness only for that prefix."
        ),
        code(
          `CREATE TABLE documents (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(1000) NOT NULL,
  PRIMARY KEY (id),
  KEY idx_title_prefix (tenant_id, title(120))
) ENGINE=InnoDB;

EXPLAIN
SELECT id, title
FROM documents
WHERE tenant_id = 7
  AND title = 'An unusually long document title';`,
          "Prefix length is a storage trade-off"
        ),
        list(
          "Check whether the chosen prefix has enough distinct values in representative data.",
          "Measure prefix cardinality, index size, and rows examined for common queries.",
          "Account for character set and collation behavior when interpreting prefix length.",
          "Do not assume `title(120)` can return or cover the full title.",
          "Do not use a unique prefix unless the domain really requires prefixes themselves to be unique."
        ),
      ],
    },
    {
      title: "Expressions, Functions, and Sargability",
      blocks: [
        p(
          "A predicate is often called sargable when it can be translated into a useful search argument on an index.",
          "Wrapping an indexed column in a function can prevent a direct lookup on the original key, because the B-tree is ordered by the stored column value rather than by the computed result.",
          "Type conversion, incompatible collations, leading wildcards, and arithmetic on the indexed side can also change the access path.",
          "The optimizer may simplify or transform some expressions; always inspect the actual plan."
        ),
        code(
          `-- Often cannot use a normal index on requested_at as a range:
  WHERE DATE(requested_at) = '2026-11-30';

-- Express the same day as a half-open range:
  WHERE requested_at >= '2026-11-30 00:00:00'
    AND requested_at <  '2026-12-01 00:00:00';

-- A leading wildcard prevents a normal B-tree prefix seek:
  WHERE email LIKE '%@example.com';

-- A fixed prefix can use a compatible string index:
  WHERE email LIKE 'prince%';`,
          "Prefer predicates on the indexed value"
        ),
        table(
          ["Predicate shape", "Why an ordinary B-tree may struggle", "Possible approach"],
          [
            ["DATE(ts) = ?", "Function computes a value for each candidate", "Rewrite as a timestamp interval"],
            ["LOWER(email) = ?", "Indexed bytes may not equal computed lowercase value", "Use suitable collation or functional key"],
            ["column + 1 = ?", "Expression is on the indexed side", "Rewrite algebraically if semantics permit"],
            ["LIKE '%suffix'", "No fixed leading prefix", "Consider a different search technology or reverse-key design"],
            ["Implicit string-to-number cast", "Comparison may coerce a column", "Use matching types and verify plan"],
          ]
        ),
      ],
    },
    {
      title: "Generated Columns and Functional Indexes",
      blocks: [
        p(
          "A generated column derives a value from an expression and may be VIRTUAL or STORED.",
          "An index on a generated column lets the optimizer search the materialized key value rather than compute the expression for every row.",
          "MySQL 8.0.13 and later support functional key parts, which are implemented using hidden generated-column machinery.",
          "Expression equivalence, determinism, data type, collation, and version-specific restrictions matter when matching a query to the indexed expression."
        ),
        code(
          `CREATE TABLE customers (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email VARCHAR(320) NOT NULL,
  email_normalized VARCHAR(320)
    GENERATED ALWAYS AS (LOWER(email)) STORED,
  PRIMARY KEY (id),
  KEY idx_email_normalized (email_normalized)
) ENGINE=InnoDB;

SELECT id, email
FROM customers
WHERE email_normalized = LOWER('PRINCE@example.com');`,
          "Explicit generated-column index"
        ),
        code(
          `-- MySQL 8.0.13+: functional key-part syntax.
CREATE INDEX idx_customer_email_lower
  ON customers ((LOWER(email)));

EXPLAIN
SELECT id
FROM customers
WHERE LOWER(email) = 'prince@example.com';`,
          "Functional index syntax"
        ),
        note(
          "note",
          "Exact expressions matter",
          "Test the exact query expression on the target MySQL release. A logically similar expression may not match the indexed expression, and generated-column visibility differs by definition."
        ),
      ],
    },
    {
      title: "JSON Paths and Generated Index Keys",
      blocks: [
        p(
          "A JSON document is flexible storage, but a normal B-tree does not index every arbitrary JSON path automatically.",
          "For a frequently queried scalar path, extract the value into a generated column or use a supported functional key part.",
          "Choose an explicit SQL type and collation for the extracted value so comparisons have stable semantics.",
          "Validate malformed, absent, and JSON-null values; path extraction can yield SQL NULL or a JSON value depending on the expression."
        ),
        code(
          `CREATE TABLE events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  payload JSON NOT NULL,
  event_type VARCHAR(40)
    GENERATED ALWAYS AS
      (JSON_UNQUOTE(JSON_EXTRACT(payload, '$.type'))) STORED,
  PRIMARY KEY (id),
  KEY idx_event_type (event_type)
) ENGINE=InnoDB;

EXPLAIN
SELECT id
FROM events
WHERE event_type = 'trip.completed';`,
          "Index a stable JSON attribute"
        ),
        table(
          ["Design question", "Reason"],
          [
            ["Is the JSON path queried frequently?", "Avoid adding keys for incidental one-off paths"],
            ["Is the path scalar and consistently typed?", "Stable scalar values work better as search keys"],
            ["What happens when the path is absent?", "NULL behavior affects selectivity and predicates"],
            ["How long can the extracted value be?", "Generated key width affects every leaf record"],
            ["Can a relational column model it better?", "Frequently filtered core fields often deserve explicit columns"],
          ]
        ),
      ],
    },
    {
      title: "Collations and String Indexes",
      blocks: [
        p(
          "String-index ordering follows the column's character set and collation, not necessarily bytewise order.",
          "A case-insensitive or accent-insensitive collation can treat different spellings as equal for comparisons and unique constraints.",
          "Changing a collation can change index ordering and uniqueness semantics and may require rebuilding indexes.",
          "Comparing a column against an expression with a different collation or character set can introduce conversion and affect index usability."
        ),
        code(
          `SHOW FULL COLUMNS FROM customers;
SHOW CREATE TABLE customers;

EXPLAIN
SELECT id
FROM customers
WHERE email = 'prince@example.com';

-- Inspect the declared character set and collation before
-- changing comparison expressions or uniqueness rules.`,
          "Inspect collation semantics"
        ),
        note(
          "warning",
          "Uniqueness is collation-aware",
          "A case-insensitive UNIQUE index may reject values that differ only by letter case. Confirm that the collation matches the application's identity rules."
        ),
      ],
    },
    {
      title: "Cardinality, Selectivity, and Statistics",
      blocks: [
        p(
          "Cardinality is an estimate of the number of distinct values in an index or key prefix.",
          "Selectivity describes how much a predicate narrows a population; a predicate matching 1% of rows is more selective than one matching 80%.",
          "The optimizer uses statistics to estimate rows and compare scan costs, but estimates are not exact counts.",
          "Statistics can be sampled, stale, skew-blind, or unable to represent correlations between columns."
        ),
        p(
          "A low-cardinality column such as a two-value status can still be useful as part of a composite index, especially when paired with a tenant, account, or time key.",
          "A high-cardinality column is not automatically the best leading key if queries do not constrain it or if a different order supports sorting and joins.",
          "Composite-prefix cardinalities matter: `(tenant_id, status)` can be selective even when status alone is not.",
          "Estimate selectivity from the production distribution, not from a small uniform sample."
        ),
        code(
          `ANALYZE TABLE trips;

SELECT
  index_name,
  seq_in_index,
  column_name,
  cardinality
FROM information_schema.statistics
WHERE table_schema = DATABASE()
  AND table_name = 'trips'
ORDER BY index_name, seq_in_index;`,
          "Refresh and inspect index statistics"
        ),
        table(
          ["Statistic", "Interpretation", "Caution"],
          [
            ["Cardinality", "Estimated distinct values for an index prefix", "Not necessarily an exact COUNT(DISTINCT ...)"],
            ["Rows", "Estimated table rows in traditional EXPLAIN", "Estimate may be far from actual"],
            ["Filtered", "Estimated percentage surviving a condition", "Multiply estimates carefully; correlations matter"],
            ["Histogram", "Distribution statistics for a column", "Does not replace index structure or fix every correlation"],
            ["Actual rows", "Rows produced/visited in EXPLAIN ANALYZE iterators", "Depends on parameter values and data state"],
          ]
        ),
      ],
    },
    {
      title: "Histograms and Skewed Data",
      blocks: [
        p(
          "A column can have a skewed distribution: one status may occur in most rows while rare statuses occur infrequently.",
          "A uniform-cardinality estimate can misjudge such predicates and select a poor access path.",
          "MySQL histograms can provide distribution information for columns, including columns without an index.",
          "Histograms are optimizer statistics, not indexes: they can improve row estimates but do not provide ordered row retrieval."
        ),
        code(
          `ANALYZE TABLE trips
  UPDATE HISTOGRAM ON status
  WITH 16 BUCKETS;

EXPLAIN FORMAT=JSON
SELECT id, driver_id
FROM trips
WHERE status = 'CANCELLED';

-- Remove a histogram when testing a baseline:
ANALYZE TABLE trips
  DROP HISTOGRAM ON status;`,
          "Histogram lifecycle"
        ),
        note(
          "tip",
          "Compare values at both extremes",
          "Test a common value and a rare value. A plan that is good for one parameter can be poor for another when selectivity is skewed."
        ),
      ],
    },
    {
      title: "EXPLAIN: Read the Traditional Plan",
      blocks: [
        p(
          "EXPLAIN shows the optimizer's estimated plan without executing the SELECT.",
          "Traditional tabular output includes table, partitions, type, possible_keys, key, key_len, ref, rows, filtered, and Extra.",
          "These fields are evidence about the plan, not a benchmark; `rows` is an estimate, and `key` names a selected index rather than proving the query is fast.",
          "Always pair the plan with the query's result requirements and, when safe, observed execution."
        ),
        code(
          `EXPLAIN
SELECT id, requested_at, fare_paise
FROM trips
WHERE driver_id = 42
  AND status = 'COMPLETED'
  AND requested_at >= '2026-11-01'
ORDER BY requested_at DESC
LIMIT 20;`,
          "Traditional EXPLAIN"
        ),
        table(
          ["Field", "What it indicates", "Do not infer"],
          [
            ["type", "Access method such as const, ref, range, index, or ALL", "A label alone is not a latency measurement"],
            ["possible_keys", "Indexes the optimizer considered relevant", "That every listed index is usable or beneficial"],
            ["key", "Index chosen for this table access", "That all key columns are used"],
            ["key_len", "Bytes of key considered in access", "A simple count of columns without type/nullability context"],
            ["ref", "Values compared to index key parts", "That the query is covering"],
            ["rows", "Estimated rows examined", "Actual rows"],
            ["filtered", "Estimated fraction passing a condition", "Exact selectivity"],
            ["Extra", "Additional plan notes", "An exhaustive account of every storage-engine operation"],
          ]
        ),
      ],
    },
    {
      title: "EXPLAIN Access Types",
      blocks: [
        table(
          ["Type", "Common interpretation", "Context"],
          [
            ["system", "Single-row system table", "Rare in ordinary application tables"],
            ["const", "At most one matching row using a unique lookup", "Often folded into constants during optimization"],
            ["eq_ref", "One matching row per preceding-row combination", "Common for a unique join key"],
            ["ref", "Rows matching a non-unique key value", "Can be excellent or very broad"],
            ["range", "One or more index intervals", "Inspect estimated and actual rows"],
            ["index", "Full index scan", "May be useful if narrow/covering, or expensive"],
            ["ALL", "Full table scan", "Can be best for broad predicates or small tables"],
          ]
        ),
        p(
          "Access-type ordering is not a universal speed ranking.",
          "A table scan can beat an index when most rows are needed, especially if secondary-index access would cause many clustered lookups.",
          "An `index` scan can read every leaf entry and still be costly despite using an index.",
          "Interpret the access type with row estimates, row width, output volume, ordering, and actual latency."
        ),
      ],
    },
    {
      title: "EXPLAIN FORMAT=JSON and TREE",
      blocks: [
        p(
          "JSON EXPLAIN exposes nested plan details such as access type, chosen key, used key parts, cost estimates, attached conditions, and row estimates.",
          "The precise field names depend on MySQL version and plan shape.",
          "TREE output presents the plan as iterators and makes nested loops and filtering order easier to read.",
          "Neither format turns estimates into measurements; use EXPLAIN ANALYZE when executing the query is safe and representative."
        ),
        code(
          `EXPLAIN FORMAT=JSON
SELECT id, requested_at, fare_paise
FROM trips
WHERE driver_id = 42
  AND status = 'COMPLETED'
  AND requested_at >= '2026-11-01';

EXPLAIN FORMAT=TREE
SELECT id, requested_at, fare_paise
FROM trips
WHERE driver_id = 42
  AND status = 'COMPLETED'
  AND requested_at >= '2026-11-01';`,
          "Read richer plan formats"
        ),
        list(
          "Find the chosen index and the listed used key parts.",
          "Compare estimated rows at the index access and at later filter iterators.",
          "Look for attached conditions that are not part of the search interval.",
          "Check for sort, temporary table, materialization, and nested-loop nodes.",
          "Compare the plan for representative common and rare parameter values."
        ),
      ],
    },
    {
      title: "EXPLAIN ANALYZE: Estimates Versus Actuals",
      blocks: [
        p(
          "EXPLAIN ANALYZE executes the statement and reports actual iterator timing and row counts alongside the plan.",
          "For a SELECT, it can reveal where actual rows differ from estimates and which iterator accounts for work.",
          "It executes the query, so it can consume substantial CPU, memory, I/O, locks, or time; use caution on production data.",
          "Timing is environment-dependent and includes effects of cache warmth, concurrency, result consumption, and instrumentation."
        ),
        code(
          `EXPLAIN ANALYZE
SELECT id, requested_at, fare_paise
FROM trips
WHERE driver_id = 42
  AND status = 'COMPLETED'
  AND requested_at >= '2026-11-01'
ORDER BY requested_at DESC
LIMIT 20;`,
          "An executed plan"
        ),
        table(
          ["Observation", "Possible investigation"],
          [
            ["Actual rows greatly exceed estimate", "Refresh statistics; inspect skew, correlations, and parameter values"],
            ["Many loops on inner iterator", "Inspect join order and rows per outer loop"],
            ["Index iterator fast, sort slow", "Check whether an index can provide required order"],
            ["Many rows filtered after access", "Revisit key order or add a selective key only if workload supports it"],
            ["One run is much faster after another", "Control cache state and repeat; do not compare a cold run to a warm run"],
          ]
        ),
        note(
          "warning",
          "Execution can have side effects",
          "EXPLAIN ANALYZE runs the statement. Do not use it casually on DML, expensive reports, or production workloads; choose a safe replica or bounded test."
        ),
      ],
    },
    {
      title: "Index Dive and Range Estimates",
      blocks: [
        p(
          "For a known equality or range boundary, the optimizer may descend the B-tree to estimate how many records lie in that range.",
          "This is commonly described as an index dive: use the index structure and boundary values to estimate range cardinality.",
          "Index dives are distinct from executing the full query and counting every matching row.",
          "They help explain why a plan's estimate can vary by literal value, and why a plan for a rare key can differ from one for a common key."
        ),
        p(
          "The optimizer balances the cost of obtaining estimates against the cost of choosing a plan with inaccurate estimates.",
          "For equality ranges, IN lists, and composite keys, dive behavior can depend on the query and server version.",
          "InnoDB statistics and sampling also influence estimates; index dives do not make estimates infallible.",
          "Compare EXPLAIN estimates with actual row counts for several values and inspect statistics before changing an index."
        ),
        code(
          `-- Compare a common and a rare key value.
EXPLAIN FORMAT=JSON
SELECT id
FROM trips
WHERE driver_id = 42;

EXPLAIN FORMAT=JSON
SELECT id
FROM trips
WHERE driver_id = 987654;

-- Compare estimates to actual counts in a test environment.
SELECT COUNT(*) FROM trips WHERE driver_id = 42;
SELECT COUNT(*) FROM trips WHERE driver_id = 987654;`,
          "Compare range estimates with distribution"
        ),
        note(
          "note",
          "Plan inspection is not the dive",
          "EXPLAIN exposes optimizer decisions and estimates; it does not provide a step-by-step trace of every internal statistics lookup."
        ),
      ],
    },
    {
      title: "Statistics, Sampling, and Plan Stability",
      blocks: [
        p(
          "InnoDB persistent statistics are maintained across restarts, while automatic recalculation and ANALYZE TABLE refresh estimates as data changes.",
          "A statistics refresh can change a plan even when the SQL and index definitions have not changed.",
          "Sampling means estimated cardinality can vary, and skew or correlation between columns can remain difficult to model.",
          "A production plan regression should be diagnosed with the exact server version, schema, statistics state, parameter values, and data distribution."
        ),
        code(
          `SHOW VARIABLES LIKE 'innodb_stats%';
SHOW VARIABLES LIKE 'innodb_stats_persistent';

ANALYZE TABLE trips;

EXPLAIN FORMAT=JSON
SELECT id
FROM trips
WHERE driver_id = 42
  AND status = 'COMPLETED';`,
          "Refresh statistics as a controlled experiment"
        ),
        list(
          "Capture the original plan and timing before refreshing statistics.",
          "Refresh only in an environment where plan changes can be observed safely.",
          "Re-run the same query literals and compare estimated rows and chosen keys.",
          "Check whether changed data volume, skew, or correlation explains the new estimate.",
          "Do not treat ANALYZE TABLE as a guaranteed optimizer fix."
        ),
      ],
    },
    {
      title: "Index Merge and Multiple Indexes",
      blocks: [
        p(
          "The optimizer can sometimes combine multiple indexes for one table through Index Merge strategies.",
          "This may be useful for certain AND or OR conditions, but combining row-id sets can cost more than a composite index that directly matches the query.",
          "Index Merge does not imply that every predicate has been optimally served.",
          "Compare its estimated and actual work with a candidate composite index and with a table scan."
        ),
        code(
          `CREATE INDEX idx_trips_driver ON trips (driver_id);
CREATE INDEX idx_trips_status ON trips (status);

EXPLAIN
SELECT id
FROM trips
WHERE driver_id = 42
  AND status = 'COMPLETED';`,
          "Inspect the plan for independent single-column keys"
        ),
        p(
          "A composite `(driver_id, status)` key can directly represent the pair and may avoid merging candidate sets.",
          "It also creates a wider maintained index and does not replace the status-only path unless the query can use its leading prefix.",
          "A single-column status index may be useful for status-only workloads, but may be ignored if the value matches a large fraction of rows.",
          "Test alternatives with representative data; do not create every possible composite."
        ),
      ],
    },
    {
      title: "Skip Scan: An Exception, Not a Replacement",
      blocks: [
        p(
          "MySQL 8.0 can consider skip scan for some queries that do not constrain the first part of a composite index.",
          "Conceptually, it enumerates distinct values of the unconstrained leading part and performs searches in later parts for each value.",
          "This is practical only under eligibility and cost conditions, including a manageable number of leading-part distinct values.",
          "It is not equivalent to a direct index on the later column and should not be used to justify a generally mismatched index."
        ),
        code(
          `CREATE INDEX idx_status_driver
  ON trips (status, driver_id);

EXPLAIN FORMAT=JSON
SELECT id
FROM trips
WHERE driver_id = 42;

-- A dedicated index can be a better fit when this query
-- is frequent and the status prefix has many distinct values.
CREATE INDEX idx_driver
  ON trips (driver_id);`,
          "Compare a potential skip scan with a direct key"
        ),
        note(
          "note",
          "Verify the named access",
          "Inspect TREE or JSON EXPLAIN for the actual access method on your release. Do not assume a skip scan was selected merely because the query could theoretically enumerate a prefix."
        ),
      ],
    },
    {
      title: "Invisible Indexes",
      blocks: [
        p(
          "An invisible index is maintained by InnoDB but normally ignored by the optimizer.",
          "It is a reversible way to test whether a plan depends on an index before dropping that index.",
          "Making an index invisible does not remove its storage or write-maintenance cost.",
          "The test is strongest when exercised with representative query coverage and realistic plans."
        ),
        code(
          `-- MySQL 8.0:
ALTER TABLE trips
  ALTER INDEX idx_trip_status_time INVISIBLE;

EXPLAIN
SELECT id
FROM trips
WHERE status = 'COMPLETED'
  AND requested_at >= '2026-11-01';

-- Restore optimizer visibility:
ALTER TABLE trips
  ALTER INDEX idx_trip_status_time VISIBLE;`,
          "Reversible visibility test"
        ),
        code(
          `-- A session can request consideration of invisible indexes
-- for a controlled comparison where supported.
SET SESSION optimizer_switch = 'use_invisible_indexes=on';

EXPLAIN
SELECT id
FROM trips
WHERE status = 'COMPLETED';`,
          "Test visibility in a controlled session"
        ),
        list(
          "Record the original plan and workload before hiding the index.",
          "Hide only one candidate at a time and monitor all important query shapes.",
          "Restore visibility immediately if the change causes a plan regression.",
          "Remember that hidden indexes still consume storage and write resources.",
          "Drop the index only after a safe observation window and a rollback plan."
        ),
        note(
          "warning",
          "Invisible is not free",
          "An invisible index still has to be maintained. It tests optimizer dependence, not the write or storage savings from dropping the index."
        ),
      ],
    },
    {
      title: "Redundant and Overlapping Indexes",
      blocks: [
        p(
          "An index can be redundant when another index has the same leading key parts and can serve the same query patterns.",
          "For example, `(a,b)` can normally serve a leading-prefix lookup on `a`, while a separate `(a)` may be unnecessary.",
          "This does not prove that the shorter key is useless: it may be smaller and cheaper for a very frequent `a`-only scan, or have different uniqueness, collation, prefix, or direction semantics.",
          "Redundancy analysis must include constraints, foreign keys, ordering, coverage, and operational usage."
        ),
        table(
          ["Pair", "Potential overlap", "What to verify"],
          [
            ["(a) and (a,b)", "Longer key has the `a` prefix", "Does short key materially improve hot reads or size?"],
            ["(a,b) and (b,a)", "Different order; not equivalent", "Which query shapes constrain each leading part?"],
            ["UNIQUE(a) and INDEX(a)", "Unique tree may satisfy lookup", "Are collation and constraint semantics identical?"],
            ["(a,b) and (a,b,c)", "Longer key covers the shorter prefix", "Does narrower tree help enough to justify duplication?"],
            ["(a, b DESC) and (a,b)", "Direction may differ for ordering", "Check version, reverse scan, and mixed-direction needs"],
          ]
        ),
        code(
          `SELECT
  object_schema,
  object_name,
  index_name,
  count_read,
  count_write,
  sum_timer_read,
  sum_timer_write
FROM performance_schema.table_io_waits_summary_by_index_usage
WHERE object_schema = DATABASE()
  AND object_name = 'trips'
ORDER BY count_read DESC;`,
          "Inspect observed index I/O counters"
        ),
        note(
          "warning",
          "Unused does not mean unneeded",
          "Counters reset, omit some workloads, and may not capture rare maintenance or failover queries. Review deployment history and constraints before dropping a key."
        ),
      ],
    },
    {
      title: "Foreign Keys and Supporting Indexes",
      blocks: [
        p(
          "A foreign-key child column needs an index whose leading columns can support constraint checks.",
          "InnoDB can create a suitable child index automatically when one is not already present.",
          "A composite index beginning with the child foreign-key columns may serve both the constraint and application queries.",
          "The referenced parent columns must have an appropriate indexed key, typically a primary or unique key under current MySQL rules."
        ),
        code(
          `CREATE TABLE drivers (
  id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE driver_shifts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  driver_id BIGINT UNSIGNED NOT NULL,
  starts_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_driver_start (driver_id, starts_at),
  CONSTRAINT fk_shift_driver
    FOREIGN KEY (driver_id) REFERENCES drivers(id)
) ENGINE=InnoDB;`,
          "A composite index can begin with a foreign key"
        ),
        p(
          "The child index helps InnoDB find referencing rows when a parent key is updated or deleted.",
          "The database does not guarantee that the application has indexed every useful join or filter shape.",
          "A foreign-key index is not automatically a good covering index for every child-table query.",
          "Check SHOW CREATE TABLE after DDL to understand which indexes are explicit and which may have been created to satisfy a constraint."
        ),
      ],
    },
    {
      title: "Write Cost and Write Amplification",
      blocks: [
        p(
          "Every additional secondary index adds work to inserts and deletes, because a corresponding entry must be inserted or removed.",
          "An update to an indexed column can require changing that index entry; if the primary key changes, the clustered record identity and secondary row locators are affected.",
          "Secondary-index maintenance generates redo and undo work, dirties buffer-pool pages, consumes CPU, and can add page splits.",
          "A read optimization must be balanced against write throughput and tail latency."
        ),
        table(
          ["Operation", "Index work to consider"],
          [
            ["INSERT", "Insert clustered row and one entry in each secondary index"],
            ["DELETE", "Remove clustered record and corresponding secondary entries"],
            ["UPDATE unindexed column", "Clustered record update; secondary keys may be unaffected"],
            ["UPDATE secondary-key column", "Old key entry removed and new entry inserted"],
            ["UPDATE primary key", "Clustered identity changes and secondary locators need maintenance"],
            ["Bulk load", "Maintaining each existing secondary tree can dominate load cost"],
          ]
        ),
        p(
          "The same index can create write contention when many transactions modify nearby hot pages.",
          "Wide keys increase bytes written and reduce page density.",
          "Indexes also compete with table data and other indexes for buffer-pool residency.",
          "Measure write latency under the real concurrency and transaction mix, not just the time to insert into an empty single-threaded test table."
        ),
      ],
    },
    {
      title: "Index Storage and Buffer-Pool Footprint",
      blocks: [
        p(
          "An index consumes persistent disk space and buffer-pool space when its pages are cached.",
          "A larger working set can evict useful table or index pages and increase physical reads.",
          "More indexes also increase backup size, replication workload, recovery work, and time for some schema operations.",
          "Index size depends on row count, key width, primary-key width, variable-length encoding, page fill, and data distribution."
        ),
        code(
          `SELECT
  table_name,
  index_name,
  stat_name,
  stat_value
FROM mysql.innodb_index_stats
WHERE database_name = DATABASE()
  AND table_name = 'trips'
  AND stat_name IN ('size', 'n_leaf_pages')
ORDER BY index_name, stat_name;`,
          "Inspect InnoDB index page statistics"
        ),
        note(
          "note",
          "Metadata varies by release",
          "Performance Schema and InnoDB metadata table names or visibility can differ by MySQL version and privileges. Confirm the exact schema in the server documentation."
        ),
      ],
    },
    {
      title: "Index Locks and Concurrency",
      blocks: [
        p(
          "Indexes participate in InnoDB locking because searches and modifications operate on indexed records and ranges.",
          "Under REPEATABLE READ, locking reads and range updates can take next-key locks that cover index records and gaps to prevent phantoms.",
          "A selective, well-chosen access path can reduce the scanned and locked range, but a broad scan can lock more records than expected.",
          "Exact lock behavior depends on isolation level, statement type, access path, uniqueness, and server version."
        ),
        code(
          `START TRANSACTION;

SELECT id
FROM trips
WHERE driver_id = 42
  AND requested_at >= '2026-11-01'
FOR UPDATE;

-- Inspect locks from another session in a controlled lab.
SELECT *
FROM performance_schema.data_locks;

ROLLBACK;`,
          "Observe a locking range read"
        ),
        note(
          "warning",
          "An index changes the lock path",
          "Adding or removing an index can alter which index records a locking statement scans. Re-test concurrency-sensitive transactions after plan changes."
        ),
      ],
    },
    {
      title: "Online DDL and Index Changes",
      blocks: [
        p(
          "Adding or dropping an index can require significant I/O, CPU, temporary space, metadata locks, and replication bandwidth.",
          "InnoDB supports online DDL for many index operations, but the exact algorithm and lock behavior depend on operation and MySQL release.",
          "The word ONLINE does not mean zero impact: concurrent DML can add work and a brief metadata lock is still needed at lifecycle boundaries.",
          "Test the migration against production-like table size and monitor replica lag and free disk."
        ),
        code(
          `-- Request an algorithm and lock mode only when the
-- target server supports them for this exact operation.
ALTER TABLE trips
  ADD INDEX idx_driver_time (driver_id, requested_at),
  ALGORITHM=INPLACE,
  LOCK=NONE;

-- Check the table definition after migration.
SHOW CREATE TABLE trips;`,
          "A migration requires version-specific validation"
        ),
        list(
          "Estimate build duration and temporary disk requirements.",
          "Check long-running transactions that could delay metadata-lock acquisition.",
          "Confirm replica capacity and expected replication lag.",
          "Use a bounded rollout and observe application latency during the build.",
          "Prepare an explicit rollback or visibility strategy before deployment."
        ),
      ],
    },
    {
      title: "The Lab: Start a Reproducible MySQL Instance",
      blocks: [
        p(
          "The following lab uses MySQL 8.0 and synthetic trip data so that index experiments can be repeated without relying on production traffic.",
          "Pin a precise MySQL 8.0 patch version in a real experiment because optimizer behavior and EXPLAIN output can change between releases.",
          "The container command exposes a local development port and uses a named volume so data survives container restarts.",
          "Do not use a production password in a local teaching environment."
        ),
        code(
          `docker run --name mysql-index-lab \\
  -e MYSQL_ROOT_PASSWORD=lab_only_password \\
  -e MYSQL_DATABASE=index_lab \\
  -p 3307:3306 \\
  -v mysql-index-lab-data:/var/lib/mysql \\
  -d mysql:8.0

docker exec -it mysql-index-lab \\
  mysql -uroot -plab_only_password index_lab`,
          "Start the disposable lab server",
          "bash"
        ),
        output(
          `Expected first connection:
mysql>

Verify the server release before running later experiments:
SELECT VERSION();

The exact patch version depends on the image tag resolved by Docker.`
        ),
        note(
          "warning",
          "Lab hygiene",
          "The password above is intentionally local-only. Stop and remove the disposable container and volume when the experiment is complete."
        ),
      ],
    },
    {
      title: "The Lab: Create a Representative Schema",
      blocks: [
        p(
          "Use columns that resemble common workloads: a primary key, tenant and driver identifiers, status, amount, and timestamp.",
          "Keep the row reasonably wide so table scans, secondary lookups, and covering choices have observable differences.",
          "The schema deliberately starts with only the primary key; each subsequent section adds one candidate index at a time."
        ),
        code(
          `DROP TABLE IF EXISTS trips;

CREATE TABLE trips (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id    INT UNSIGNED NOT NULL,
  driver_id    INT UNSIGNED NOT NULL,
  rider_id     INT UNSIGNED NOT NULL,
  status       VARCHAR(16) NOT NULL,
  fare_paise   INT UNSIGNED NOT NULL,
  requested_at DATETIME NOT NULL,
  note_text    VARCHAR(200) NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB;

SHOW CREATE TABLE trips;`,
          "Start from a primary-key-only design"
        ),
        table(
          ["Column", "Role in the lab"],
          [
            ["id", "Clustered primary key and secondary-row locator"],
            ["tenant_id", "Tenant-scoped equality and range filters"],
            ["driver_id", "Driver-scoped lookup and ordering"],
            ["status", "Low-cardinality filter and grouping dimension"],
            ["requested_at", "Range and ordering key"],
            ["fare_paise", "Numeric residual filter and covering candidate"],
            ["note_text", "Wider non-index output to expose row-fetch differences"],
          ]
        ),
      ],
    },
    {
      title: "The Lab: Generate Repeatable Rows",
      blocks: [
        p(
          "A useful plan experiment needs enough rows for the optimizer to distinguish a scan from a selective range.",
          "The recursive common table expression below is intentionally capped and deterministic.",
          "Adjust the limit to suit machine capacity, then reuse the same data for every index comparison.",
          "Avoid changing both data distribution and index design in one experiment."
        ),
        code(
          `SET SESSION cte_max_recursion_depth = 100000;

INSERT INTO trips
  (tenant_id, driver_id, rider_id, status, fare_paise,
   requested_at, note_text)
WITH RECURSIVE seq AS (
  SELECT 1 AS n
  UNION ALL
  SELECT n + 1 FROM seq WHERE n < 100000
)
SELECT
  1 + MOD(n, 100),
  1 + MOD(n * 17, 10000),
  1 + MOD(n * 31, 50000),
  CASE MOD(n, 10)
    WHEN 0 THEN 'CANCELLED'
    WHEN 1 THEN 'PENDING'
    ELSE 'COMPLETED'
  END,
  MOD(n * 7919, 50000),
  DATE_ADD('2026-01-01', INTERVAL MOD(n, 330) DAY),
  CONCAT('trip note number ', n)
FROM seq;

ANALYZE TABLE trips;
SELECT COUNT(*) FROM trips;`,
          "Populate a reproducible synthetic table"
        ),
        output(
          `Expected row count:
COUNT(*)
100000

Status distribution is intentionally skewed:
COMPLETED is common, while PENDING and CANCELLED are less common.
The exact distribution follows the CASE expression above.`
        ),
        note(
          "note",
          "Recursive CTE limits",
          "Some MySQL environments restrict recursion depth or execution time. For larger datasets, use a well-understood numbers-table loader and record its data-generation method."
        ),
      ],
    },
    {
      title: "The Lab: Establish a Scan Baseline",
      blocks: [
        p(
          "Record a baseline before adding indexes.",
          "Run EXPLAIN first, then EXPLAIN ANALYZE on a bounded SELECT in the lab.",
          "Repeat the query several times and note whether the first run differs from warm-cache runs.",
          "Capture the result row count so that later plans are compared for equivalent work."
        ),
        code(
          `EXPLAIN
SELECT id, driver_id, status, requested_at
FROM trips
WHERE tenant_id = 17
  AND status = 'COMPLETED'
  AND requested_at >= '2026-10-01'
ORDER BY requested_at DESC
LIMIT 20;

EXPLAIN ANALYZE
SELECT id, driver_id, status, requested_at
FROM trips
WHERE tenant_id = 17
  AND status = 'COMPLETED'
  AND requested_at >= '2026-10-01'
ORDER BY requested_at DESC
LIMIT 20;`,
          "Baseline plan without a secondary key"
        ),
        output(
          `Typical baseline characteristics:
type: ALL
key: NULL
Extra: Using where; often Using filesort

Actual output varies with statistics, version, and data.
A scan is a reasonable baseline, not evidence of optimizer failure.`
        ),
      ],
    },
    {
      title: "The Lab: Add and Test a Composite Index",
      blocks: [
        p(
          "The target query constrains tenant and status by equality and requested_at by a time range.",
          "A candidate index puts the equality prefix first and the range column after it.",
          "Include only the primary key implicitly carried by InnoDB and the columns justified by the query workload.",
          "Compare both estimated and actual rows before deciding whether the key helped."
        ),
        code(
          `CREATE INDEX idx_trip_tenant_status_time
  ON trips (tenant_id, status, requested_at);

ANALYZE TABLE trips;

EXPLAIN FORMAT=JSON
SELECT id, driver_id, status, requested_at
FROM trips
WHERE tenant_id = 17
  AND status = 'COMPLETED'
  AND requested_at >= '2026-10-01'
ORDER BY requested_at DESC
LIMIT 20;

EXPLAIN ANALYZE
SELECT id, driver_id, status, requested_at
FROM trips
WHERE tenant_id = 17
  AND status = 'COMPLETED'
  AND requested_at >= '2026-10-01'
ORDER BY requested_at DESC
LIMIT 20;`,
          "Test the workload-shaped key"
        ),
        table(
          ["Compare", "Baseline", "With candidate"],
          [
            ["Chosen access path", "Record EXPLAIN", "Record EXPLAIN"],
            ["Estimated rows", "Record estimate", "Record estimate"],
            ["Actual rows and loops", "Record ANALYZE", "Record ANALYZE"],
            ["Sort operation", "Check Extra/TREE", "Check Extra/TREE"],
            ["Latency across repetitions", "Measure consistently", "Measure consistently"],
            ["Index size and write cost", "No added secondary tree", "Include added tree cost"],
          ]
        ),
      ],
    },
    {
      title: "The Lab: Observe the Leftmost Prefix",
      blocks: [
        p(
          "Keep the composite index `(tenant_id, status, requested_at)` and alter only the query predicates.",
          "This isolates what the leading key parts contribute.",
          "The query with status alone does not have a direct leading-prefix seek, while a query with tenant only can use the first key part.",
          "The optimizer may still choose a scan or another plan based on cost."
        ),
        code(
          `-- First key part only.
EXPLAIN SELECT id FROM trips WHERE tenant_id = 17;

-- First two key parts.
EXPLAIN
SELECT id FROM trips
WHERE tenant_id = 17 AND status = 'COMPLETED';

-- Full equality prefix followed by range.
EXPLAIN
SELECT id FROM trips
WHERE tenant_id = 17
  AND status = 'COMPLETED'
  AND requested_at >= '2026-10-01';

-- Leading key part is absent.
EXPLAIN
SELECT id FROM trips WHERE status = 'COMPLETED';`,
          "Change one predicate shape at a time"
        ),
        output(
          `Expected reasoning, not a guaranteed literal plan:
tenant_id only can use the first key part.
tenant_id plus status can use a longer equality prefix.
adding requested_at can bound a range after the equality prefix.
status alone cannot form the ordinary leading prefix.
Cost estimates may still select a scan for a broad result.`
        ),
      ],
    },
    {
      title: "The Lab: Range Columns and Residual Predicates",
      blocks: [
        p(
          "Add a third key part after a range and observe whether it narrows the scanned interval or merely filters entries.",
          "The distinction is important because a query can mention every indexed column without all of them participating in range construction.",
          "Compare a candidate that places fare before time with one that places it after time only if both orders correspond to real workload needs."
        ),
        code(
          `CREATE INDEX idx_trip_tenant_fare_time
  ON trips (tenant_id, fare_paise, requested_at);

EXPLAIN FORMAT=JSON
SELECT id, requested_at, fare_paise
FROM trips
WHERE tenant_id = 17
  AND fare_paise >= 30000
  AND requested_at >= '2026-10-01';

EXPLAIN FORMAT=JSON
SELECT id, requested_at, fare_paise
FROM trips
WHERE tenant_id = 17
  AND requested_at >= '2026-10-01'
  AND fare_paise >= 30000;`,
          "Compare candidate key orders"
        ),
        table(
          ["Order", "Potential strength", "Potential weakness"],
          [
            ["(tenant, fare, time)", "Selective fare range can narrow early", "Time order is local to fare values"],
            ["(tenant, time, fare)", "Time range and order can be served", "Fare may filter after the time range begins"],
            ["(tenant, status, time)", "Status-scoped timeline", "Does not serve fare-first workloads directly"],
          ]
        ),
      ],
    },
    {
      title: "The Lab: Measure Covering Behavior",
      blocks: [
        p(
          "Compare a narrow query that needs only the key with a query that requests note_text.",
          "The first may be covered by the existing secondary index plus its implicit primary key.",
          "The second requires a clustered lookup because note_text is not stored in that index.",
          "Use plan details and performance instrumentation; do not infer coverage only from the fact that EXPLAIN shows a key name."
        ),
        code(
          `EXPLAIN
SELECT id, requested_at
FROM trips
WHERE tenant_id = 17
  AND status = 'COMPLETED';

EXPLAIN
SELECT id, requested_at, note_text
FROM trips
WHERE tenant_id = 17
  AND status = 'COMPLETED';

-- Consider this only as a measured experiment.
CREATE INDEX idx_covering_trip_listing
  ON trips (tenant_id, status, requested_at, driver_id);`,
          "Compare narrow and wider output"
        ),
        note(
          "warning",
          "Coverage has a price",
          "Do not add note_text or every output field to the index merely to force `Using index`; wide strings can make a poor covering key."
        ),
      ],
    },
    {
      title: "The Lab: Handler Counters and Session Measurements",
      blocks: [
        p(
          "Handler counters can provide a coarse view of server-level row access patterns for a session.",
          "They are not a complete physical-I/O meter and do not replace Performance Schema or a controlled benchmark.",
          "Take before-and-after snapshots around one query in an isolated session, and avoid mixing unrelated statements into the measurement interval."
        ),
        code(
          `FLUSH STATUS;

SELECT COUNT(*)
FROM trips
WHERE tenant_id = 17
  AND status = 'COMPLETED';

SHOW SESSION STATUS LIKE 'Handler_read%';
SHOW SESSION STATUS LIKE 'Rows%';`,
          "Collect a coarse session snapshot"
        ),
        table(
          ["Counter family", "Useful interpretation", "Limitation"],
          [
            ["Handler_read_key", "Index-key reads requested by the server", "Not a direct count of disk page reads"],
            ["Handler_read_next", "Sequential reads through an index result", "Can be large for a broad range"],
            ["Handler_read_rnd_next", "Sequential row reads often associated with scans", "Interpret together with plan and engine behavior"],
            ["Rows_examined", "Rows examined by statements as reported by server status", "Not a latency or I/O measure"],
          ]
        ),
      ],
    },
    {
      title: "The Lab: Invisible-Index Safety Test",
      blocks: [
        p(
          "Test whether a candidate index is essential to representative plans by making it invisible in the lab.",
          "Do not drop it yet: invisibility keeps maintenance and storage in place and is reversible.",
          "Capture plans for every important query that might use the index, including rare but operationally important paths.",
          "Re-enable it after the experiment and compare the affected plans."
        ),
        code(
          `ALTER TABLE trips
  ALTER INDEX idx_trip_tenant_status_time INVISIBLE;

EXPLAIN FORMAT=TREE
SELECT id, requested_at
FROM trips
WHERE tenant_id = 17
  AND status = 'COMPLETED'
ORDER BY requested_at DESC
LIMIT 20;

ALTER TABLE trips
  ALTER INDEX idx_trip_tenant_status_time VISIBLE;`,
          "Hide then restore one candidate"
        ),
        output(
          `Observe:
Did the chosen key change?
Did estimated rows change?
Did a sort or table scan appear?
Which other query shapes regressed?

An optimizer plan change is not by itself proof of a user-visible latency change.`
        ),
      ],
    },
    {
      title: "The Lab: Compare Write Throughput",
      blocks: [
        p(
          "Read-only plan testing cannot quantify index write amplification.",
          "Run comparable insert batches with and without candidate secondary indexes, using the same schema, row distribution, transaction size, and concurrency.",
          "Measure throughput and latency distributions, not just total elapsed time.",
          "Separate table creation and warm-up from the measured interval, and repeat the experiment."
        ),
        code(
          `-- Capture index definitions before the comparison.
SHOW CREATE TABLE trips;

-- Record counters before and after a representative workload.
SHOW GLOBAL STATUS LIKE 'Innodb_rows_inserted';
SHOW GLOBAL STATUS LIKE 'Innodb_os_log_written';

-- Use the application's representative batch insert here.
-- Run one controlled case with candidate indexes and one
-- otherwise identical case without them.

SHOW GLOBAL STATUS LIKE 'Innodb_rows_inserted';
SHOW GLOBAL STATUS LIKE 'Innodb_os_log_written';`,
          "Measure a controlled write workload"
        ),
        list(
          "Keep the database version, hardware, concurrency, and transaction sizes constant.",
          "Include updates to indexed columns if the application performs them.",
          "Capture p50 and tail latency as well as rows per second.",
          "Track redo volume, page writes, replica lag, and index size.",
          "Do not extrapolate a single-thread empty-table result to a busy production system."
        ),
      ],
    },
    {
      title: "EXPLAIN Output: Common Signals",
      blocks: [
        table(
          ["Signal", "Meaning", "Next question"],
          [
            ["Using index", "Query may be covered by an index", "Which required values are read from that index?"],
            ["Using index condition", "ICP evaluates eligible index conditions", "Are clustered row lookups still required?"],
            ["Using where", "A condition is evaluated as a filter", "How many rows reach this filter?"],
            ["Using filesort", "A separate sort operation is used", "Can an order-compatible key help enough?"],
            ["Using temporary", "A temporary table is used for part of execution", "Which grouping or materialization step caused it?"],
            ["Backward index scan", "Index is traversed in reverse order", "Does that satisfy the full requested ordering?"],
          ]
        ),
        p(
          "Extra is useful but compact and version-dependent.",
          "A desirable label does not guarantee a good end-to-end plan, and a label that sounds concerning can be acceptable for a small result.",
          "Read the entire plan and compare it to measured work."
        ),
      ],
    },
    {
      title: "Common Indexing Mistakes",
      blocks: [
        list(
          "Creating one index for every WHERE column without checking column combinations or write cost.",
          "Assuming a low-cardinality column can never be useful or a high-cardinality column is always the best first key.",
          "Putting a range column before an equality column without comparing the actual workload.",
          "Expecting `(a,b)` to provide a direct lookup on `b` alone.",
          "Wrapping an indexed column in a function and assuming the original B-tree remains a direct search path.",
          "Adding every SELECT column to a covering index and making the tree much wider.",
          "Assuming `key != NULL` means the query is fast or fully covered.",
          "Trusting EXPLAIN's estimated rows as actual row counts.",
          "Treating a full table scan as an optimizer defect for a broad query.",
          "Dropping an index because recent counters show no reads without checking rare workload paths.",
          "Changing a primary key without calculating its effect on all secondary indexes.",
          "Deploying online DDL without considering disk, metadata locks, replica lag, and rollback."
        ),
      ],
    },
    {
      title: "A Practical Index-Design Checklist",
      blocks: [
        list(
          "Start from measured, frequent, or latency-critical SQL—not from a list of columns.",
          "Capture actual predicates, parameter distributions, output columns, joins, grouping, ordering, and LIMIT.",
          "Choose the smallest leading prefix that supports the most valuable query shape.",
          "Put equality predicates before the first range where that suits the workload and sort requirements.",
          "Check whether a key supplies requested ordering or only filters rows.",
          "Estimate secondary row lookups and whether a narrow covering key can avoid them.",
          "Account for the primary-key suffix and the number and width of all other indexes.",
          "Review uniqueness, foreign keys, collation, generated expressions, and NULL semantics.",
          "Compare candidate plans with EXPLAIN and measured execution on representative data.",
          "Measure write throughput, index size, buffer-pool impact, and migration impact.",
          "Use invisible indexes and staged rollout to test risk where supported.",
          "Document the query shape and reason each non-obvious index exists."
        ),
      ],
    },
    {
      title: "Index Decision Worksheet",
      blocks: [
        table(
          ["Field", "Record for each candidate"],
          [
            ["Query identity", "SQL digest, owner, endpoint, or report name"],
            ["Frequency", "Calls per second/day and peak pattern"],
            ["Latency goal", "Target percentile and current observed values"],
            ["Predicates", "Equality, IN, range, expression, optional filters"],
            ["Sort and limit", "Complete ORDER BY, tie-breaker, and LIMIT"],
            ["Output", "Columns required after filtering"],
            ["Data distribution", "Common, rare, skewed, correlated, tenant-specific"],
            ["Candidate order", "Why each key part appears at its position"],
            ["Plan evidence", "Estimated and actual rows, loops, sort, coverage"],
            ["Write/storage impact", "Rows modified, bytes, redo, index pages"],
            ["Rollout", "Migration algorithm, monitoring, rollback, invisibility test"],
          ]
        ),
        p(
          "Completing this worksheet turns an index from a speculative schema change into a testable workload hypothesis.",
          "The hypothesis should state what gets cheaper, what work remains, and what resource cost is added."
        ),
      ],
    },
    {
      title: "Practice: Read the Key Order",
      blocks: [
        p(
          "Assume `idx_orders_tenant_status_created` is defined as `(tenant_id, status, created_at)`.",
          "For each query, write down the longest direct equality prefix, the first range key part, any residual filter, and whether the index order can satisfy ORDER BY."
        ),
        code(
          `-- A
SELECT id FROM orders WHERE tenant_id = 8;

-- B
SELECT id FROM orders
WHERE tenant_id = 8 AND status = 'PAID';

-- C
SELECT id FROM orders
WHERE tenant_id = 8 AND created_at >= '2026-01-01';

-- D
SELECT id FROM orders
WHERE status = 'PAID' AND created_at >= '2026-01-01';

-- E
SELECT id FROM orders
WHERE tenant_id = 8 AND status = 'PAID'
  AND created_at >= '2026-01-01'
ORDER BY created_at DESC;`,
          "Exercise: reason about five predicate shapes"
        ),
        output(
          `Hints:
A uses the first key part.
B uses the first two key parts.
C can seek on tenant_id; created_at is not adjacent without status.
D has no ordinary leading-prefix seek.
E has equality prefix followed by a range; verify order support in EXPLAIN.`
        ),
      ],
    },
    {
      title: "Practice: Design Competing Indexes",
      blocks: [
        p(
          "A multi-tenant order service has these measured query shapes: tenant-scoped latest orders, status counts per tenant, and overdue unpaid orders.",
          "Do not immediately create three indexes.",
          "Propose candidate keys, identify possible overlap, and explain which sort or range each key serves.",
          "For each candidate, state its write and storage trade-off."
        ),
        table(
          ["Query", "Predicate and output", "Candidate questions"],
          [
            ["Latest orders", "tenant_id = ?; ORDER BY created_at DESC LIMIT 50", "Would (tenant_id, created_at DESC) work?"],
            ["Status counts", "tenant_id = ?; GROUP BY status", "Could (tenant_id, status) help grouping?"],
            ["Overdue unpaid", "tenant_id = ? AND status = ? AND due_at < ?", "Equality prefix then due_at range?"],
            ["Order detail", "PRIMARY KEY id = ?", "Does the clustered lookup already suffice?"],
          ]
        ),
        list(
          "Which query is most latency-critical and most frequent?",
          "Can one composite key serve more than one shape through a leftmost prefix?",
          "Would a range key interfere with a requested global sort?",
          "How wide are the key parts and the clustered primary key?",
          "Which plan and write experiment would decide between candidates?"
        ),
      ],
    },
    {
      title: "Practice: Diagnose a Plan Regression",
      blocks: [
        p(
          "A query used `idx_tenant_status_time` last week and now scans the table after a bulk import.",
          "The SQL is unchanged, and the imported data made one status value much more common.",
          "Build a diagnostic sequence that distinguishes stale statistics, changed selectivity, a changed parameter value, and a competing plan."
        ),
        list(
          "Capture server version, exact SQL, bind values, schema, and current EXPLAIN output.",
          "Compare estimated rows and actual rows for the old and new parameter distributions.",
          "Inspect index statistics and refresh them in a controlled test.",
          "Test a histogram if skew is important and the version supports it.",
          "Compare plans for common and rare values using EXPLAIN ANALYZE on safe data.",
          "Consider a plan hint only after explaining why cost estimates repeatedly choose incorrectly.",
          "Document a rollback if a production mitigation changes optimizer behavior."
        ),
      ],
    },
    {
      title: "Practice: Invisible-Index Removal",
      blocks: [
        p(
          "A dashboard reports that `idx_legacy_status` has no reads over the last day.",
          "The index is used by monthly reconciliation and supports a foreign-key operation.",
          "Explain why the one-day read counter is insufficient evidence for removal and draft a safer test."
        ),
        list(
          "Confirm whether the index enforces UNIQUE semantics or supports a constraint.",
          "Search scheduled jobs, failover procedures, and infrequent reports that use it.",
          "Inspect the counter reset interval and verify all replicas and application instances.",
          "Make the candidate invisible in a controlled environment and test the full workload calendar.",
          "Keep a rollback plan and monitor plans while invisible.",
          "Remember invisibility does not remove write cost; dropping is a separate measured decision."
        ),
      ],
    },
    {
      title: "Common Questions",
      blocks: [
        {
          type: "qa",
          items: [
            {
              question: "Is a primary-key lookup always faster than a secondary-index lookup?",
              answer:
                "A primary key directly identifies the clustered row, while an uncovered secondary lookup may require another tree traversal. But cache state, row count, output, and competing plans still determine measured latency.",
            },
            {
              question: "Does every index make SELECT queries faster?",
              answer:
                "No. A broad or unselective index can cost more than a table scan, and an index can add sorting, row lookups, or maintenance overhead.",
            },
            {
              question: "Can a composite index replace its leftmost single-column index?",
              answer:
                "Often it can serve the same leading-prefix predicates, but the narrower single-column tree may be cheaper for some scans. Compare actual plans, size, and workload.",
            },
            {
              question: "Why can MySQL ignore an index that matches the WHERE clause?",
              answer:
                "The optimizer may estimate that a scan or another key costs less, or the predicate may not be sargable or compatible with the index ordering and types.",
            },
            {
              question: "What does `Using index` mean?",
              answer:
                "It commonly signals a covering read from the index. It does not mean the query is automatically fast or that no other work is performed.",
            },
            {
              question: "What does `Using index condition` mean?",
              answer:
                "It indicates Index Condition Pushdown for eligible predicates. Clustered-row reads may still be needed for output columns.",
            },
            {
              question: "Does a range predicate make later columns useless?",
              answer:
                "Not necessarily. Later columns may support filtering from index entries, ICP, coverage, or ordering in some shapes, even when they do not further narrow the same contiguous range.",
            },
            {
              question: "Can a low-cardinality status column be indexed?",
              answer:
                "Yes, particularly as part of a composite key. Its usefulness depends on distribution, query shape, table size, and the cost of retrieving matches.",
            },
            {
              question: "What is an index dive?",
              answer:
                "It is a way for the optimizer to estimate rows in an index range by inspecting the B-tree boundaries, rather than executing the full query and counting all rows.",
            },
            {
              question: "Does an invisible index stop consuming resources?",
              answer:
                "No. It remains stored and maintained; it is hidden from normal optimizer consideration.",
            },
            {
              question: "Should I index every foreign key?",
              answer:
                "Ensure a suitable child-side index exists for constraint checks. A composite index with the foreign key as a leading part may already provide it.",
            },
            {
              question: "Should I use a UUID primary key?",
              answer:
                "Choose based on identity, locality, width, replication, and workload requirements. A wide random UUID can enlarge secondary indexes and reduce insertion locality.",
            },
          ],
        },
      ],
    },
    {
      title: "Indexes for Joins",
      blocks: [
        p(
          "A join is not just a comparison of two tables; the optimizer chooses a join order and an access path for each table.",
          "For a nested-loop join, an index on the inner table's join columns can turn each outer row into a targeted lookup.",
          "If the inner key is not indexed, the engine may scan the inner table repeatedly or choose a different join strategy.",
          "The best index depends on which table is expected to be outer, how many rows it produces, and whether additional filters can be combined with the join key."
        ),
        code(
          `EXPLAIN FORMAT=TREE
SELECT d.id, d.name, s.starts_at
FROM drivers AS d
JOIN driver_shifts AS s
  ON s.driver_id = d.id
WHERE d.id = 42
  AND s.starts_at >= '2026-11-01';

-- A candidate child-table key for this join and range:
CREATE INDEX idx_shift_driver_start
  ON driver_shifts (driver_id, starts_at);`,
          "Index the inner lookup and its range"
        ),
        table(
          ["Join shape", "Candidate index", "Reason"],
          [
            ["Parent primary key to child foreign key", "(child_parent_id)", "Find child rows for one parent"],
            ["Parent key plus child timestamp range", "(child_parent_id, child_time)", "Equality join key followed by a range"],
            ["Two-table tenant-scoped join", "(tenant_id, foreign_key)", "Tenant scope and join key may both be needed"],
            ["Join and ordered child listing", "(foreign_key, created_at)", "Can support per-parent time ordering"],
            ["Large scan-to-scan join", "No single index is automatically best", "Compare join algorithm and cardinality first"],
          ]
        ),
        p(
          "An index on the referenced parent key and an index on the child foreign key serve different lookup directions.",
          "A foreign-key constraint may ensure the parent side is indexed and the child side has a supporting index, but it does not guarantee the application query is covered.",
          "Inspect EXPLAIN TREE for loops and actual rows, since an inner lookup repeated hundreds of thousands of times can dominate execution.",
          "Avoid adding the same join key in multiple orders until the query workload shows which leading prefixes are required."
        ),
      ],
    },
    {
      title: "GROUP BY, Aggregation, and Index Order",
      blocks: [
        p(
          "An index whose leading key parts match grouping or ordering columns can sometimes reduce sorting or make groups adjacent.",
          "The optimizer may use an index for grouping under specific conditions, but aggregate execution strategy depends on query shape, key order, selected expressions, and server version.",
          "A key that helps one GROUP BY can be poor for selective filtering or write throughput.",
          "Read the full plan and measure the aggregate rather than assuming that matching column names eliminate temporary work."
        ),
        code(
          `CREATE INDEX idx_trip_tenant_status
  ON trips (tenant_id, status);

EXPLAIN FORMAT=TREE
SELECT status, COUNT(*)
FROM trips
WHERE tenant_id = 17
GROUP BY status;

EXPLAIN ANALYZE
SELECT status, COUNT(*)
FROM trips
WHERE tenant_id = 17
GROUP BY status;`,
          "Evaluate a tenant-scoped aggregate"
        ),
        table(
          ["Query goal", "Potential key property", "Plan question"],
          [
            ["Group by status within one tenant", "tenant_id then status", "Can rows for each status be read together?"],
            ["Filter by date then group by status", "Date-first versus status-first order", "Which predicate reduces input more?"],
            ["Count all rows in a narrow index", "Small covering key", "Would a full index scan be cheaper than table rows?"],
            ["Group and sort aggregate output", "Grouping and ordering compatibility", "Is a separate sort still present?"],
          ]
        ),
        note(
          "note",
          "A covering aggregate can still scan a lot",
          "An index-only plan may avoid wide clustered rows while reading every leaf entry. Compare the number of entries scanned and the total duration."
        ),
      ],
    },
    {
      title: "Pagination and Stable Keyset Ordering",
      blocks: [
        p(
          "Large OFFSET pagination can be expensive because the engine may have to walk past many rows before returning the requested page.",
          "A keyset or seek method uses the last key from the previous page as a starting boundary.",
          "The ordering must be deterministic, so include a unique tie-breaker such as the primary key when the visible sort column is not unique.",
          "A matching composite index can let the engine seek to the next page rather than count and discard earlier rows."
        ),
        code(
          `CREATE INDEX idx_driver_recent_id
  ON trips (driver_id, requested_at DESC, id DESC);

-- First page.
SELECT id, requested_at, status
FROM trips
WHERE driver_id = 42
ORDER BY requested_at DESC, id DESC
LIMIT 50;

-- Next page, using the last row from the prior page.
SELECT id, requested_at, status
FROM trips
WHERE driver_id = 42
  AND (requested_at, id) < ('2026-11-30 10:15:00', 8123)
ORDER BY requested_at DESC, id DESC
LIMIT 50;`,
          "Seek to the next stable page"
        ),
        p(
          "Tuple comparisons are lexicographic and should match the intended ordering and comparison directions.",
          "If nullable sort keys are involved, define NULL placement and cursor semantics explicitly.",
          "If rows change while a user pages through results, keyset pagination avoids some offset drift but does not itself provide a consistent snapshot across requests.",
          "Verify the tuple predicate and selected key parts in EXPLAIN for the exact MySQL release."
        ),
        table(
          ["Pagination approach", "Work pattern", "Trade-off"],
          [
            ["LIMIT 50 OFFSET 100000", "May scan and discard many earlier rows", "Simple numbered pages, increasingly expensive deep offsets"],
            ["Keyset on `(time,id)`", "Seek after previous cursor", "Efficient continuation, no arbitrary page number"],
            ["Primary-key pagination", "Seek through clustered key", "Does not provide unrelated sort order by itself"],
            ["Non-unique time only", "Ambiguous cursor boundary", "Rows can be skipped or repeated without a unique tie-breaker"],
          ]
        ),
      ],
    },
    {
      title: "Operational Index Monitoring",
      blocks: [
        p(
          "A schema review tells you which indexes exist; runtime instrumentation helps show how they are used.",
          "Performance Schema summarizes table I/O waits by index and can help identify indexes with reads, writes, or no recorded activity since the relevant counters were reset.",
          "Counters are observations over a time window, not a complete inventory of future workload requirements.",
          "Correlate them with query digests, application request rates, scheduled jobs, and deployment history."
        ),
        code(
          `SELECT
  object_schema,
  object_name,
  index_name,
  count_read,
  count_write,
  sum_timer_read,
  sum_timer_write
FROM performance_schema.table_io_waits_summary_by_index_usage
WHERE object_schema = DATABASE()
  AND object_name = 'trips'
ORDER BY sum_timer_read DESC;

SELECT
  digest_text,
  count_star,
  sum_timer_wait,
  avg_timer_wait,
  rows_examined_sum
FROM performance_schema.events_statements_summary_by_digest
WHERE digest_text LIKE 'SELECT%trips%'
ORDER BY sum_timer_wait DESC
LIMIT 20;`,
          "Correlate index use with query workload"
        ),
        list(
          "Record when counters were last reset and which server instance they represent.",
          "Separate read counts from read wait time; frequency and cost are different dimensions.",
          "Include writes, not just reads, when reviewing the lifecycle cost of an index.",
          "Check all replicas and relevant traffic windows before concluding an index is unused.",
          "Use query digests to identify workload shape, then inspect representative SQL and parameters.",
          "Treat monitoring data as evidence to review, not as an automatic index-drop command."
        ),
        note(
          "warning",
          "Instrumentation is not free",
          "Performance Schema consumers and history retention should be configured deliberately. Avoid expensive broad history queries on busy production systems."
        ),
      ],
    },
    {
      title: "Index Deployment and Rollback Checklist",
      blocks: [
        p(
          "An index is a production schema change with a build phase, an optimizer exposure phase, and a long-term maintenance phase.",
          "Separating those phases helps isolate whether an issue came from DDL load or a changed execution plan.",
          "Use a change record that identifies the query shape, intended benefit, expected size, and rollback path."
        ),
        table(
          ["Stage", "Action", "Evidence to retain"],
          [
            ["Before", "Capture plans, latency, table size, write rate, and replication lag", "Baseline metrics and query parameters"],
            ["Build", "Run tested DDL with an understood algorithm and lock expectation", "DDL duration, resource impact, replica state"],
            ["Validate", "Refresh or inspect statistics; review representative plans", "EXPLAIN and EXPLAIN ANALYZE output"],
            ["Observe", "Monitor read latency, write latency, and index activity", "Time-windowed Performance Schema metrics"],
            ["Rollback", "Restore visibility or drop only after risk review", "Known-good DDL and operational runbook"],
          ]
        ),
        list(
          "Estimate disk and temporary-space needs before starting.",
          "Check for long transactions and metadata-lock blockers.",
          "Confirm that replicas can keep up with index build and replication work.",
          "Avoid changing unrelated indexes in the same deployment if attribution matters.",
          "Define an observation window that includes important scheduled workloads.",
          "Keep the original plan and rollback statement available to the on-call engineer."
        ),
      ],
    },
    {
      title: "Additional Practice: Explain These Queries",
      blocks: [
        p(
          "Use the lab table and test each query before and after creating only the indexes that the query justifies.",
          "For every case, record key, used key parts, estimated rows, actual rows, loops, sorting, and whether the result is covered.",
          "Do not expect one key to optimize every case."
        ),
        code(
          `-- 1. One driver's newest trips.
SELECT id, requested_at
FROM trips
WHERE driver_id = 42
ORDER BY requested_at DESC, id DESC
LIMIT 30;

-- 2. A tenant's completed-trip count in one month.
SELECT COUNT(*)
FROM trips
WHERE tenant_id = 17
  AND status = 'COMPLETED'
  AND requested_at >= '2026-11-01'
  AND requested_at <  '2026-12-01';

-- 3. High-fare trips in one tenant and time window.
SELECT id, fare_paise
FROM trips
WHERE tenant_id = 17
  AND requested_at >= '2026-11-01'
  AND fare_paise >= 40000;

-- 4. A broad status report.
SELECT status, COUNT(*)
FROM trips
GROUP BY status;`,
          "Four query shapes with different access needs"
        ),
        table(
          ["Case", "Key question"],
          [
            ["1", "Can the key provide the requested order and stop at LIMIT?"],
            ["2", "Are tenant and status equality parts ahead of the time range?"],
            ["3", "Should fare or time be the first range after tenant for the real distribution?"],
            ["4", "Would a narrow index scan help, or is a table scan cheaper?"],
          ]
        ),
      ],
    },
    {
      title: "Additional Practice: Predict Before You Run",
      blocks: [
        p(
          "Prediction makes EXPLAIN more useful: write down what you expect before observing the optimizer's choice.",
          "For each statement below, predict whether the current lab index is a direct seek, range scan, index scan, or unsupported leading-prefix shape.",
          "Then compare your prediction with EXPLAIN and explain any difference using cost estimates and data distribution."
        ),
        code(
          `-- Existing keys may include:
-- (tenant_id, status, requested_at)
-- (driver_id, requested_at DESC, id DESC)

EXPLAIN SELECT id FROM trips WHERE tenant_id = 17;

EXPLAIN
SELECT id FROM trips
WHERE status = 'PENDING';

EXPLAIN
SELECT id FROM trips
WHERE tenant_id = 17 AND requested_at >= '2026-11-01';

EXPLAIN
SELECT id FROM trips
WHERE driver_id = 42
ORDER BY requested_at DESC, id DESC
LIMIT 20;

EXPLAIN
SELECT id, note_text
FROM trips
WHERE driver_id = 42
ORDER BY requested_at DESC
LIMIT 20;`,
          "Compare prediction with actual plan"
        ),
        output(
          `For each plan, answer:
Which key is chosen and why?
Which key parts define the search interval?
How many rows are estimated and actually produced?
Does the query fetch clustered rows?
Does it sort, and can it stop early at LIMIT?
Would the result justify the index's write and storage cost?`
        ),
      ],
    },
    {
      title: "Summary",
      blocks: [
        p(
          "An InnoDB index is a maintained B+ tree of ordered pages, and its physical shape determines which searches and scans are efficient.",
          "The primary key defines the clustered row order; secondary entries carry primary-key values and may require a clustered lookup.",
          "Composite keys are lexicographic: leading prefixes, equality parts, range boundaries, and ORDER BY must be reasoned about together.",
          "Covering indexes and ICP can reduce row-fetch work, but both must be distinguished from simply having an index.",
          "EXPLAIN provides estimates, EXPLAIN ANALYZE provides observed iterator work, and neither replaces controlled workload measurement.",
          "Statistics, index dives, histograms, data skew, and parameter values influence plan selection.",
          "Invisible indexes support reversible optimizer tests; they do not remove write or storage costs.",
          "Generated and descending indexes solve specific expression and ordering needs, subject to version and query-shape validation.",
          "Every key has ongoing write, storage, buffer-pool, lock, and migration costs.",
          "The best index is the smallest, measured access path that improves a defined workload enough to justify those costs."
        ),
        list(
          "Write down the query shape.",
          "Choose key order from equality, range, sort, and coverage needs.",
          "Predict the access path and row-fetch cost.",
          "Verify estimates and actual execution.",
          "Measure read benefit and write cost.",
          "Deploy with a rollback plan."
        ),
      ],
    },
  ],
};
