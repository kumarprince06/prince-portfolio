import type { Lesson, Phase } from "../types";

const lesson = (
  slug: string,
  title: string,
  description: string,
  tags: string[],
  sections: Lesson["sections"],
): Lesson => ({
  slug,
  date: "2026-12-01",
  title,
  description,
  tags,
  sections,
});

export const postgresqlPhases: Phase[] = [
  {
    title: "Getting Started with PostgreSQL",
    description: "Installing with Docker, psql basics, databases, schemas and roles.",
    lessons: [
      lesson(
        "postgresql-getting-started",
        "Getting Started with PostgreSQL",
        "Running PostgreSQL in Docker and learning databases, schemas, roles and psql.",
        ["PostgreSQL", "Docker", "psql"],
        [
          { title: "The server layout", blocks: [
            { type: "paragraph", text: "PostgreSQL uses a server process for connections and a cluster directory for database files. Within a cluster are databases, and within a database are schemas. Tables, types and functions live in schemas." },
            { type: "code", language: "bash", code: `docker run --name postgres-learning -e POSTGRES_PASSWORD=lesson -e POSTGRES_DB=ride_hailing -p 5432:5432 -d postgres:17

docker exec -it postgres-learning psql -U postgres -d ride_hailing

psql "postgresql://postgres:lesson@localhost:5432/ride_hailing"` },
          ] },
          { title: "Databases, schemas and roles", blocks: [
            { type: "code", language: "sql", code: `SELECT version();
SELECT current_database(), current_user;

CREATE SCHEMA app;
SET search_path = app, public;

CREATE ROLE rider_app LOGIN PASSWORD 'change-me';
GRANT USAGE ON SCHEMA app TO rider_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA app TO rider_app;

CREATE TABLE app.trips (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  status text NOT NULL,
  fare_paise integer NOT NULL
);` },
            { type: "callout", tone: "warning", title: "Password in examples", text: "Never put a production password in SQL, source control or shell history. Use environment variables or a secret manager." },
          ] },
        ],
      ),
    ],
  },
  {
    title: "Data Types That Matter",
    description: "TIMESTAMPTZ, NUMERIC for money, UUID, arrays, ENUM and JSONB.",
    lessons: [lesson("postgresql-data-types", "PostgreSQL Data Types That Matter", "Using PostgreSQL types correctly for money, time, identifiers and documents.", ["PostgreSQL", "Data Types", "JSONB"], [
      { title: "Types to choose deliberately", blocks: [
        { type: "table", headers: ["Use", "PostgreSQL type", "Reason"], rows: [
          ["Money", "NUMERIC(p,s)", "Exact decimal arithmetic"],
          ["Money stored in paise", "BIGINT", "Smallest units avoid decimal ambiguity"],
          ["Instant", "TIMESTAMPTZ", "Stores an instant and renders it in session timezone"],
          ["Calendar wall time", "TIMESTAMP", "No timezone conversion"],
          ["Public id", "UUID", "Globally unique, no predictable sequence"],
          ["Flexible document", "JSONB", "Binary JSON with operators and indexes"],
        ] },
        { type: "code", language: "sql", code: `CREATE TABLE ride_fare (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  external_id uuid DEFAULT gen_random_uuid(),
  fare numeric(12,2),
  fare_paise bigint GENERATED ALWAYS AS ((fare * 100)::bigint) STORED,
  requested_at timestamptz NOT NULL,
  metadata jsonb
);

INSERT INTO ride_fare (fare, requested_at, metadata)
VALUES (123.45, '2026-12-01T18:30:00+05:30', '{"city":"Kolkata","payment":"UPI"}');

SELECT fare_paise, metadata->>'city'
FROM ride_fare;` },
      ] },
    ])],
  },
  {
    title: "SQL the Postgres Way",
    description: "CTEs, window functions, RETURNING, upserts with ON CONFLICT and DISTINCT ON.",
    lessons: [lesson("postgresql-sql-ways", "PostgreSQL SQL: CTEs, Window Functions and Upserts", "Writing data-changing SQL with RETURNING, ON CONFLICT and DISTINCT ON.", ["PostgreSQL", "CTE", "Upsert"], [
      { title: "Set-based query patterns", blocks: [
        { type: "code", language: "sql", code: `WITH ranked AS (
  SELECT t.*,
         row_number() OVER (
           PARTITION BY driver_id
           ORDER BY requested_at DESC, id DESC
         ) AS rn
  FROM trips t
)
SELECT id, driver_id, requested_at
FROM ranked
WHERE rn = 1;

INSERT INTO riders (email, name)
VALUES ('asha@example.com', 'Asha')
ON CONFLICT (email)
DO UPDATE SET name = EXCLUDED.name
RETURNING id, email, name;

SELECT DISTINCT ON (driver_id) id, driver_id, requested_at
FROM trips
ORDER BY driver_id, requested_at DESC, id DESC;` },
      ] },
    ])],
  },
  {
    title: "Indexes",
    description: "B-tree, GIN, GiST and BRIN, partial and expression indexes.",
    lessons: [lesson("postgresql-indexes", "PostgreSQL Indexes", "Choosing B-tree, GIN, GiST and BRIN indexes and adding partial or expression indexes.", ["PostgreSQL", "Indexes", "GIN"], [
      { title: "Index families", blocks: [
        { type: "table", headers: ["Index", "Good for"], rows: [
          ["B-tree", "Equality, range and sorting"],
          ["GIN", "JSONB, arrays and full-text inverted values"],
          ["GiST", "Ranges, geometry and nearest-neighbour queries"],
          ["BRIN", "Very large naturally ordered tables"],
          ["Hash", "Equality only; usually less useful than B-tree"],
        ] },
        { type: "code", language: "sql", code: `CREATE INDEX trips_driver_time_idx
ON trips (driver_id, requested_at DESC);

CREATE INDEX active_trips_idx
ON trips (requested_at)
WHERE status = 'PROCESSING';

CREATE INDEX trips_metadata_city_idx
ON trips USING GIN (metadata jsonb_path_ops);

CREATE INDEX riders_email_lower_idx
ON riders (lower(email));

SELECT *
FROM trips
WHERE metadata @> '{"city":"Kolkata"}';` },
      ] },
    ])],
  },
  {
    title: "MVCC and VACUUM",
    description: "Row versions, dead tuples, autovacuum, bloat and why Postgres needs vacuuming.",
    lessons: [lesson("postgresql-mvcc-vacuum", "MVCC and VACUUM in PostgreSQL", "Understanding tuple versions, visibility, dead rows and autovacuum.", ["PostgreSQL", "MVCC", "VACUUM"], [
      { title: "Why updates create versions", blocks: [
        { type: "paragraph", text: "PostgreSQL MVCC gives readers a transaction snapshot instead of blocking every writer. An UPDATE creates a new tuple version, and the old version becomes dead after no transaction can see it. VACUUM marks heap space reusable and updates visibility information; ANALYZE refreshes planner statistics." },
        { type: "code", language: "sql", code: `SELECT relname, n_live_tup, n_dead_tup, last_vacuum, last_autovacuum
FROM pg_stat_user_tables
WHERE schemaname = 'public';

SELECT relname, n_tup_ins, n_tup_upd, n_tup_del
FROM pg_stat_user_tables;

VACUUM (ANALYZE) trips;

-- Reserved for maintenance windows or exceptional cases
VACUUM (FULL, ANALYZE) trips;` },
        { type: "callout", tone: "warning", title: "VACUUM FULL is not routine", text: "VACUUM FULL rewrites the table and takes stronger locks. Normal VACUUM and autovacuum handle routine dead tuple cleanup." },
      ] },
    ])],
  },
  {
    title: "Transactions and Locking",
    description: "READ COMMITTED default, SELECT FOR UPDATE, SKIP LOCKED, advisory locks and deadlocks.",
    lessons: [lesson("postgresql-transactions-locking", "PostgreSQL Transactions and Locking", "Transaction isolation, row locks, SKIP LOCKED, advisory locks and deadlock handling.", ["PostgreSQL", "Transactions", "Locking"], [
      { title: "Locking patterns", blocks: [
        { type: "code", language: "sql", code: `BEGIN;
SELECT * FROM trips
WHERE id = 4242
FOR UPDATE;

UPDATE trips SET status = 'COMPLETED' WHERE id = 4242;
COMMIT;

BEGIN;
SELECT id
FROM jobs
WHERE status = 'QUEUED'
ORDER BY id
FOR UPDATE SKIP LOCKED
LIMIT 1;
COMMIT;` },
        { type: "table", headers: ["Lock", "Use"], rows: [
          ["FOR UPDATE", "Prevent updates/deletes of selected rows"],
          ["FOR NO KEY UPDATE", "A weaker row lock for non-key updates"],
          ["FOR SHARE", "Prevent changes but allow related reads"],
          ["FOR KEY SHARE", "Weakest table-key protection"],
        ] },
      ] },
    ])],
  },
  {
    title: "Query Planning with EXPLAIN ANALYZE",
    description: "How the planner chooses plans, statistics and reading plans line by line.",
    lessons: [lesson("postgresql-explain-analyze", "Reading PostgreSQL EXPLAIN ANALYZE", "Using EXPLAIN, buffers and actual execution metrics to improve queries.", ["PostgreSQL", "EXPLAIN", "Query Planning"], [
      { title: "Read estimated and actual work", blocks: [
        { type: "code", language: "sql", code: `EXPLAIN (ANALYZE, BUFFERS, VERBOSE)
SELECT driver_id, count(*)
FROM trips
WHERE status = 'COMPLETED'
  AND requested_at >= now() - interval '30 days'
GROUP BY driver_id
ORDER BY count(*) DESC
LIMIT 20;` },
        { type: "table", headers: ["Plan detail", "What to check"], rows: [
          ["Seq Scan", "Whether a filter can use an index"],
          ["Index Scan", "Whether PostgreSQL returns too many heap rows"],
          ["Bitmap Heap Scan", "Many matching rows across scattered heap pages"],
          ["Actual Rows", "Whether estimates match reality"],
          ["Shared Hit/Read", "Whether data is in memory or disk"],
        ] },
      ] },
    ])],
  },
  {
    title: "Partitioning",
    description: "Range and list partitioning for large tables and dropping old data cheaply.",
    lessons: [lesson("postgresql-partitioning", "PostgreSQL Partitioning", "Partitioning large tables by range or list and pruning old data cheaply.", ["PostgreSQL", "Partitioning"], [
      { title: "Declarative partitions", blocks: [
        { type: "code", language: "sql", code: `CREATE TABLE trips (
  id bigint,
  requested_at timestamptz NOT NULL,
  status text,
  PRIMARY KEY (id, requested_at)
) PARTITION BY RANGE (requested_at);

CREATE TABLE trips_2026
PARTITION OF trips
FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');

CREATE TABLE trips_2027
PARTITION OF trips
FOR VALUES FROM ('2027-01-01') TO ('2028-01-01');

EXPLAIN
SELECT * FROM trips
WHERE requested_at >= '2026-11-01'
  AND requested_at < '2026-12-01';

DROP TABLE trips_2026;` },
        { type: "paragraph", text: "The partition key must appear in queries for effective pruning. Partitioning is useful for retention and very large append-oriented tables; it is not a universal substitute for indexing." },
      ] },
    ])],
  },
  {
    title: "Replication, Backups and High Availability",
    description: "WAL, streaming replication, point-in-time recovery and failover.",
    lessons: [lesson("postgresql-replication-backups", "PostgreSQL Replication and Backups", "WAL, streaming replicas, base backups and point-in-time recovery.", ["PostgreSQL", "WAL", "Replication", "Backup"], [
      { title: "WAL and restore points", blocks: [
        { type: "paragraph", text: "PostgreSQL writes data changes to WAL before changing the data files durably. Streaming replication sends WAL to standby servers. WAL archiving and a base backup together provide point-in-time recovery." },
        { type: "code", language: "sql", code: `SELECT pg_current_wal_lsn();
SELECT pg_create_restore_point('before-fare-migration');

SELECT pg_stat_replication.client_addr,
       pg_stat_replication.sent_lsn,
       pg_stat_replication.replay_lsn
FROM pg_stat_replication;` },
        { type: "code", language: "bash", code: `pg_dump -Fc -h localhost -U postgres ride_hailing > ride_hailing.dump
pg_restore --clean --if-exists -d ride_hailing_test ride_hailing.dump

pg_basebackup -h primary -D /var/lib/postgresql/standby -Fp -Xs -P -R` },
      ] },
    ])],
  },
  {
    title: "Useful Extensions",
    description: "pg_stat_statements, PostGIS for geo queries, pgvector for embeddings and pg_trgm for fuzzy search.",
    lessons: [lesson("postgresql-extensions", "Useful PostgreSQL Extensions", "Using pg_stat_statements, pg_trgm, PostGIS and pgvector.", ["PostgreSQL", "Extensions", "PostGIS"], [
      { title: "Install only what you need", blocks: [
        { type: "code", language: "sql", code: `CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE INDEX riders_name_trgm_idx
ON riders USING GIN (name gin_trgm_ops);

SELECT * FROM riders
WHERE name % 'Asha'
ORDER BY similarity(name, 'Asha') DESC
LIMIT 10;

SELECT query, calls, mean_exec_time, rows
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 20;` },
        { type: "callout", tone: "tip", title: "Operational extensions", text: "pg_stat_statements is a strong baseline for query analysis. Verify extension availability and privileges before adding them to migrations." },
      ] },
    ])],
  },
  {
    title: "PostgreSQL with Spring Boot",
    description: "JDBC, HikariCP pool sizing, Flyway migrations and Testcontainers.",
    lessons: [lesson("postgresql-spring-boot", "PostgreSQL with Spring Boot", "Connecting Spring Boot safely to PostgreSQL and testing migrations with Testcontainers.", ["PostgreSQL", "Spring Boot", "HikariCP", "Flyway"], [
      { title: "Configuration and migrations", blocks: [
        { type: "code", language: "yaml", code: `spring:
  datasource:
    url: jdbc:postgresql://localhost:5432/ride_hailing
    username: \${DB_USER}
    password: \${DB_PASSWORD}
    hikari:
      maximum-pool-size: 20
      minimum-idle: 5
      connection-timeout: 30000
  flyway:
    enabled: true` },
        { type: "code", language: "sql", title: "V1__create_trips.sql", code: `CREATE TABLE trips (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  rider_id bigint NOT NULL,
  status text NOT NULL,
  fare_paise bigint NOT NULL,
  requested_at timestamptz NOT NULL
);

CREATE INDEX trips_requested_status_idx
ON trips (requested_at, status);` },
        { type: "callout", tone: "tip", title: "Pool sizing", text: "Start with a modest pool and measure database and application saturation. A Hikari pool per service instance is not a reason to allocate hundreds of database connections." },
      ] },
    ])],
  },
  {
    title: "MySQL vs PostgreSQL",
    description: "Differences in defaults, features and when I'd choose each.",
    lessons: [lesson("mysql-vs-postgresql", "MySQL vs PostgreSQL", "A practical comparison of MySQL and PostgreSQL for backend systems.", ["MySQL", "PostgreSQL", "Database Choice"], [
      { title: "Choose based on workload", blocks: [
        { type: "table", headers: ["Concern", "MySQL", "PostgreSQL"], rows: [
          ["Default isolation", "REPEATABLE READ", "READ COMMITTED"],
          ["Data types", "Broad, with some compatibility traps", "Rich native types"],
          ["JSON", "Native JSON and JSON_TABLE", "JSONB with indexing/operators"],
          ["Indexes", "InnoDB B-trees; less index variety", "B-tree, GIN, GiST, BRIN and others"],
          ["Geospatial", "Spatial support", "PostGIS ecosystem"],
          ["Operational fit", "Simple primary/replica setups", "Advanced partitioning and extensions"],
        ] },
        { type: "paragraph", text: "Choose PostgreSQL for rich relational types, JSONB, advanced indexing, geospatial work or complex analytics. Choose MySQL for a team and ecosystem already standardized on InnoDB, or a workload that fits its operational conventions. For either database, schema quality and query measurement matter more than benchmarks." },
      ] },
    ])],
  },
];
