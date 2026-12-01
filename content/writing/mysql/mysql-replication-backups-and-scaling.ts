import type { Lesson } from "../types";

export const mysqlReplicationBackupsAndScaling: Lesson = {
  slug: "mysql-replication-backups-and-scaling",
  date: "2026-12-01",
  title: "Replication, Backups and Scaling MySQL",
  description:
    "Binary-log replication, GTIDs, read replicas, lag, failover and fencing, logical and physical backups, point-in-time recovery, restore tests, partitioning, sharding, archives, and operational practice.",
  tags: ["MySQL", "Replication", "Backups", "Scaling", "InnoDB", "GTID", "Point-in-time recovery", "Sharding"],
  sections: [
    {
      title: "Scaling objectives",
      blocks: [
        { type: "paragraph", text: "Scaling means meeting throughput, latency, availability, and recovery targets without losing correctness. It is not simply buying a larger server or adding replicas." },
        { type: "paragraph", text: "Classify CPU, memory, IOPS, network, connections, lock waits, replica replay, backup, and failover bottlenecks. Each one needs a different response." },
        { type: "paragraph", text: "State RPO and RTO before choosing topology. RPO limits recoverable data loss and RTO limits outage time." },
        { type: "paragraph", text: "Measure p95/p99, saturation, lag, and restore time, preserve invariants, and keep a rollback." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Scaling objectives?", answer: "Scaling means meeting throughput, latency, availability, and recovery targets without losing correctness. It is not simply buying a larger server or adding replicas." },
          { question: "What evidence should validate Scaling objectives?", answer: "State RPO and RTO before choosing topology. RPO limits recoverable data loss and RTO limits outage time." },
          { question: "What is the main operational risk in Scaling objectives?", answer: "Measure p95/p99, saturation, lag, and restore time, preserve invariants, and keep a rollback." },
        ] },
      ],
    },
    {
      title: "Data plane architecture",
      blocks: [
        { type: "paragraph", text: "A single-primary topology sends writes to one primary and serves replicas by replaying the binlog. Each server owns storage, memory, relay state, and a role." },
        { type: "paragraph", text: "The control plane includes routing, health, promotion, fencing, GTID policy, and backup orchestration. It is distinct from the data plane." },
        { type: "paragraph", text: "A replica is not a cache. It is a replaying database with local indexes and storage that can differ in lag and health." },
        { type: "paragraph", text: "Never infer server role from reachability alone." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Data plane architecture?", answer: "A single-primary topology sends writes to one primary and serves replicas by replaying the binlog. Each server owns storage, memory, relay state, and a role." },
          { question: "What evidence should validate Data plane architecture?", answer: "A replica is not a cache. It is a replaying database with local indexes and storage that can differ in lag and health." },
          { question: "What is the main operational risk in Data plane architecture?", answer: "Never infer server role from reachability alone." },
        ] },
      ],
    },
    {
      title: "The binary log",
      blocks: [
        { type: "paragraph", text: "The binary log is an ordered durable record of database changes for replication and PITR. It is a recovery input, not a complete backup." },
        { type: "paragraph", text: "A consistent base plus contiguous retained binlogs can reconstruct commits after the base. Missing one file creates a recovery gap." },
        { type: "paragraph", text: "Binlog transactions carry format, row, table, GTID, and commit metadata. Preserve filename, position, source identity, checksum, and UTC time." },
        { type: "paragraph", text: "Monitor rotation, disk, expiration, checksum, and shipping." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about The binary log?", answer: "The binary log is an ordered durable record of database changes for replication and PITR. It is a recovery input, not a complete backup." },
          { question: "What evidence should validate The binary log?", answer: "Binlog transactions carry format, row, table, GTID, and commit metadata. Preserve filename, position, source identity, checksum, and UTC time." },
          { question: "What is the main operational risk in The binary log?", answer: "Monitor rotation, disk, expiration, checksum, and shipping." },
        ] },
      ],
    },
    {
      title: "Binary log formats",
      blocks: [
        { type: "paragraph", text: "Statement format stores SQL and can replay differently with nondeterministic functions or unsafe constructs. It is often compact but not always predictable." },
        { type: "paragraph", text: "Row format stores changed row images. It is usually reliable for exact replay and larger than statement-format history." },
        { type: "paragraph", text: "Mixed format lets MySQL choose per statement. That choice still needs workload testing and tool compatibility." },
        { type: "paragraph", text: "Test triggers, routines, temp tables, NOW, RAND, bulk updates, and changed row images before deployment." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Binary log formats?", answer: "Statement format stores SQL and can replay differently with nondeterministic functions or unsafe constructs. It is often compact but not always predictable." },
          { question: "What evidence should validate Binary log formats?", answer: "Mixed format lets MySQL choose per statement. That choice still needs workload testing and tool compatibility." },
          { question: "What is the main operational risk in Binary log formats?", answer: "Test triggers, routines, temp tables, NOW, RAND, bulk updates, and changed row images before deployment." },
        ] },
      ],
    },
    {
      title: "GTID identity",
      blocks: [
        { type: "paragraph", text: "A GTID is source UUID plus source-local sequence number. It identifies a transaction across log files and servers." },
        { type: "paragraph", text: "Executed, purged, retrieved, and applied sets describe different server states. All must appear in failover diagnostics." },
        { type: "paragraph", text: "GTIDs simplify replica setup and promotion but do not prove application correctness or external side effects." },
        { type: "paragraph", text: "Enable GTID mode and consistency enforcement consistently across topology and restore targets." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about GTID identity?", answer: "A GTID is source UUID plus source-local sequence number. It identifies a transaction across log files and servers." },
          { question: "What evidence should validate GTID identity?", answer: "GTIDs simplify replica setup and promotion but do not prove application correctness or external side effects." },
          { question: "What is the main operational risk in GTID identity?", answer: "Enable GTID mode and consistency enforcement consistently across topology and restore targets." },
        ] },
      ],
    },
    {
      title: "Replica creation",
      blocks: [
        { type: "paragraph", text: "Create replicas from a logical dump, physical backup, snapshot, or clone tool in a server-compatible and consistent state." },
        { type: "paragraph", text: "The replica needs GTID or binlog position, source credentials, TLS, read-only state, channel, and relay destination." },
        { type: "paragraph", text: "A clone must be verified for indexes, counts, GTID, threads, lag, and promotion readiness before read routing." },
        { type: "paragraph", text: "Automate provisioning so host UUID, source identity, credentials, and role never drift." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Replica creation?", answer: "Create replicas from a logical dump, physical backup, snapshot, or clone tool in a server-compatible and consistent state." },
          { question: "What evidence should validate Replica creation?", answer: "A clone must be verified for indexes, counts, GTID, threads, lag, and promotion readiness before read routing." },
          { question: "What is the main operational risk in Replica creation?", answer: "Automate provisioning so host UUID, source identity, credentials, and role never drift." },
        ] },
      ],
    },
    {
      title: "Replication threads",
      blocks: [
        { type: "paragraph", text: "The receiver copies source events into relay logs. Applier workers apply relay transactions to local InnoDB tables." },
        { type: "paragraph", text: "Receiver and applier health are separate. One can retrieve new events while replay or worker state is stalled." },
        { type: "paragraph", text: "Parallel workers improve replay throughput but have dependency, lock, DDL, and worker ordering constraints." },
        { type: "paragraph", text: "Capture Last_Error and applied/retrieved sets before reset or restart." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Replication threads?", answer: "The receiver copies source events into relay logs. Applier workers apply relay transactions to local InnoDB tables." },
          { question: "What evidence should validate Replication threads?", answer: "Parallel workers improve replay throughput but have dependency, lock, DDL, and worker ordering constraints." },
          { question: "What is the main operational risk in Replication threads?", answer: "Capture Last_Error and applied/retrieved sets before reset or restart." },
        ] },
      ],
    },
    {
      title: "Replication lag",
      blocks: [
        { type: "paragraph", text: "Seconds behind source is an approximate elapsed metric, not proof of exact freshness or replay completeness." },
        { type: "paragraph", text: "GTID subset checks, retrieved and applied sets, heartbeat age, queue depth, and commit timestamps give stronger evidence." },
        { type: "paragraph", text: "Lag can arise from network, large transactions, replay CPU, disk I/O, locks, DDL, worker configuration, or source bursts." },
        { type: "paragraph", text: "Gate replica reads and promotion by explicit lag and GTID policy." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Replication lag?", answer: "Seconds behind source is an approximate elapsed metric, not proof of exact freshness or replay completeness." },
          { question: "What evidence should validate Replication lag?", answer: "Lag can arise from network, large transactions, replay CPU, disk I/O, locks, DDL, worker configuration, or source bursts." },
          { question: "What is the main operational risk in Replication lag?", answer: "Gate replica reads and promotion by explicit lag and GTID policy." },
        ] },
      ],
    },
    {
      title: "Read-after-write consistency",
      blocks: [
        { type: "paragraph", text: "A user can write on the primary and then read an old replica. The database cannot infer this application requirement automatically." },
        { type: "paragraph", text: "Return the write result, route its immediate follow-up to primary, or require a replica to reach the observed source GTID." },
        { type: "paragraph", text: "Session affinity is useful but weaker than transaction position because failover or pool cycling can move sessions." },
        { type: "paragraph", text: "Define stale-tolerant reads separately from billing, inventory, and authorization reads." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Read-after-write consistency?", answer: "A user can write on the primary and then read an old replica. The database cannot infer this application requirement automatically." },
          { question: "What evidence should validate Read-after-write consistency?", answer: "Session affinity is useful but weaker than transaction position because failover or pool cycling can move sessions." },
          { question: "What is the main operational risk in Read-after-write consistency?", answer: "Define stale-tolerant reads separately from billing, inventory, and authorization reads." },
        ] },
      ],
    },
    {
      title: "Semi-synchronous replication",
      blocks: [
        { type: "paragraph", text: "Semi-sync makes a primary wait for eligible replica acknowledgements for qualifying transactions, with receipt or replay semantics from the plugin." },
        { type: "paragraph", text: "It lowers some primary-loss risk but adds commit latency and can fall back to asynchronous mode after timeout." },
        { type: "paragraph", text: "Monitor clients, waits, wait time, no-transaction fallbacks, and ACK state. A single standby is not independent failure coverage." },
        { type: "paragraph", text: "Test timeout behavior under network partition and publication of slow commits." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Semi-synchronous replication?", answer: "Semi-sync makes a primary wait for eligible replica acknowledgements for qualifying transactions, with receipt or replay semantics from the plugin." },
          { question: "What evidence should validate Semi-synchronous replication?", answer: "Monitor clients, waits, wait time, no-transaction fallbacks, and ACK state. A single standby is not independent failure coverage." },
          { question: "What is the main operational risk in Semi-synchronous replication?", answer: "Test timeout behavior under network partition and publication of slow commits." },
        ] },
      ],
    },
    {
      title: "Failover detection",
      blocks: [
        { type: "paragraph", text: "Use independent SQL, application, replication, observer quorum, and storage/network isolation signals. A ping timeout alone may be partition." },
        { type: "paragraph", text: "A quorum or delay avoids needless promotion during transient network loss." },
        { type: "paragraph", text: "Capture old-primary reachability, GTID, candidate state, routing, and UTC times when detection fires." },
        { type: "paragraph", text: "Detection is not promotion: fence, verify, elect, cut over, and document." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Failover detection?", answer: "Use independent SQL, application, replication, observer quorum, and storage/network isolation signals. A ping timeout alone may be partition." },
          { question: "What evidence should validate Failover detection?", answer: "Capture old-primary reachability, GTID, candidate state, routing, and UTC times when detection fires." },
          { question: "What is the main operational risk in Failover detection?", answer: "Detection is not promotion: fence, verify, elect, cut over, and document." },
        ] },
      ],
    },
    {
      title: "Fencing",
      blocks: [
        { type: "paragraph", text: "Fencing prevents the old primary from accepting writes after another server becomes primary. It is the main split-brain control." },
        { type: "paragraph", text: "read_only and super_read_only block SQL writes but a network or storage bypass may still exist. Stronger fencing uses power, firewall, or leases." },
        { type: "paragraph", text: "Verify write rejection or network isolation before promoting or routing writers." },
        { type: "paragraph", text: "An old server that contains divergent writes must be rebuilt or reconciled before rejoin." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Fencing?", answer: "Fencing prevents the old primary from accepting writes after another server becomes primary. It is the main split-brain control." },
          { question: "What evidence should validate Fencing?", answer: "Verify write rejection or network isolation before promoting or routing writers." },
          { question: "What is the main operational risk in Fencing?", answer: "An old server that contains divergent writes must be rebuilt or reconciled before rejoin." },
        ] },
      ],
    },
    {
      title: "Candidate promotion",
      blocks: [
        { type: "paragraph", text: "Promote a complete, healthy candidate with acceptable lag and GTID state. Filtered or stale replicas are not valid candidates." },
        { type: "paragraph", text: "Stop replay, clear source identity as required, switch read-only off, and verify candidate write capability." },
        { type: "paragraph", text: "Update DNS, discovery, route tables, pools, monitoring, and on-call records as one cutover." },
        { type: "paragraph", text: "Drain old connections because existing TCP sessions can continue to address the fenced server." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Candidate promotion?", answer: "Promote a complete, healthy candidate with acceptable lag and GTID state. Filtered or stale replicas are not valid candidates." },
          { question: "What evidence should validate Candidate promotion?", answer: "Update DNS, discovery, route tables, pools, monitoring, and on-call records as one cutover." },
          { question: "What is the main operational risk in Candidate promotion?", answer: "Drain old connections because existing TCP sessions can continue to address the fenced server." },
        ] },
      ],
    },
    {
      title: "Logical backups",
      blocks: [
        { type: "paragraph", text: "Logical dumps export SQL and rows and are portable and inspectable. Large restores can be slower than physical restore." },
        { type: "paragraph", text: "Include routines, triggers, events, views, definer metadata, character set, and foreign-key or object order when needed." },
        { type: "paragraph", text: "Use consistent InnoDB snapshot options and include GTID or binlog position metadata for PITR." },
        { type: "paragraph", text: "Protect archives with checksums, encryption, atomic upload, manifests, and retention." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Logical backups?", answer: "Logical dumps export SQL and rows and are portable and inspectable. Large restores can be slower than physical restore." },
          { question: "What evidence should validate Logical backups?", answer: "Use consistent InnoDB snapshot options and include GTID or binlog position metadata for PITR." },
          { question: "What is the main operational risk in Logical backups?", answer: "Protect archives with checksums, encryption, atomic upload, manifests, and retention." },
        ] },
      ],
    },
    {
      title: "Physical backups",
      blocks: [
        { type: "paragraph", text: "Physical backups copy or clone server-consistent tablespaces and page state. Supported tools coordinate redo, undo, encryption, and metadata." },
        { type: "paragraph", text: "A live raw `/var/lib/mysql` copy is not guaranteed consistent or portable." },
        { type: "paragraph", text: "Incremental physical backups require the full base and every incremental in order." },
        { type: "paragraph", text: "Restore on isolated infrastructure and verify startup, engine, ownership, version, and integrity." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Physical backups?", answer: "Physical backups copy or clone server-consistent tablespaces and page state. Supported tools coordinate redo, undo, encryption, and metadata." },
          { question: "What evidence should validate Physical backups?", answer: "Incremental physical backups require the full base and every incremental in order." },
          { question: "What is the main operational risk in Physical backups?", answer: "Restore on isolated infrastructure and verify startup, engine, ownership, version, and integrity." },
        ] },
      ],
    },
    {
      title: "Binlog retention",
      blocks: [
        { type: "paragraph", text: "Retention determines the PITR window after a base backup. It is governed by time, disk capacity, rotation, and policy." },
        { type: "paragraph", text: "Ship complete binlog files off host to encrypted object storage and verify filename, size, continuity, and checksum." },
        { type: "paragraph", text: "Never purge a file needed by active replicas or an open restore chain." },
        { type: "paragraph", text: "Monitor low disk and shipping gaps because they can expire history earlier than policy." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Binlog retention?", answer: "Retention determines the PITR window after a base backup. It is governed by time, disk capacity, rotation, and policy." },
          { question: "What evidence should validate Binlog retention?", answer: "Never purge a file needed by active replicas or an open restore chain." },
          { question: "What is the main operational risk in Binlog retention?", answer: "Monitor low disk and shipping gaps because they can expire history earlier than policy." },
        ] },
      ],
    },
    {
      title: "Point-in-time recovery",
      blocks: [
        { type: "paragraph", text: "PITR restores a base and replays a contiguous binlog window to datetime, position, GTID, or stop-before/stop-after transaction." },
        { type: "paragraph", text: "Choose a stop point before replay. Decode and inspect accidental transactions rather than relying on timestamp alone." },
        { type: "paragraph", text: "Replay in isolation and disable application, queue, email, cache, and external API side effects." },
        { type: "paragraph", text: "Validate data, constraints, schema, identity, and business totals before cutover." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Point-in-time recovery?", answer: "PITR restores a base and replays a contiguous binlog window to datetime, position, GTID, or stop-before/stop-after transaction." },
          { question: "What evidence should validate Point-in-time recovery?", answer: "Replay in isolation and disable application, queue, email, cache, and external API side effects." },
          { question: "What is the main operational risk in Point-in-time recovery?", answer: "Validate data, constraints, schema, identity, and business totals before cutover." },
        ] },
      ],
    },
    {
      title: "Restore testing",
      blocks: [
        { type: "paragraph", text: "A backup is useful only after a timed, isolated restore. Test startup, schema, objects, authorization, data, and application smoke behavior." },
        { type: "paragraph", text: "Automate restores and report provision, copy, replay, validation, route, and readiness stages." },
        { type: "paragraph", text: "Detect credential drift, lost keys, tool incompatibility, schema change, and incomplete manifests." },
        { type: "paragraph", text: "Store results against RPO and RTO targets." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Restore testing?", answer: "A backup is useful only after a timed, isolated restore. Test startup, schema, objects, authorization, data, and application smoke behavior." },
          { question: "What evidence should validate Restore testing?", answer: "Detect credential drift, lost keys, tool incompatibility, schema change, and incomplete manifests." },
          { question: "What is the main operational risk in Restore testing?", answer: "Store results against RPO and RTO targets." },
        ] },
      ],
    },
    {
      title: "RPO and RTO",
      blocks: [
        { type: "paragraph", text: "RPO is maximum acceptable data loss. RTO is maximum acceptable outage; both can differ by ledger, cache, search, or archive." },
        { type: "paragraph", text: "Measure RPO from backup age, binlog continuity, replica state, lag, and accepted transaction loss." },
        { type: "paragraph", text: "Measure RTO end to end through detection, fencing, restore, replay, validation, routing, and app readiness." },
        { type: "paragraph", text: "Report targets for critical data rather than one global average." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about RPO and RTO?", answer: "RPO is maximum acceptable data loss. RTO is maximum acceptable outage; both can differ by ledger, cache, search, or archive." },
          { question: "What evidence should validate RPO and RTO?", answer: "Measure RTO end to end through detection, fencing, restore, replay, validation, routing, and app readiness." },
          { question: "What is the main operational risk in RPO and RTO?", answer: "Report targets for critical data rather than one global average." },
        ] },
      ],
    },
    {
      title: "Backup security",
      blocks: [
        { type: "paragraph", text: "Backups expose all database data outside normal application authorization. Separate backup, restore, key, and archive access." },
        { type: "paragraph", text: "Encrypt in transit and at rest, rotate keys, lock retention, and audit download and restore operations." },
        { type: "paragraph", text: "Binlogs, snapshots, logical dumps, and manifests contain sensitive data and need equivalent controls." },
        { type: "paragraph", text: "Define legal hold, safe destruction, key recovery, and restore authorization." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Backup security?", answer: "Backups expose all database data outside normal application authorization. Separate backup, restore, key, and archive access." },
          { question: "What evidence should validate Backup security?", answer: "Binlogs, snapshots, logical dumps, and manifests contain sensitive data and need equivalent controls." },
          { question: "What is the main operational risk in Backup security?", answer: "Define legal hold, safe destruction, key recovery, and restore authorization." },
        ] },
      ],
    },
    {
      title: "Partitioning",
      blocks: [
        { type: "paragraph", text: "Range partitioning divides a table by stable ranges and helps pruning and cold-range removal." },
        { type: "paragraph", text: "The WHERE predicate should contain or imply the partition expression. Indexing alone does not scan every partition less." },
        { type: "paragraph", text: "Partitioned unique keys must include the partition expression under MySQL constraints. Test foreign keys and version behavior." },
        { type: "paragraph", text: "Keep partition count manageable because metadata and maintenance cost grow." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Partitioning?", answer: "Range partitioning divides a table by stable ranges and helps pruning and cold-range removal." },
          { question: "What evidence should validate Partitioning?", answer: "Partitioned unique keys must include the partition expression under MySQL constraints. Test foreign keys and version behavior." },
          { question: "What is the main operational risk in Partitioning?", answer: "Keep partition count manageable because metadata and maintenance cost grow." },
        ] },
      ],
    },
    {
      title: "Partition maintenance",
      blocks: [
        { type: "paragraph", text: "Add future partitions before the boundary. A catch-all or scheduled future partition prevents late insert failures." },
        { type: "paragraph", text: "Drop a partition only after export, checksum, and authorization verification. It is immediate data deletion." },
        { type: "paragraph", text: "Reorganize, add, drop, coalesce, and truncate partition operations under a lock and maintenance policy." },
        { type: "paragraph", text: "Monitor metadata-lock waits and write impact." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Partition maintenance?", answer: "Add future partitions before the boundary. A catch-all or scheduled future partition prevents late insert failures." },
          { question: "What evidence should validate Partition maintenance?", answer: "Reorganize, add, drop, coalesce, and truncate partition operations under a lock and maintenance policy." },
          { question: "What is the main operational risk in Partition maintenance?", answer: "Monitor metadata-lock waits and write impact." },
        ] },
      ],
    },
    {
      title: "Vertical scaling",
      blocks: [
        { type: "paragraph", text: "A larger CPU, memory, IOPS, or network tier is often simplest and reversible." },
        { type: "paragraph", text: "Keep the active working set in memory and use disk latency and fsync wait evidence to judge storage scale." },
        { type: "paragraph", text: "Vertical scale does not fix hot rows, long transactions, application fan-out, or write throughput above hardware limits." },
        { type: "paragraph", text: "Benchmark the real workload and preserve a downscale plan." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Vertical scaling?", answer: "A larger CPU, memory, IOPS, or network tier is often simplest and reversible." },
          { question: "What evidence should validate Vertical scaling?", answer: "Vertical scale does not fix hot rows, long transactions, application fan-out, or write throughput above hardware limits." },
          { question: "What is the main operational risk in Vertical scaling?", answer: "Benchmark the real workload and preserve a downscale plan." },
        ] },
      ],
    },
    {
      title: "Sharding",
      blocks: [
        { type: "paragraph", text: "Sharding distributes independent database clusters by stable shard key. Ordinary operations become local to one route." },
        { type: "paragraph", text: "A key should be stable, evenly distributed, present in common operations, and avoid tenant-unsafe changes." },
        { type: "paragraph", text: "Cross-shard reads use scatter/gather or search systems. Cross-shard writes use sagas and durable workflows." },
        { type: "paragraph", text: "Use UUID or a sequence service for global identity instead of independent auto-increments." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Sharding?", answer: "Sharding distributes independent database clusters by stable shard key. Ordinary operations become local to one route." },
          { question: "What evidence should validate Sharding?", answer: "Cross-shard reads use scatter/gather or search systems. Cross-shard writes use sagas and durable workflows." },
          { question: "What is the main operational risk in Sharding?", answer: "Use UUID or a sequence service for global identity instead of independent auto-increments." },
        ] },
      ],
    },
    {
      title: "Shard routing",
      blocks: [
        { type: "paragraph", text: "Maintain a catalog mapping shard key or tenant to endpoints and physical shard versions." },
        { type: "paragraph", text: "Catalog changes must be atomic relative to application cutover and cache invalidation." },
        { type: "paragraph", text: "Migration needs snapshot, replay, verification, freeze/cutover, rollback, and late-write handling." },
        { type: "paragraph", text: "A tenant must not split writes across old and new shard ownership." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Shard routing?", answer: "Maintain a catalog mapping shard key or tenant to endpoints and physical shard versions." },
          { question: "What evidence should validate Shard routing?", answer: "Migration needs snapshot, replay, verification, freeze/cutover, rollback, and late-write handling." },
          { question: "What is the main operational risk in Shard routing?", answer: "A tenant must not split writes across old and new shard ownership." },
        ] },
      ],
    },
    {
      title: "Cross-shard consistency",
      blocks: [
        { type: "paragraph", text: "MySQL transactions do not atomically span independent clusters. Do not hold distributed locks across HTTP calls." },
        { type: "paragraph", text: "Outboxes atomically record local commit and event dispatch state. Workers retry delivery idempotently." },
        { type: "paragraph", text: "Sagas record forward and compensating steps. Compensation is an explicit business operation, not a database rollback." },
        { type: "paragraph", text: "Use idempotency keys across shard and external-service retries." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Cross-shard consistency?", answer: "MySQL transactions do not atomically span independent clusters. Do not hold distributed locks across HTTP calls." },
          { question: "What evidence should validate Cross-shard consistency?", answer: "Sagas record forward and compensating steps. Compensation is an explicit business operation, not a database rollback." },
          { question: "What is the main operational risk in Cross-shard consistency?", answer: "Use idempotency keys across shard and external-service retries." },
        ] },
      ],
    },
    {
      title: "Archive and retention",
      blocks: [
        { type: "paragraph", text: "Move cold records to archived storage based on age, status, legal hold, and retrieval SLA." },
        { type: "paragraph", text: "Export in batches with manifest, checksum, and verification query before production deletion." },
        { type: "paragraph", text: "Batch deletes bound undo, binlog, lock, and replica replay impact." },
        { type: "paragraph", text: "Rehydration and archive access require authorization, audit, and tested retrieval." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Archive and retention?", answer: "Move cold records to archived storage based on age, status, legal hold, and retrieval SLA." },
          { question: "What evidence should validate Archive and retention?", answer: "Batch deletes bound undo, binlog, lock, and replica replay impact." },
          { question: "What is the main operational risk in Archive and retention?", answer: "Rehydration and archive access require authorization, audit, and tested retrieval." },
        ] },
      ],
    },
    {
      title: "Operational runbooks",
      blocks: [
        { type: "paragraph", text: "Runbooks define preconditions, evidence, stop conditions, commands, approvals, rollback, and post-cutover verification." },
        { type: "paragraph", text: "Separate runbooks for lag, primary loss, promotion, restore, PITR, partition drop, and archive recovery." },
        { type: "paragraph", text: "Preserve UTC timestamps and command output for postmortems and audits." },
        { type: "paragraph", text: "A stop condition prevents destructive action when GTID, role, candidate, or dependency is ambiguous." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Operational runbooks?", answer: "Runbooks define preconditions, evidence, stop conditions, commands, approvals, rollback, and post-cutover verification." },
          { question: "What evidence should validate Operational runbooks?", answer: "Preserve UTC timestamps and command output for postmortems and audits." },
          { question: "What is the main operational risk in Operational runbooks?", answer: "A stop condition prevents destructive action when GTID, role, candidate, or dependency is ambiguous." },
        ] },
      ],
    },
    {
      title: "Practice: replica lab",
      blocks: [
        { type: "paragraph", text: "Create source data and a replica base. Verify GTID, read-only state, receiver/applier state, and changed rows." },
        { type: "paragraph", text: "Stop replay briefly and observe lag and thread state, then restart and verify catch-up." },
        { type: "paragraph", text: "Write on primary and test primary versus stale replica read behavior." },
        { type: "paragraph", text: "Clean up lab credentials and endpoints after recording evidence." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Practice: replica lab?", answer: "Create source data and a replica base. Verify GTID, read-only state, receiver/applier state, and changed rows." },
          { question: "What evidence should validate Practice: replica lab?", answer: "Write on primary and test primary versus stale replica read behavior." },
          { question: "What is the main operational risk in Practice: replica lab?", answer: "Clean up lab credentials and endpoints after recording evidence." },
        ] },
      ],
    },
    {
      title: "Practice: backup lab",
      blocks: [
        { type: "paragraph", text: "Create a logical dump, checksum it, restore to isolation, and validate counts and application schema." },
        { type: "paragraph", text: "Create a test delete, identify GTID or position, restore a base, and replay to a stop point." },
        { type: "paragraph", text: "Measure provision, copy, replay, validation, route, and application readiness time." },
        { type: "paragraph", text: "Disable external side effects and remove restore infrastructure after approval." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Practice: backup lab?", answer: "Create a logical dump, checksum it, restore to isolation, and validate counts and application schema." },
          { question: "What evidence should validate Practice: backup lab?", answer: "Measure provision, copy, replay, validation, route, and application readiness time." },
          { question: "What is the main operational risk in Practice: backup lab?", answer: "Disable external side effects and remove restore infrastructure after approval." },
        ] },
      ],
    },
    {
      title: "Practice: failover lab",
      blocks: [
        { type: "paragraph", text: "Fence the old primary, stop candidate replay, promote it, switch routes, and write a unique test token." },
        { type: "paragraph", text: "Verify old-primary write rejection and candidate GTID, lag, role, storage, and invariant state." },
        { type: "paragraph", text: "Rejoin the old server only after rebuilding or resynchronizing it from the new primary." },
        { type: "paragraph", text: "Test pooled connection recycle and stale DNS behavior." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Practice: failover lab?", answer: "Fence the old primary, stop candidate replay, promote it, switch routes, and write a unique test token." },
          { question: "What evidence should validate Practice: failover lab?", answer: "Rejoin the old server only after rebuilding or resynchronizing it from the new primary." },
          { question: "What is the main operational risk in Practice: failover lab?", answer: "Test pooled connection recycle and stale DNS behavior." },
        ] },
      ],
    },
    {
      title: "Practice: partition and archive lab",
      blocks: [
        { type: "paragraph", text: "Create range partitions and insert boundary rows. Use EXPLAIN to confirm partition pruning." },
        { type: "paragraph", text: "Archive an old range, verify counts and checksums, and only then drop or batch-delete it." },
        { type: "paragraph", text: "Observe a query without partition key and confirm irrelevant partitions can be scanned." },
        { type: "paragraph", text: "Clean up after testing add, reorganize, drop, and future-partition behavior." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Practice: partition and archive lab?", answer: "Create range partitions and insert boundary rows. Use EXPLAIN to confirm partition pruning." },
          { question: "What evidence should validate Practice: partition and archive lab?", answer: "Observe a query without partition key and confirm irrelevant partitions can be scanned." },
          { question: "What is the main operational risk in Practice: partition and archive lab?", answer: "Clean up after testing add, reorganize, drop, and future-partition behavior." },
        ] },
      ],
    },
    {
      title: "Interview replication",
      blocks: [
        { type: "paragraph", text: "Replication answers connect source binlog, relay logs, applier state, GTID, lag, consistency, failover, and fencing." },
        { type: "paragraph", text: "Separate async, semi-sync, ACK receipt, replay, and commit. These have different loss promises." },
        { type: "paragraph", text: "Read-after-write answers should use primary affinity or replica GTID freshness, not seconds alone." },
        { type: "paragraph", text: "Promotion answers include candidate eligibility, fencing, role switch, routing, validation, and rejoin." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Interview replication?", answer: "Replication answers connect source binlog, relay logs, applier state, GTID, lag, consistency, failover, and fencing." },
          { question: "What evidence should validate Interview replication?", answer: "Read-after-write answers should use primary affinity or replica GTID freshness, not seconds alone." },
          { question: "What is the main operational risk in Interview replication?", answer: "Promotion answers include candidate eligibility, fencing, role switch, routing, validation, and rejoin." },
        ] },
      ],
    },
    {
      title: "Interview backups",
      blocks: [
        { type: "paragraph", text: "Answer logical versus physical backup, consistency, PITR, RPO, RTO, restore test, encryption, and retention." },
        { type: "paragraph", text: "A restore test proves recoverability. A file name or snapshot ID proves only that an artifact exists." },
        { type: "paragraph", text: "PITR needs a base and contiguous logs. A stop point and external side effects must be chosen before replay." },
        { type: "paragraph", text: "Strong recovery plans isolate restore and measure end-to-end RTO." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Interview backups?", answer: "Answer logical versus physical backup, consistency, PITR, RPO, RTO, restore test, encryption, and retention." },
          { question: "What evidence should validate Interview backups?", answer: "PITR needs a base and contiguous logs. A stop point and external side effects must be chosen before replay." },
          { question: "What is the main operational risk in Interview backups?", answer: "Strong recovery plans isolate restore and measure end-to-end RTO." },
        ] },
      ],
    },
    {
      title: "Interview scaling",
      blocks: [
        { type: "paragraph", text: "Start with measurement, then vertical scale, replicas, cache, partitioning, sharding, and distributed workflows." },
        { type: "paragraph", text: "Replicas do not reduce primary write traffic or guarantee consistency. Shards add routing and cross-shard operations." },
        { type: "paragraph", text: "Partitioning helps range pruning and retention. It is not an index substitute or a sharding mechanism." },
        { type: "paragraph", text: "Choose stable write and shard keys before growth forces redesign." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Interview scaling?", answer: "Start with measurement, then vertical scale, replicas, cache, partitioning, sharding, and distributed workflows." },
          { question: "What evidence should validate Interview scaling?", answer: "Partitioning helps range pruning and retention. It is not an index substitute or a sharding mechanism." },
          { question: "What is the main operational risk in Interview scaling?", answer: "Choose stable write and shard keys before growth forces redesign." },
        ] },
      ],
    },
    {
      title: "Final checklist",
      blocks: [
        { type: "paragraph", text: "Enable and monitor binlogs, GTIDs, relay/applier state, lag, role, backup age, binlog retention, and restore tests." },
        { type: "paragraph", text: "Fence old primaries, rank candidates, recycle routes, validate invariants, and resync old servers before rejoin." },
        { type: "paragraph", text: "Create logical or physical backups, retain base-and-log chains, and test PITR in isolation." },
        { type: "paragraph", text: "Partition cold ranges, verify archives before delete, and shard only with stable routing and migration plans." },
        { type: "heading", text: "Operational commands and checks" },
        { type: "code", language: "sql", title: "source and cluster inspection", code: `
  SHOW VARIABLES LIKE "gtid_mode";
  SHOW VARIABLES LIKE "log_bin";
  SHOW VARIABLES LIKE "read_only";
  SHOW VARIABLES LIKE "binlog_expire_logs_seconds";
  SHOW MASTER STATUS;
  SHOW REPLICA STATUS\G
  SHOW BINARY LOGS;
  SHOW GLOBAL STATUS LIKE "Threads_running";
  SHOW GLOBAL STATUS LIKE "Rpl_semi_sync%";
  SELECT @@GLOBAL.gtid_executed;
  SELECT @@GLOBAL.gtid_purged;
        ` },
        { type: "code", language: "bash", title: "backup and recovery inspection", code: `
  ls -lh /backup/mysql
  sha256sum /backup/mysql/*
  mysqlbinlog --verify-binlog-checksum binlog.000123 | head
  # Preserve UTC, source GTID, base ID, binlog range, RPO, and RTO
  # Restore and replay only in an isolated environment
  mysqladmin ping
  mysql -e "SELECT 1"
  mysql -e "SHOW TABLES"
        ` },
        { type: "table", headers: ["Concern", "Evidence", "Action"], rows: [
          ["Role", "read_only and GTID state", "Fence or promote by runbook"],
          ["Lag", "GTID and apply position", "Gate read or promotion"],
          ["Binlog", "name, position, continuity", "Retain, ship, verify"],
          ["Backup", "age, checksum, manifest", "Restore and validate"],
          ["PITR", "base plus log window", "Replay in isolation"],
          ["Capacity", "CPU, disk, lag, locks", "Tune or scale"],
          ["Archive", "export and verification", "Batch delete with approval"],
        ] },
        { type: "table", headers: ["Decision", "Risk", "Control"], rows: [
          ["Vertical scale", "hardware ceiling", "benchmark and reserve headroom"],
          ["Read replica", "stale read or replay gap", "lag gate and GTID check"],
          ["Semi-sync", "commit latency or fallback", "ACK and timeout monitoring"],
          ["Fence", "routing or lockout mistake", "verify write rejection"],
          ["Promote", "incomplete or divergent data", "candidate check"],
          ["Partition", "key and optimizer limits", "EXPLAIN and key test"],
          ["Shard", "routing and cross-shard complexity", "stable key and workflow"],
        ] },
        { type: "list", items: [
          "**Measure first.** Record resource, lag, lock, and latency evidence.",
          "**State the consistency contract.** Stale reads, writes, and recovery have policies.",
          "**Preserve evidence.** Capture role, GTID, binlog, backup, and route state.",
          "**Fence destructive roles.** Prevent old-primary writes before promotion.",
          "**Test restore and failover.** A documented command is not a proven result.",
          "**Monitor after change.** Rollback and alert thresholds remain active.",
          "**Reconcile external effects.** PITR cannot undo payment, email, or queue actions.",
        ] },
        { type: "callout", tone: "warning", title: "Operational boundary", text: "Replication and scaling improve capacity or availability only inside a correctness, fencing, and recovery design. Do not infer backup or promotion guarantees from server reachability." },
        { type: "diagram", text: `
  Request
     |
     +--> primary for writes and critical reads
     +--> eligible replica for stale-tolerant reads
     +--> archive or backup for cold/long-term recovery
  Role change -> fence -> verify candidate -> promote -> route -> monitor
        `, caption: "Operational topology view" },
        { type: "qa", items: [
          { question: "What is the core point about Final checklist?", answer: "Enable and monitor binlogs, GTIDs, relay/applier state, lag, role, backup age, binlog retention, and restore tests." },
          { question: "What evidence should validate Final checklist?", answer: "Create logical or physical backups, retain base-and-log chains, and test PITR in isolation." },
          { question: "What is the main operational risk in Final checklist?", answer: "Partition cold ranges, verify archives before delete, and shard only with stable routing and migration plans." },
        ] },
      ],
    },
  ],
};
