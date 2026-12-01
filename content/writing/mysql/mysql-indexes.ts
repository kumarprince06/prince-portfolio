import type { Lesson } from "../types";

export const mysqlIndexes: Lesson = {
  slug: "mysql-indexes",
  date: "2026-12-01",
  title: "MySQL Indexes: B-trees, Composite Keys and the Leftmost Prefix",
  description:
    "How InnoDB indexes work, when composite and covering indexes help, and how to diagnose missing or unused indexes.",
  tags: ["MySQL", "Indexes", "InnoDB", "EXPLAIN"],
  sections: [
    {
      title: "How InnoDB stores indexes",
      blocks: [
        { type: "paragraph", text: "InnoDB stores the clustered primary-key index in the table itself. A secondary index stores its key columns plus the primary-key value, then follows a record lookup back to the clustered index when needed." },
        { type: "code", language: "sql", code: `CREATE INDEX idx_trips_driver_status_time
ON trips (driver_id, status, requested_at);

EXPLAIN ANALYZE
SELECT id, requested_at
FROM trips
WHERE driver_id = 42
  AND status = 'COMPLETED'
  AND requested_at >= '2026-01-01'
ORDER BY requested_at DESC;` },
        { type: "table", headers: ["Access type", "Meaning"], rows: [
          ["const", "At most one matching row"],
          ["ref", "Rows matching a key prefix"],
          ["range", "An ordered key range"],
          ["index", "A full index scan"],
          ["ALL", "A full table scan"],
        ] },
      ],
    },
    {
      title: "The leftmost-prefix rule",
      blocks: [
        { type: "paragraph", text: "A composite index (a, b, c) can search a, (a, b), or (a, b, c). It cannot efficiently search b or c alone, and a range condition on a column stops the later columns from participating in ordered range search." },
        { type: "code", language: "sql", code: `-- Uses the whole (city, status, requested_at) prefix
SELECT * FROM trips
WHERE city = 'Kolkata'
  AND status = 'COMPLETED'
  AND requested_at >= '2026-11-01';

-- Cannot efficiently use requested_at as a key after a range on fare
SELECT * FROM trips
WHERE city = 'Kolkata'
  AND fare_paise >= 30000
  AND requested_at >= '2026-11-01';` },
      ],
    },
    {
      title: "Covering indexes and cardinality",
      blocks: [
        { type: "paragraph", text: "A covering index contains every column needed by the query, so InnoDB does not need clustered-index lookups. It can improve read-heavy reporting, but extra columns increase write cost and storage." },
        { type: "code", language: "sql", code: `CREATE INDEX idx_trip_fare_driver_cover
ON trips (status, requested_at, driver_id, fare_paise);

SELECT COUNT(*), SUM(fare_paise)
FROM trips
WHERE status = 'COMPLETED'
  AND requested_at >= '2026-11-01';` },
        { type: "callout", tone: "tip", title: "Measure before adding indexes", text: "Use EXPLAIN ANALYZE, slow-query log, and performance_schema. An index that removes 10 million rows but adds cost to every write may be the wrong trade-off." },
      ],
    },
  ],
};
