import type { Lesson } from "../types";

export const mysqlReplicationBackupsAndScaling: Lesson = {
  slug: "mysql-replication-backups-and-scaling",
  date: "2026-12-01",
  title: "Replication, Backups and Scaling MySQL",
  description:
    "Binary-log replication, read replicas, point-in-time recovery, backups and partitioning in MySQL.",
  tags: ["MySQL", "Replication", "Backups", "Scaling", "InnoDB"],
  sections: [
    {
      title: "Replication and binary logs",
      blocks: [
        { type: "paragraph", text: "MySQL replication copies transactions through the binary log. A primary receives writes and writes row or statement changes to a binlog. One or more replicas read those events and apply them. Replicas can serve reads, but applications must handle replication lag and stale reads." },
        { type: "code", language: "sql", code: `SHOW MASTER STATUS;
SHOW REPLICA STATUS\\G
SHOW BINARY LOG STATUS;

SELECT @@gtid_mode, @@binlog_format;` },
        { type: "list", items: [
          "**Write-after-read consistency:** route a user's write and immediate read to the primary.",
          "**Read lag:** use replica lag monitoring, not only CPU or connection counts.",
          "**Schema changes:** test online and backward-compatible migrations on replicas first.",
          "**Failover:** automate promotion and fence the old primary to prevent split-brain.",
        ] },
      ],
    },
    {
      title: "Backups and recovery",
      blocks: [
        { type: "paragraph", text: "A backup must be restorable, encrypted, off-server and regularly tested. Logical dumps are easy to understand but slower for large databases. Physical and file-system backups retain pages and permit faster point-in-time recovery." },
        { type: "code", language: "bash", code: `mysqldump --single-transaction --routines --triggers --events ride_hailing > ride_hailing.sql

mysqlbinlog --start-datetime="2026-11-30 10:00:00" --stop-datetime="2026-11-30 10:05:00" binlog.000123 > restore.sql

mysql < ride_hailing.sql` },
        { type: "callout", tone: "warning", title: "Test the restore", text: "A successful backup command does not prove that the database can be restored at the target RPO and RTO." },
      ],
    },
    {
      title: "Scaling and partitioning",
      blocks: [
        { type: "table", headers: ["Technique", "Good for", "Caution"], rows: [
          ["Read replicas", "Read-heavy reporting and dashboards", "Replication lag"],
          ["Connection pooling", "Many application instances", "Do not hide unbounded concurrency"],
          ["Caching", "Hot, read-mostly values", "Invalidation and stale data"],
          ["Sharding", "Write scale past one server", "Cross-shard joins and transactions become difficult"],
          ["Partitioning", "Dropping old ranges cheaply", "Partition pruning requires partition-key predicates"],
        ] },
        { type: "code", language: "sql", code: `CREATE TABLE trips_2026 (
  id BIGINT UNSIGNED NOT NULL,
  requested_at DATETIME NOT NULL,
  status VARCHAR(20),
  PRIMARY KEY (id, requested_at)
) PARTITION BY RANGE (YEAR(requested_at)) (
  PARTITION p2025 VALUES LESS THAN (2026),
  PARTITION p2026 VALUES LESS THAN (2027),
  PARTITION p_future VALUES LESS THAN MAXVALUE
);

ALTER TABLE trips_2026 DROP PARTITION p2025;

EXPLAIN
SELECT *
FROM trips_2026
WHERE requested_at >= '2026-01-01'
  AND requested_at < '2027-01-01';` },
      ],
    },
  ],
};
