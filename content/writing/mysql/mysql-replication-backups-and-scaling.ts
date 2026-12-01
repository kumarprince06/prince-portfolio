import type { Lesson } from "../types";

export const mysqlReplicationBackupsAndScaling: Lesson = {
  slug: "mysql-replication-backups-and-scaling",
  date: "2026-12-01",
  title: "Replication, Backups and Scaling MySQL",
  description:
    "Binary-log replication, GTIDs, read replicas, lag, failover and fencing, logical and physical backups, point-in-time recovery, partitioning and application scaling strategies.",
  tags: ["MySQL", "Replication", "Backups", "Scaling", "InnoDB"],
  sections: [
    {
      title: "What Scaling Means",
      blocks: [
        { type: "paragraph", text: "Scaling means meeting throughput and availability targets without losing correctness. A read replica may scale reads, while sharding may scale writes. Neither automatically provides transaction consistency across nodes." },
        { type: "table", headers: ["Problem", "Possible response"], rows: [
          ["Connection and read pressure", "Read replicas, connection pool, caching"],
          ["Slow writes", "Schema/query tuning, batching, vertical scaling"],
          ["Database loss", "Backups and point-in-time recovery"],
          ["Primary failure", "Automated promotion and fencing"],
          ["Write throughput past one server", "Sharding or service-level data partitioning"],
          ["Old data retention", "Partitioning or scheduled archival"],
        ] },
      ],
    },
    {
      title: "The binary log",
      blocks: [
        { type: "paragraph", text: "The binary log records SQL changes or row images used for replication and point-in-time recovery. It is not a backup by itself; a binlog combined with a consistent base backup can recover changes after the backup." },
        { type: "code", language: "sql", code: `SHOW MASTER STATUS;
SHOW BINARY LOGS;
SHOW VARIABLES LIKE 'log_bin';
SHOW VARIABLES LIKE 'binlog_format';
SHOW VARIABLES LIKE 'binlog_row_image';` },
        { type: "table", headers: ["Format", "Records"], rows: [
          ["STATEMENT", "SQL statements"],
          ["ROW", "Before/after row images"],
          ["MIXED", "MySQL chooses per statement"],
        ] },
      ],
    },
    {
      title: "Replication architecture",
      blocks: [
        { type: "diagram", text: `Application writes
       |
       v
+----------------+
| Primary        |---> binlog / relay
+----------------+
       |
       +--> Replica A (reads)
       +--> Replica B (reads)
       +--> Analytics replica`, caption: "A replica has asynchronous lag unless a synchronous or semi-synchronous mechanism is configured." },
        { type: "code", language: "sql", code: `SHOW REPLICA STATUS\\G
SHOW GLOBAL STATUS LIKE 'Slave%';` },
      ],
    },
    {
      title: "GTIDs",
      blocks: [
        { type: "paragraph", text: "Global Transaction Identifiers give each transaction a cluster-wide id. GTIDs make it easier to configure replicas and verify that a promoted server has the required history." },
        { type: "code", language: "sql", code: `SHOW VARIABLES LIKE 'gtid_mode';
SHOW VARIABLES LIKE 'enforce_gtid_consistency';
SHOW MASTER STATUS;

START REPLICA;
SHOW REPLICA STATUS\\G` },
      ],
    },
    {
      title: "Replication lag",
      blocks: [
        { type: "paragraph", text: "The primary and replica execute at different times. A replica can remain behind even when it has no direct write load. Replication lag affects read-after-write behavior." },
        { type: "code", language: "sql", code: `SELECT * FROM performance_schema.replication_applier_status_by_worker;
SHOW REPLICA STATUS\\G` },
        { type: "list", items: [
          "**Route the user's write and immediate read to the primary.**",
          "**Expose lag in monitoring.**",
          "**Avoid a dashboard showing stale counts as current.**",
          "**Pause failover promotion until caught up or within RPO.**",
        ] },
      ],
    },
    {
      title: "Semi-synchronous replication",
      blocks: [
        { type: "paragraph", text: "Semi-synchronous replication waits for at least one replica to acknowledge receipt of a transaction before acknowledging the primary commit. It improves protection against primary loss but can add latency and may fall back to asynchronous behavior." },
        { type: "code", language: "sql", code: `SHOW VARIABLES LIKE 'rpl_semi_sync%';
SHOW GLOBAL STATUS LIKE 'Rpl_semi_sync%';` },
      ],
    },
    {
      title: "Read/write routing",
      blocks: [
        { type: "code", language: "java", code: `@Transactional(readOnly = true)
public long countTrips() {
  return tripRepository.count();
}

// Route readOnly transactions to replicas
// Route writes and post-write reads to the primary` },
        { type: "paragraph", text: "Spring routing can separate read-only and write transactions, but the application must choose consistency for sensitive reads." },
      ],
    },
    {
      title: "Logical backups",
      blocks: [
        { type: "paragraph", text: "A logical dump exports SQL or table data and is easy to inspect. It can take much longer to restore than a physical backup for a large database." },
        { type: "code", language: "bash", code: `mysqldump --single-transaction --routines --triggers --events ride_hailing > ride_hailing.sql

mysql ride_hailing_test < ride_hailing.sql

mysqldump --databases ride_hailing | gzip > ride_hailing.sql.gz` },
        { type: "callout", tone: "warning", title: "Transactions and consistency", text: "`--single-transaction` makes a consistent dump for InnoDB tables but is not an appropriate consistency mechanism for mixed transactional/nontransactional table engines." },
      ],
    },
    {
      title: "Physical backups",
      blocks: [
        { type: "paragraph", text: "Physical backup tools copy InnoDB tablespaces and metadata, including a consistent view of redo and undo. They are usually better for fast recovery of large databases." },
        { type: "code", language: "bash", code: `# Use an established physical-backup tool for production.
# The exact command differs by tool and backup type.

# Verify backup age, encryption, checksums and restoreability.
ls -lh /backup/mysql/
sha256sum /backup/mysql/*` },
        { type: "paragraph", text: "Never treat a running server copy of `/var/lib/mysql` as a portable backup unless the tool and database state are designed for it." },
      ],
    },
    {
      title: "Point-in-time recovery",
      blocks: [
        { type: "paragraph", text: "Point-in-time recovery restores a base backup and applies binlog events only up to a known good position." },
        { type: "code", language: "bash", code: `mysqlbinlog --start-datetime='2026-11-30 10:00:00' \
  --stop-datetime='2026-11-30 10:05:00' \
  binlog.000123 binlog.000124 > restore-window.sql

mysql -uroot -p ride_hailing < restore-window.sql` },
        { type: "callout", tone: "warning", title: "Restore must be isolated", text: "Restore in an isolated environment before replay. Do not replay an application side effect without testing and compensating actions." },
      ],
    },
    {
      title: "Backup testing",
      blocks: [
        { type: "table", headers: ["Question", "Evidence"], rows: [
          ["Can we restore?", "Automated restore job succeeds"],
          ["Can we meet RPO?", "Latest recoverable transaction age"],
          ["Can we meet RTO?", "Measured end-to-end restore duration"],
          ["Are secrets protected?", "Encrypted storage and restricted credentials"],
          ["Is data intact?", "Counts, constraints and sample business queries"],
        ] },
      ],
    },
    {
      title: "Failover and fencing",
      blocks: [
        { type: "paragraph", text: "Promoting a replica makes it the new primary only if the old primary cannot accept writes. Fencing the old primary prevents split-brain." },
        { type: "list", items: [
          "**Detect primary loss** from more than one signal.",
          "**Fence the old primary** before redirecting writes.",
          "**Promote the most current replica** and verify GTID state.",
          "**Update DNS or routing**.",
          "**Replay or reconcile split writes** if the old primary was not fenced.",
          "**Resume applications** after invariant checks.",
        ] },
      ],
    },
    {
      title: "Partitioning",
      blocks: [
        { type: "code", language: "sql", code: `CREATE TABLE trips_2026 (
  id BIGINT UNSIGNED NOT NULL,
  requested_at DATETIME NOT NULL,
  status VARCHAR(20),
  PRIMARY KEY(id, requested_at)
) ENGINE=InnoDB
PARTITION BY RANGE (YEAR(requested_at)) (
  PARTITION p2025 VALUES LESS THAN (2026),
  PARTITION p2026 VALUES LESS THAN (2027),
  PARTITION p_future VALUES LESS THAN MAXVALUE
);` },
        { type: "code", language: "sql", code: `ALTER TABLE trips_2026 DROP PARTITION p2025;

EXPLAIN
SELECT *
FROM trips_2026
WHERE requested_at >= '2026-01-01'
  AND requested_at < '2027-01-01';` },
        { type: "paragraph", text: "Partition pruning works only when the partition-key predicate is present. Partitioning is useful for retention and old-data removal, but it does not replace indexing." },
      ],
    },
    {
      title: "Scaling vertically first",
      blocks: [
        { type: "paragraph", text: "A larger server is often the simplest first scale step. Faster CPU, memory and storage can improve a tuned query without introducing replication lag or application sharding." },
        { type: "table", headers: ["Limit", "Check"], rows: [
          ["CPU", "Query cost and connection load"],
          ["Memory", "Buffer pool and working-set size"],
          ["Disk latency", "Redo, binlog and slow table scans"],
          ["Connections", "Pool size per application instance"],
          ["Write lock", "Hot rows and transaction width"],
        ] },
      ],
    },
    {
      title: "Read replicas",
      blocks: [
        { type: "code", language: "sql", code: `-- On primary
SHOW MASTER STATUS;

-- On replica
SHOW REPLICA STATUS\\G

-- Health check
SELECT @@read_only,
       Seconds_Behind_Source
FROM (SELECT 0) dummy;` },
        { type: "paragraph", text: "`Seconds_Behind_Source` is useful but not perfect. It cannot capture every kind of delay or hidden replay state, so include `SHOW REPLICA STATUS` and replication-event metrics." },
      ],
    },
    {
      title: "Sharding",
      blocks: [
        { type: "paragraph", text: "Sharding splits rows by a key such as rider or region into separate database clusters. It reduces one-server write pressure but introduces routing, cross-shard query and distributed transaction costs." },
        { type: "table", headers: ["Need", "Difficulty"], rows: [
          ["Read one rider's trips", "Easy"],
          ["List trips across all riders", "Scatter/gather or separate analytics store"],
          ["Transfer across shards", "Distributed transaction or saga"],
          ["Re-sharding", "Requires routing and migration plan"],
          ["Unique global id", "Sequence service, snowflake or UUID"],
        ] },
      ],
    },
    {
      title: "Archive and retention",
      blocks: [
        { type: "code", language: "sql", code: `INSERT INTO trips_archive
SELECT *
FROM trips
WHERE requested_at < '2025-01-01';

DELETE FROM trips
WHERE requested_at < '2025-01-01'
LIMIT 1000;` },
        { type: "paragraph", text: "Chunk large deletes to limit lock and undo work. Export and verify archived records before deleting them." },
      ],
    },
    {
      title: "Practice",
      blocks: [
        { type: "qa", items: [
          { question: "What is the binary log used for?", answer: "Replication and point-in-time recovery." },
          { question: "Why can read replicas return stale data?", answer: "Primary writes may not yet have been applied on the replica." },
          { question: "What proves a backup is useful?", answer: "A tested restore within measured RPO and RTO targets." },
          { question: "What is fencing?", answer: "Making the old primary unable to accept writes before promoting or routing to a new primary." },
          { question: "When is partitioning useful?", answer: "For retention and partition pruning on large, append-oriented, range-based tables." },
        ] },
      ],
    },
  ],
};
