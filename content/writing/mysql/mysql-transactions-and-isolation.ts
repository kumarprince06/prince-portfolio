import type { Lesson } from "../types";

export const mysqlTransactionsAndIsolation: Lesson = {
  slug: "mysql-transactions-and-isolation",
  date: "2026-12-01",
  title: "MySQL Transactions and Isolation Levels",
  description:
    "An operationally detailed guide to InnoDB transactions: ACID, MVCC, undo and redo, read views, all four isolation levels, anomalies, locking reads, deadlocks, retries, two-session labs, JDBC, Spring boundaries, and production diagnosis.",
  tags: ["MySQL", "Transactions", "InnoDB", "Isolation", "MVCC"],
  sections: [
    {
      title: "What This Lesson Teaches",
      blocks: [
        { type: "paragraph", text: "Transactions are not merely a pair of START TRANSACTION and COMMIT statements. Correct concurrent behavior depends on what each read means, which locks a statement takes, what survives a crash, and what the application does when a transaction loses a race." },
        { type: "paragraph", text: "We will use MySQL 8.0 with InnoDB and a wallet-and-payment service as a running example. The SQL is intentionally explicit about session state, transaction boundaries, and expected results so that two people can reproduce the schedules rather than infer them from a diagram." },
        { type: "list", items: [
          "Distinguish a consistent MVCC read from a locking/current read.",
          "Explain the roles of undo records, redo records, read views, and purge.",
          "Reproduce dirty reads, non-repeatable reads, phantoms, lost updates, and write skew.",
          "Select a serialization strategy: atomic DML, a lock, a constraint, or optimistic version check.",
          "Observe lock waits and deadlocks, then retry safely at the correct application boundary.",
          "Implement the same rules with JDBC and Spring without holding locks across network calls.",
        ] },
        { type: "callout", tone: "note", title: "Version note", text: "Examples use MySQL 8.0 syntax, including FOR SHARE, NOWAIT, and SKIP LOCKED. Check the exact server version and transaction characteristics in the environment you run; defaults can be changed by configuration or by the client." },
      ],
    },
    {
      title: "The running business example",
      blocks: [
        { type: "paragraph", text: "A wallet has a balance and a version. Payments reserve money before an external processor is called. A successful processor response settles the reservation; a failed response releases it. The database must never create money, spend the same reserved amount twice, or mark a payment settled without an auditable state transition." },
        { type: "table", headers: ["Invariant", "Why it matters", "Typical database mechanism"], rows: [
          ["A wallet balance is non-negative", "Prevents an overspend", "CHECK plus atomic conditional UPDATE"],
          ["One payment has one idempotency key per customer", "Makes client retries safe", "UNIQUE constraint"],
          ["A payment moves through allowed states", "Prevents impossible transitions", "Conditional UPDATE and row count"],
          ["The ledger sums to the wallet balance", "Makes accounting reconcilable", "One transaction plus reconciliation"],
          ["A job is claimed by at most one worker", "Prevents duplicate work", "Locking read or atomic claim"],
        ] },
        { type: "paragraph", text: "A transaction can enforce only invariants represented by its participating database operations and constraints. It cannot atomically commit an HTTP request to a payment provider; that boundary needs idempotency and a durable workflow, covered later." },
      ],
    },
    {
      title: "Create a reproducible schema",
      blocks: [
        { type: "paragraph", text: "Use InnoDB explicitly in a lab. Keep money in integer minor units to avoid floating-point rounding; the transaction behavior is independent of whether the unit is cents or paise." },
        { type: "code", language: "sql", title: "schema.sql", code: `DROP TABLE IF EXISTS payment_attempts;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS wallets;

CREATE TABLE wallets (
  wallet_id BIGINT UNSIGNED NOT NULL,
  owner_id BIGINT UNSIGNED NOT NULL,
  balance_minor BIGINT NOT NULL,
  version BIGINT UNSIGNED NOT NULL DEFAULT 0,
  updated_at TIMESTAMP(6) NOT NULL
    DEFAULT CURRENT_TIMESTAMP(6)
    ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (wallet_id),
  UNIQUE KEY uq_wallet_owner (owner_id),
  CONSTRAINT chk_wallet_nonnegative CHECK (balance_minor >= 0)
) ENGINE = InnoDB;

CREATE TABLE payments (
  payment_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_id BIGINT UNSIGNED NOT NULL,
  idempotency_key VARCHAR(100) NOT NULL,
  amount_minor BIGINT NOT NULL,
  status VARCHAR(16) NOT NULL,
  version BIGINT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (payment_id),
  UNIQUE KEY uq_payment_request (owner_id, idempotency_key),
  KEY ix_payment_status_created (status, created_at),
  CONSTRAINT chk_payment_amount CHECK (amount_minor > 0),
  CONSTRAINT chk_payment_status
    CHECK (status IN ('NEW', 'RESERVED', 'SETTLED', 'FAILED'))
) ENGINE = InnoDB;

CREATE TABLE payment_attempts (
  attempt_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  payment_id BIGINT UNSIGNED NOT NULL,
  attempt_number INT UNSIGNED NOT NULL,
  outcome VARCHAR(16) NOT NULL,
  recorded_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (attempt_id),
  UNIQUE KEY uq_attempt_number (payment_id, attempt_number),
  CONSTRAINT fk_attempt_payment
    FOREIGN KEY (payment_id) REFERENCES payments(payment_id)
) ENGINE = InnoDB;

INSERT INTO wallets (wallet_id, owner_id, balance_minor)
VALUES (101, 501, 100000), (102, 502, 50000);` },
        { type: "paragraph", text: "`CHECK` constraints are enforced in current MySQL 8.0 releases. A constraint is a final guard, not a concurrency-control strategy by itself: an application should still make a conditional debit and handle a zero-row result." },
        { type: "code", language: "sql", title: "verify-engine.sql", code: `SELECT TABLE_NAME, ENGINE
FROM information_schema.tables
WHERE table_schema = DATABASE()
  AND table_name IN ('wallets', 'payments', 'payment_attempts');

SHOW CREATE TABLE wallets;` },
      ],
    },
    {
      title: "Transaction boundaries and autocommit",
      blocks: [
        { type: "paragraph", text: "With autocommit enabled, each successful statement that is not inside an explicit transaction commits as its own transaction. A debit followed by a credit is therefore not a transfer unless both statements share one explicit boundary." },
        { type: "code", language: "sql", title: "transaction-basics.sql", code: `SELECT @@autocommit;
SELECT @@session.transaction_isolation;

START TRANSACTION;
UPDATE wallets
SET balance_minor = balance_minor - 1200
WHERE wallet_id = 101;
UPDATE wallets
SET balance_minor = balance_minor + 1200
WHERE wallet_id = 102;
COMMIT;

-- A deliberate failure before COMMIT should lead to ROLLBACK.
START TRANSACTION;
UPDATE wallets
SET balance_minor = balance_minor - 900
WHERE wallet_id = 101;
ROLLBACK;

SELECT wallet_id, balance_minor
FROM wallets
WHERE wallet_id IN (101, 102)
ORDER BY wallet_id;` },
        { type: "table", headers: ["Statement", "Effect"], rows: [
          ["START TRANSACTION", "Begins an explicit transaction on this connection"],
          ["COMMIT", "Makes this transaction's changes committed and visible"],
          ["ROLLBACK", "Discards this transaction's uncommitted changes"],
          ["SET autocommit = 0", "Changes session behavior; subsequent work may remain open"],
          ["DDL such as CREATE TABLE", "Many DDL statements cause an implicit commit"],
        ] },
        { type: "callout", tone: "warning", title: "Do not leave sessions open", text: "An uncommitted transaction can retain row and range locks, keep old row versions needed by its read view, and block other work. Commit or roll back explicitly, including during errors and connection cleanup." },
      ],
    },
    {
      title: "ACID as observable behavior",
      blocks: [
        { type: "table", headers: ["Property", "Practical meaning", "A useful test"], rows: [
          ["Atomicity", "The transfer's debit and credit take effect together or neither does.", "Inject a failure between the two updates and verify rollback."],
          ["Consistency", "A committed state satisfies schema and business invariants.", "Check balance, ledger totals, unique keys, and state transitions."],
          ["Isolation", "Concurrent transactions follow the configured visibility and locking rules.", "Run two sessions with controlled pauses and record observations."],
          ["Durability", "A successful commit is recoverable after a crash under the configured durability settings.", "Understand server and storage settings; do not infer durability from a client response alone."],
        ] },
        { type: "paragraph", text: "ACID is not a promise that every transaction is serializable, that every read locks rows, or that a committed transaction automatically reaches an external service. Each property has a concrete scope and configuration." },
        { type: "paragraph", text: "For example, the database can atomically insert a payment row and debit a wallet. It cannot roll back a card-network authorization that happened after the database commit. That is a distributed workflow problem rather than a missing SQL isolation level." },
      ],
    },
    {
      title: "InnoDB transaction internals at a glance",
      blocks: [
        { type: "paragraph", text: "InnoDB modifies pages in the buffer pool and records enough information in its logging structures to recover or roll back. The data page is not necessarily written to its final tablespace location at the instant a SQL statement finishes." },
        { type: "diagram", caption: "Simplified write path", text: `SQL statement
     |
     v
InnoDB buffer-pool page ---- changed row / index entry
     |                                  |
     |                                  +--> undo record (old version,
     |                                       rollback and MVCC reconstruction)
     |
     +--> redo log record (replay the page change after a crash)
                       |
                       v
             commit acknowledgement
                       |
                       v
     background flushing writes dirty data pages later

The exact flush and fsync timing depends on configuration.` },
        { type: "table", headers: ["Structure", "Primary role", "Not the same as"], rows: [
          ["Undo log", "Rollback and older row-version reconstruction", "A backup or permanent audit trail"],
          ["Redo log", "Crash recovery by replaying logged changes", "The SQL binary log used for replication"],
          ["Read view", "Decides whether a transaction may see a version", "A copied database snapshot"],
          ["Buffer pool", "Caches pages and holds modifications in memory", "The durable on-disk database"],
          ["Doublewrite mechanism", "Protects against torn page writes", "A second transaction log"],
        ] },
      ],
    },
    {
      title: "MVCC: multiple versions, one logical row",
      blocks: [
        { type: "paragraph", text: "Multi-Version Concurrency Control lets a consistent reader reconstruct a version that was visible to it without making every ordinary reader wait for a writer. InnoDB does not generally keep a full historical copy of each table row for each transaction." },
        { type: "paragraph", text: "A clustered-index record carries hidden transaction metadata, including the transaction identifier that last modified it and a pointer into undo information. If the current version is too new for a read view, InnoDB follows the undo chain to an older version that is visible." },
        { type: "diagram", caption: "Version reconstruction (conceptual)", text: `clustered-index record
  trx_id = 840
  balance_minor = 9400
  roll_pointer -----------------------------+
                                             |
                                             v
                                   undo version from trx 817
                                   balance_minor = 10000
                                             |
                                             v
                                   undo version from trx 790
                                   balance_minor = 12000

Read view created before trx 840 committed:
  reject version 840 -> inspect undo version 817 -> return 10000

This is a conceptual view of a version chain, not a literal SQL-visible table.` },
        { type: "callout", tone: "note", title: "MVCC is not lock-free", text: "A plain consistent SELECT can often avoid waiting on a row writer, but it still needs metadata and index access. Writes, locking reads, foreign-key checks, unique checks, and some DDL can wait for locks." },
      ],
    },
    {
      title: "Undo records and rollback",
      blocks: [
        { type: "paragraph", text: "Before an update replaces a row version, InnoDB records undo information needed to restore the prior value. If the transaction rolls back, undo is applied to reverse its changes. If a reader needs an older committed version, undo records can be traversed to reconstruct it." },
        { type: "code", language: "sql", title: "undo-observation.sql", code: `START TRANSACTION;
UPDATE wallets
SET balance_minor = balance_minor - 700
WHERE wallet_id = 101;

-- The current transaction sees its own write.
SELECT balance_minor
FROM wallets
WHERE wallet_id = 101;

-- In a second session, a plain consistent read normally sees
-- the prior committed version, not this uncommitted value.
ROLLBACK;

-- The original committed value is visible again.
SELECT balance_minor
FROM wallets
WHERE wallet_id = 101;` },
        { type: "paragraph", text: "Undo is not a substitute for application history. Purge can eventually remove obsolete versions once no active read view needs them. If a transaction stays open for a long time, purge may be unable to discard versions, increasing the history list and storage work." },
        { type: "callout", tone: "warning", title: "Long snapshots have a cost", text: "A long-running consistent read can retain old row versions even if it is read-only. Keep report transactions bounded, fetch in controlled pages when appropriate, and avoid leaving an idle transaction open in a connection pool." },
      ],
    },
    {
      title: "Redo, checkpoints, and crash recovery",
      blocks: [
        { type: "paragraph", text: "Redo is a write-ahead log for page changes. In simplified terms, recovery replays redo records needed to bring data pages forward after an unexpected shutdown. Undo is then used where necessary to roll back incomplete transactions. The server can acknowledge a commit before every modified data page has been flushed to its final data file." },
        { type: "table", headers: ["Term", "Meaning"], rows: [
          ["Write-ahead logging", "Log the page change before the corresponding dirty page is considered safely persisted."],
          ["Checkpoint", "A recovery progress boundary related to flushed page changes and log reuse."],
          ["Dirty page", "A buffer-pool page modified but not yet flushed to its data file."],
          ["Crash recovery", "Reconcile redo and undo state after an unclean server stop."],
          ["innodb_flush_log_at_trx_commit", "Controls important redo-log flush behavior at commit; durability also depends on storage and OS behavior."],
        ] },
        { type: "callout", tone: "note", title: "Redo is not the binary log", text: "InnoDB redo supports local crash recovery. The binary log records logical changes for replication and point-in-time recovery. They serve related but distinct purposes and have separate configuration and retention concerns." },
        { type: "paragraph", text: "Production durability is a system property. Review InnoDB settings, binary-log synchronization, filesystem behavior, virtualized storage guarantees, and recovery procedures together; a SQL COMMIT alone does not explain the complete failure model." },
      ],
    },
    {
      title: "Read views and visibility",
      blocks: [
        { type: "paragraph", text: "A read view is a visibility decision used by a consistent read. Conceptually, it tracks transaction identifiers that were active when the view was created and boundaries for transactions that are too old or too new to be visible. The exact internal fields are implementation details; the essential question is whether the version's creating transaction was committed and visible at the relevant snapshot." },
        { type: "table", headers: ["Version state", "Consistent-read visibility"], rows: [
          ["Committed before the read view", "Eligible to be visible, subject to the view's snapshot rules"],
          ["Created by the reading transaction", "Visible to that transaction (read your own writes)"],
          ["Uncommitted in another transaction", "Not visible at READ COMMITTED or stronger"],
          ["Committed after a REPEATABLE READ snapshot was established", "Not visible to later consistent reads using that same snapshot"],
          ["Committed before a later READ COMMITTED statement", "May be visible to that statement's fresh read view"],
        ] },
        { type: "paragraph", text: "A read view is not necessarily created at START TRANSACTION. With InnoDB REPEATABLE READ, the consistent snapshot is ordinarily established by the first consistent read, unless an explicit WITH CONSISTENT SNAPSHOT request is used under supported conditions. This distinction matters when a transaction waits before its first SELECT." },
        { type: "callout", tone: "warning", title: "Do not infer visibility from BEGIN time", text: "When a lab depends on exactly which commit is visible, note whether a snapshot has already been established. Start the transaction, issue the first plain SELECT, and only then coordinate the second session." },
      ],
    },
    {
      title: "Consistent reads versus current reads",
      blocks: [
        { type: "table", headers: ["Operation", "Conceptual read mode", "Typical use"], rows: [
          ["Plain SELECT", "Consistent read from an MVCC view", "Read a stable snapshot without taking row locks"],
          ["SELECT ... FOR UPDATE", "Locking/current read", "Read rows that the transaction intends to modify"],
          ["SELECT ... FOR SHARE", "Locking/current read with shared locks", "Protect a row while checking a condition"],
          ["UPDATE or DELETE", "Current version plus write locks", "Change matching rows"],
        ] },
        { type: "paragraph", text: "A locking read is not simply a plain SELECT with an added lock around the same old snapshot. It uses current data and obtains locks needed for the requested operation. Mixing a consistent read and a later current read in one transaction can therefore produce observations that appear inconsistent unless the read modes are understood." },
        { type: "code", language: "sql", title: "two-read-modes.sql", code: `START TRANSACTION;

-- Consistent read: uses the transaction's read view.
SELECT balance_minor
FROM wallets
WHERE wallet_id = 101;

-- Locking read: reads current data and locks the matched row.
SELECT balance_minor
FROM wallets
WHERE wallet_id = 101
FOR UPDATE;

COMMIT;` },
        { type: "callout", tone: "tip", title: "Choose the read intentionally", text: "If the next step is a read-modify-write decision, use an atomic conditional UPDATE or a locking read. A snapshot SELECT by itself does not reserve the row or guarantee that the value will remain unchanged." },
      ],
    },
    {
      title: "Isolation levels: the contract and its limits",
      blocks: [
        { type: "paragraph", text: "An isolation level defines visibility and concurrency behavior for a transaction. The names come from a general SQL model, but the implementation details of InnoDB matter: a plain SELECT, a locking read, and a DML statement can have different visibility rules inside the same transaction." },
        { type: "table", headers: ["Level", "Plain consistent read", "Typical anomaly exposure", "InnoDB behavior to remember"], rows: [
          ["READ UNCOMMITTED", "May see uncommitted versions", "Dirty, non-repeatable, phantom-like observations", "Rarely appropriate; write operations still use locks."],
          ["READ COMMITTED", "New committed view for each consistent-read statement", "Non-repeatable reads and phantoms", "Gap locking is reduced for ordinary searches; exceptions remain."],
          ["REPEATABLE READ", "Transaction snapshot reused after established", "Snapshot anomalies; write skew can still exist", "Default in MySQL; locking range reads commonly use next-key locks."],
          ["SERIALIZABLE", "More restrictive; plain reads can become locking reads", "Reduced by serialization or aborts", "Can reduce concurrency and increase waits; do not enable casually."],
        ] },
        { type: "paragraph", text: "Textbook anomaly tables summarize a model; they do not prove that an application invariant is safe. For each invariant, identify the exact SQL operations, predicates, indexes, lock modes, and isolation level, then test a concurrent schedule." },
        { type: "code", language: "sql", title: "inspect-isolation.sql", code: `SELECT @@global.transaction_isolation;
SELECT @@session.transaction_isolation;
SELECT @@autocommit;

-- The next transaction only; run before START TRANSACTION.
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
START TRANSACTION;
SELECT @@session.transaction_isolation;
COMMIT;

-- Change this connection's default for future transactions.
SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ;` },
        { type: "callout", tone: "warning", title: "Set isolation before beginning", text: "SET TRANSACTION without SESSION applies to the next transaction and must be issued at the correct point. SET SESSION changes a connection setting that may persist when a pooled connection is reused. Restore or configure it deliberately." },
      ],
    },
    {
      title: "READ UNCOMMITTED",
      blocks: [
        { type: "paragraph", text: "READ UNCOMMITTED permits a consistent reader to observe values written by a transaction that has not committed. If that writer later rolls back, the reader has consumed a value that never became committed state: a dirty read." },
        { type: "code", language: "sql", title: "read-uncommitted-setup.sql", code: `-- Run once in session A.
SET SESSION TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;
START TRANSACTION;
SELECT balance_minor FROM wallets WHERE wallet_id = 101;
-- Keep this transaction open while session B makes an update.` },
        { type: "code", language: "sql", title: "read-uncommitted-writer.sql", code: `-- Session B.
START TRANSACTION;
UPDATE wallets
SET balance_minor = balance_minor + 50000
WHERE wallet_id = 101;
-- Do not commit yet. Session A may observe the uncommitted value.` },
        { type: "code", language: "sql", title: "read-uncommitted-observer.sql", code: `-- Back in session A.
SELECT balance_minor FROM wallets WHERE wallet_id = 101;
-- At READ UNCOMMITTED, an uncommitted version may be visible.
COMMIT;

-- In session B, prove that the observed value never committed.
ROLLBACK;` },
        { type: "paragraph", text: "The exact behavior of locking statements remains governed by locks and current data; READ UNCOMMITTED does not mean writes ignore all locking. It is also not a reliable way to obtain a fast, consistent approximate report. Prefer a deliberate reporting design, replicas, summaries, or bounded READ COMMITTED reads." },
      ],
    },
    {
      title: "READ COMMITTED",
      blocks: [
        { type: "paragraph", text: "At READ COMMITTED, each consistent-read statement gets a fresh view of transactions committed before that statement's view is made. Two identical plain SELECT statements in one transaction can therefore return different committed values." },
        { type: "code", language: "sql", title: "read-committed-session-a.sql", code: `SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;
START TRANSACTION;

SELECT balance_minor
FROM wallets
WHERE wallet_id = 101;
-- Record the first committed value.

-- Pause here. Run session B and commit its update.

SELECT balance_minor
FROM wallets
WHERE wallet_id = 101;
-- This statement can see the newly committed value.

COMMIT;` },
        { type: "code", language: "sql", title: "read-committed-session-b.sql", code: `START TRANSACTION;
UPDATE wallets
SET balance_minor = balance_minor + 100
WHERE wallet_id = 101;
COMMIT;` },
        { type: "table", headers: ["Property", "READ COMMITTED consequence"], rows: [
          ["Repeated plain reads", "May see a different version on each statement"],
          ["Dirty reads", "Prevented"],
          ["Range locks", "Gap locks are generally not taken for searches and index scans, except for checks such as foreign-key and duplicate-key validation."],
          ["Read-modify-write", "Still needs an atomic update, lock, or version predicate"],
        ] },
        { type: "paragraph", text: "READ COMMITTED can be a sensible choice when statement-level freshness is useful and reduced gap locking helps concurrency. It is not a blanket performance fix: workload behavior, replication mode, lock waits, and the correctness requirements still need measurement." },
      ],
    },
    {
      title: "REPEATABLE READ and snapshot reuse",
      blocks: [
        { type: "paragraph", text: "REPEATABLE READ is the default InnoDB isolation level in a standard MySQL installation. Once a transaction's consistent-read view has been established, subsequent plain SELECT statements generally reuse that view and continue to see the same committed versions." },
        { type: "code", language: "sql", title: "repeatable-read-session-a.sql", code: `SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ;
START TRANSACTION;

-- This first consistent read establishes the snapshot.
SELECT balance_minor
FROM wallets
WHERE wallet_id = 101;

-- Pause. Session B updates and commits the same row.

SELECT balance_minor
FROM wallets
WHERE wallet_id = 101;
-- The second plain SELECT sees the same snapshot value.

COMMIT;

-- A new transaction gets a new view.
START TRANSACTION;
SELECT balance_minor
FROM wallets
WHERE wallet_id = 101;
COMMIT;` },
        { type: "paragraph", text: "A transaction sees its own changes. If it updates a row after the snapshot was established, a later read by that transaction reflects its write even though other transactions' later commits remain outside the snapshot." },
        { type: "callout", tone: "note", title: "Snapshot consistency is not serializability", text: "A stable view makes repeated reads predictable, but it does not prevent every write skew or read-then-write race. When a business rule depends on concurrent writers, use explicit coordination or a database constraint." },
      ],
    },
    {
      title: "SERIALIZABLE",
      blocks: [
        { type: "paragraph", text: "SERIALIZABLE asks the database to prevent outcomes that cannot be explained by some serial ordering of transactions. In InnoDB, this often means adding shared locks to reads when autocommit is disabled, which can make otherwise ordinary reads participate in blocking." },
        { type: "code", language: "sql", title: "serializable-inspection.sql", code: `SET SESSION TRANSACTION ISOLATION LEVEL SERIALIZABLE;
START TRANSACTION;

-- In an explicit transaction this read may take shared locks
-- that conflict with an update by another session.
SELECT balance_minor
FROM wallets
WHERE wallet_id = 101;

COMMIT;

-- Restore the usual default for the rest of the lab.
SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ;` },
        { type: "list", items: [
          "Use SERIALIZABLE when its stronger contract is justified by a simple, measured workload.",
          "Expect more lock waits, deadlocks, and retries when concurrent transactions touch the same data.",
          "Check the actual session isolation rather than assuming a framework or connection pool default.",
          "Do not replace a missing unique constraint with a global SERIALIZABLE setting without testing.",
          "A serialization failure is a normal outcome to handle, not necessarily a server malfunction.",
        ] },
        { type: "paragraph", text: "InnoDB's REPEATABLE READ plus specific locking reads or constraints is often a more precise way to enforce an invariant than elevating every transaction to SERIALIZABLE." },
      ],
    },
    {
      title: "Dirty reads",
      blocks: [
        { type: "paragraph", text: "Schedule: transaction A writes an uncommitted value; transaction B reads it; A rolls back. B has read a value that never became committed. READ COMMITTED, REPEATABLE READ, and SERIALIZABLE prevent this for ordinary consistent reads." },
        { type: "table", headers: ["Time", "Session A", "Session B"], rows: [
          ["1", "BEGIN; update balance from 1000 to 2000", "—"],
          ["2", "Uncommitted update remains open", "BEGIN; SELECT balance"],
          ["3", "ROLLBACK", "Has already used the value 2000"],
          ["Outcome", "Committed balance is 1000", "B made a decision using a value that vanished"],
        ] },
        { type: "paragraph", text: "A downstream action makes this more than a display inconsistency: B could send a notification, calculate a payout, or commit another row based on the dirty value. A database rollback cannot retract that external action." },
      ],
    },
    {
      title: "Non-repeatable reads",
      blocks: [
        { type: "paragraph", text: "A non-repeatable read occurs when one transaction reads one row twice and sees a different committed value because another transaction changed and committed that row between reads." },
        { type: "table", headers: ["Step", "Session A at READ COMMITTED", "Session B"], rows: [
          ["1", "BEGIN; SELECT balance -> 1000", "—"],
          ["2", "Pause", "BEGIN; UPDATE balance = 1200; COMMIT"],
          ["3", "SELECT balance -> 1200", "Committed new value"],
          ["4", "COMMIT", "—"],
        ] },
        { type: "paragraph", text: "The change is not necessarily a bug. READ COMMITTED intentionally allows fresh committed data on each statement. If the application needs a stable report, use a transaction snapshot; if it needs to make a safe update, a stable snapshot alone is not enough." },
        { type: "callout", tone: "tip", title: "Do not keep a transaction open for the user", text: "Never begin a database transaction while rendering a form and leave it open while a person reviews the page. Store the value or version and validate it with a conditional update when the user submits." },
      ],
    },
    {
      title: "Phantom rows",
      blocks: [
        { type: "paragraph", text: "A phantom is a row newly matching a predicate when the predicate is evaluated again. For instance, a transaction counts queued jobs for a tenant, another transaction inserts a matching job, and the first transaction repeats the count." },
        { type: "code", language: "sql", title: "phantom-consistent-read.sql", code: `SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ;
START TRANSACTION;

SELECT COUNT(*) AS queued
FROM payments
WHERE status = 'NEW';
-- Establishes a consistent-read view.

-- Session B inserts a NEW payment and commits.

SELECT COUNT(*) AS queued
FROM payments
WHERE status = 'NEW';
-- Plain consistent reads reuse the same snapshot.

COMMIT;` },
        { type: "paragraph", text: "At REPEATABLE READ, the ordinary consistent reads above do not suddenly include the committed insert. A locking range read is different: next-key locking can protect the scanned index interval and block inserts into the protected range." },
        { type: "callout", tone: "note", title: "A phantom is about the predicate result", text: "A row moving into or out of a predicate because an indexed column changed can be just as important as a brand-new insert. Reason about the full predicate and its index range, not only an INSERT statement." },
      ],
    },
    {
      title: "Lost updates",
      blocks: [
        { type: "paragraph", text: "A lost update is a read-modify-write race. Two sessions read the same value, calculate a replacement independently, and then one replacement overwrites the other's work." },
        { type: "diagram", caption: "Application-side overwrite", text: `Initial balance: 1000

Session A reads 1000             Session B reads 1000
      |                                  |
calculates 1000 - 100 = 900      calculates 1000 + 300 = 1300
      |                                  |
UPDATE balance = 900             UPDATE balance = 1300
      +------------- later write wins ---+

Final value 1300 has lost A's debit; intended value was 1200.` },
        { type: "paragraph", text: "The unsafe pattern is usually a plain SELECT in application code followed later by UPDATE balance = ?. Isolation level names do not make a stale application-calculated replacement safe. Serialize the read and decision with a lock, or move the calculation into one conditional SQL statement." },
      ],
    },
    {
      title: "Prevent lost updates with atomic SQL",
      blocks: [
        { type: "paragraph", text: "When a change is expressible as an arithmetic operation and a predicate, let the database calculate and validate it in one UPDATE. Concurrent executions serialize through the row's write lock; the second statement evaluates against the current row rather than overwriting a value calculated from an old application read." },
        { type: "code", language: "sql", title: "atomic-debit.sql", code: `UPDATE wallets
SET balance_minor = balance_minor - 1200,
    version = version + 1
WHERE wallet_id = 101
  AND balance_minor >= 1200;

-- Inspect the affected-row count in the client.
-- 1: the debit was applied.
-- 0: the wallet is missing or funds were insufficient.
-- Keep the debit and payment-state change in one transaction.` },
        { type: "code", language: "sql", title: "atomic-increment.sql", code: `UPDATE wallets
SET balance_minor = balance_minor + 500,
    version = version + 1
WHERE wallet_id = 101;

-- The update itself avoids an application-side
-- read-then-overwrite race for a simple increment.` },
        { type: "paragraph", text: "Check affected rows using the driver semantics you have configured. In JDBC, executeUpdate returns the affected-row count for this statement. Do not ignore zero: it is often a domain-level conflict that must stop the transaction." },
      ],
    },
    {
      title: "Write skew and cross-row invariants",
      blocks: [
        { type: "paragraph", text: "Write skew is a different anomaly: two transactions read overlapping state, each updates a different row, and their combined result violates a rule even though neither overwrote the other's row. Snapshot isolation can allow this because the writes do not conflict at the row level." },
        { type: "paragraph", text: "Imagine a support rota rule that at least one of two on-call engineers must remain active. Each transaction reads both rows and sees two active engineers. Transaction A disables engineer 1; transaction B disables engineer 2. Because they update different rows, both can commit under a snapshot-based scheme, leaving nobody on call." },
        { type: "table", headers: ["Transaction A", "Transaction B"], rows: [
          ["Read active_count = 2", "Read active_count = 2"],
          ["Set engineer 1 inactive", "Set engineer 2 inactive"],
          ["Commit", "Commit"],
          ["Final invariant: active_count >= 1 is false", "No single-row lost update occurred"],
        ] },
        { type: "paragraph", text: "Possible defenses include locking a shared guard row, updating a materialized counter conditionally, using a schema design that makes the invariant enforceable with a constraint, or executing a serializable transaction and retrying an abort. A plain SELECT followed by writes to unrelated rows is not a coordination mechanism." },
      ],
    },
    {
      title: "Read skew across related rows",
      blocks: [
        { type: "paragraph", text: "Read skew occurs when a transaction observes related values from different committed moments. Suppose a transfer moves 500 from wallet A to wallet B. A report reads A before the transfer commits and B after it commits; its combined total is temporarily off by 500 even though every committed database state preserves the total." },
        { type: "table", headers: ["Moment", "Wallet A", "Wallet B", "Total"], rows: [
          ["Before transfer", "5000", "1000", "6000"],
          ["Report reads A", "5000 observed", "—", "—"],
          ["Transfer commits", "4500", "1500", "6000"],
          ["Report reads B", "—", "1500 observed", "6500 combined observation"],
        ] },
        { type: "paragraph", text: "A single REPEATABLE READ snapshot can give a coherent view across ordinary consistent reads in one transaction. At READ COMMITTED, each statement can use a fresh view. If the report requires a point-in-time aggregate, explicitly choose a snapshot strategy and keep the transaction reasonably short." },
      ],
    },
    {
      title: "Choose a defense for the invariant",
      blocks: [
        { type: "table", headers: ["Need", "Preferred first option", "Escalation"], rows: [
          ["Increment or decrement one value", "Atomic UPDATE expression", "Locking read for complex decision logic"],
          ["Prevent debit below zero", "Conditional UPDATE with balance predicate", "CHECK constraint as final defense"],
          ["Exactly one row for a business key", "UNIQUE constraint", "Handle duplicate-key conflict idempotently"],
          ["One transition from QUEUED to RUNNING", "Conditional UPDATE and affected-row check", "SELECT ... FOR UPDATE if more work is needed"],
          ["Invariant spans multiple rows", "Constraint-friendly schema or shared guard row", "SERIALIZABLE with whole-transaction retry"],
          ["Detect stale user edits", "Version column in WHERE predicate", "Return a conflict and ask the user to reload"],
        ] },
        { type: "paragraph", text: "Start with the narrowest mechanism that encodes the invariant. A database constraint protects against every code path, while a lock only coordinates transactions that follow the same locking protocol. A good design often combines both." },
      ],
    },
    {
      title: "SELECT FOR UPDATE",
      blocks: [
        { type: "paragraph", text: "`SELECT ... FOR UPDATE` reads the current matching rows and takes exclusive locks that prevent conflicting updates, deletes, and locking reads until the transaction ends. It is useful when application logic must inspect a row and then decide how to change that same row." },
        { type: "code", language: "sql", title: "reserve-with-lock.sql", code: `START TRANSACTION;

SELECT balance_minor
FROM wallets
WHERE wallet_id = 101
FOR UPDATE;

-- Application validates the current amount while this row is locked.
UPDATE wallets
SET balance_minor = balance_minor - 1200,
    version = version + 1
WHERE wallet_id = 101
  AND balance_minor >= 1200;

-- If the update affects zero rows, roll back and report conflict.
COMMIT;` },
        { type: "list", items: [
          "The statement must run inside a transaction whose connection stays open.",
          "The lock is held until COMMIT or ROLLBACK, not merely until the SELECT returns.",
          "Lock as few rows as possible and do not call a remote service while holding them.",
          "Use a selective indexed predicate so the locking read has a narrow search range.",
          "Prefer a single conditional UPDATE when no application-side decision is needed.",
        ] },
      ],
    },
    {
      title: "SELECT FOR SHARE",
      blocks: [
        { type: "paragraph", text: "`SELECT ... FOR SHARE` takes shared locks on matching current rows. Multiple transactions can generally hold compatible shared locks, while a writer that needs an exclusive lock waits. It is suitable when a transaction must verify a row remains stable while it performs related work." },
        { type: "code", language: "sql", title: "verify-plan.sql", code: `START TRANSACTION;

SELECT plan_id, enabled, monthly_limit
FROM customer_plans
WHERE customer_id = 501
FOR SHARE;

-- Validate the current plan and write a related usage row.
-- Another transaction cannot change the locked plan row
-- until this transaction ends.
INSERT INTO usage_events (customer_id, event_type)
VALUES (501, 'API_CALL');

COMMIT;` },
        { type: "callout", tone: "warning", title: "Shared locks can deadlock", text: "Two transactions may both obtain shared locks and then both attempt to upgrade to exclusive locks. If a reader intends to update a row, FOR UPDATE is usually clearer and avoids relying on lock upgrades." },
        { type: "paragraph", text: "Older MySQL syntax used LOCK IN SHARE MODE. Prefer FOR SHARE in current MySQL 8.0 code and confirm syntax support for the server version you deploy." },
      ],
    },
    {
      title: "Locking reads are current reads",
      blocks: [
        { type: "paragraph", text: "At REPEATABLE READ, a plain SELECT can continue to show an older snapshot, while SELECT ... FOR UPDATE sees the current row and waits for conflicting changes as needed. This is intentional: a locking read is used to coordinate a decision with writers, not to replay the original consistent snapshot." },
        { type: "code", language: "sql", title: "current-read-example.sql", code: `-- Session A establishes an old consistent snapshot.
START TRANSACTION;
SELECT balance_minor FROM wallets WHERE wallet_id = 101;

-- Session B changes the row and commits.

-- A plain SELECT may still show the old snapshot.
SELECT balance_minor FROM wallets WHERE wallet_id = 101;

-- A locking read asks for the current row and takes a lock.
SELECT balance_minor FROM wallets
WHERE wallet_id = 101
FOR UPDATE;

COMMIT;` },
        { type: "paragraph", text: "Do not combine a snapshot value and a current value in application calculations without an explicit rule for which value is authoritative. When you need the latest state for a write decision, make the locking read or conditional DML the source of truth." },
      ],
    },
    {
      title: "What rows does a locking read lock?",
      blocks: [
        { type: "paragraph", text: "The lock footprint depends on the access path, predicate, isolation level, index structure, and statement. An equality search on a unique index can often lock a single matching record. A range scan can take record and gap locks, particularly at REPEATABLE READ." },
        { type: "table", headers: ["Predicate and access path", "Typical lock scope to investigate"], rows: [
          ["Equality on a unique key that finds one row", "The matching record; no adjacent gap is generally required for that unique lookup."],
          ["Equality on a nonunique secondary index", "Matching index records and relevant clustered records; a range may be involved."],
          ["Range predicate on an index", "Scanned records and gaps may be protected by next-key locks at REPEATABLE READ."],
          ["No usable index", "A broad scan can lock far more records than expected and reduce concurrency."],
          ["Predicate after a filesort or post-filter", "The executor's access path still determines locks; the WHERE text alone is insufficient."],
        ] },
        { type: "callout", tone: "note", title: "Measure the real plan", text: "Use EXPLAIN to understand the index path, then observe locks under a controlled transaction. Do not promise that a query locks only the rows visible in its final result without checking the engine behavior." },
      ],
    },
    {
      title: "Record, gap, and next-key locks",
      blocks: [
        { type: "paragraph", text: "A record lock protects an index record. A gap lock protects the interval between index records from insertion. A next-key lock combines a record lock with the gap preceding that record. These are InnoDB index locks, not abstract locks on a SQL predicate." },
        { type: "diagram", caption: "Conceptual index range", text: `Index values:        10          20          30
                     |-----------|-----------|
                       gap 10-20   gap 20-30

Next-key lock on record 20 conceptually protects:
                     (10, 20]
                      gap + record

A range search may protect multiple intervals.
The exact boundaries depend on the index and search condition.` },
        { type: "paragraph", text: "At REPEATABLE READ, next-key locking helps prevent inserts that would create phantoms for locking range reads and DML searches. At READ COMMITTED, gap locking for ordinary searches is generally disabled, with important exceptions such as foreign-key and duplicate-key checking." },
        { type: "paragraph", text: "Do not infer a lock's range only from the displayed row. A predicate on a secondary index may also involve clustered-index records. Inspect the active locks and test inserts using the exact schema and query plan." },
      ],
    },
    {
      title: "Unique lookups versus range predicates",
      blocks: [
        { type: "paragraph", text: "A unique-index equality predicate is a useful way to make locking work precise. A range predicate has a broader semantic scope and may need to protect gaps. The index is therefore part of the concurrency design, not just a query-speed optimization." },
        { type: "code", language: "sql", title: "compare-lock-shapes.sql", code: `-- A unique point lookup.
SELECT wallet_id, balance_minor
FROM wallets
WHERE wallet_id = 101
FOR UPDATE;

-- A range scan: at REPEATABLE READ the engine may take
-- next-key locks over the scanned index interval.
SELECT payment_id, created_at
FROM payments
WHERE status = 'NEW'
  AND created_at >= '2026-12-01 00:00:00'
ORDER BY created_at, payment_id
FOR UPDATE;

EXPLAIN
SELECT payment_id
FROM payments
WHERE status = 'NEW'
  AND created_at >= '2026-12-01 00:00:00'
FOR UPDATE;` },
        { type: "paragraph", text: "The composite index `(status, created_at)` supports the sample range prefix, but rows with the same timestamp may still require a stable tie-breaker for ordering. Add indexes to support measured predicates, then recheck the lock footprint; an index can reduce scanned records and change which gaps are protected." },
      ],
    },
    {
      title: "Insert intention and unique checks",
      blocks: [
        { type: "paragraph", text: "InnoDB uses insert-intention locks as part of inserting into an index gap. These locks coordinate with gap and next-key locks; the exact conflict depends on the interval and transaction. A blocked insert may therefore be waiting on a range lock even though no existing row has the inserted key." },
        { type: "paragraph", text: "Unique-index validation and foreign-key validation can take locks that are not obvious from the application's SELECT statements. Two requests that insert the same idempotency key may contend on the unique index; one succeeds and the other receives a duplicate-key error after the first transaction commits." },
        { type: "code", language: "sql", title: "duplicate-request.sql", code: `START TRANSACTION;
INSERT INTO payments
  (owner_id, idempotency_key, amount_minor, status)
VALUES
  (501, 'client-request-abc', 1200, 'NEW');

-- The UNIQUE(owner_id, idempotency_key) constraint is the
-- final arbiter when two sessions race to create the same key.
COMMIT;` },
        { type: "callout", tone: "tip", title: "Treat uniqueness as a concurrency primitive", text: "Do not run SELECT to check that a key is unused and assume the following INSERT is safe. Let the unique constraint arbitrate the race, then handle the duplicate by loading the existing operation." },
      ],
    },
    {
      title: "Lock duration and transaction scope",
      blocks: [
        { type: "paragraph", text: "InnoDB normally holds transaction locks until the transaction commits or rolls back. Returning from a JDBC method that has not committed does not release locks. Neither does returning a result set, closing a statement, nor finishing an HTTP response if the transaction boundary is managed elsewhere." },
        { type: "list", items: [
          "Validate input and parse request data before opening the transaction when possible.",
          "Read, validate, and write only the rows needed for one atomic decision.",
          "Commit before making a remote API call, waiting on a queue, sleeping, or prompting a user.",
          "Avoid user-controlled loops inside a transaction; bound batch size and transaction duration.",
          "Monitor long-running transactions as well as slow individual SQL statements.",
          "Close or roll back transactions on every exceptional path.",
        ] },
        { type: "paragraph", text: "A transaction that touches one row but stays open for minutes can be more damaging than a transaction that briefly updates hundreds of rows. Duration increases the chance of lock contention and retains older versions needed by a consistent read view." },
      ],
    },
    {
      title: "Deadlocks are expected concurrency outcomes",
      blocks: [
        { type: "paragraph", text: "A deadlock exists when transactions form a cycle of waits. InnoDB detects the cycle and chooses a victim transaction to roll back so that the other transaction can proceed. The application must treat the victim's whole logical operation as uncommitted." },
        { type: "diagram", caption: "Two-row lock-order cycle", text: `Transaction A                 Transaction B
-------------                 -------------
lock wallet 101                lock wallet 102
request wallet 102             request wallet 101
waits for B                    waits for A
       \\                         /
        +------ deadlock -------+

InnoDB aborts one participant; the survivor can continue.` },
        { type: "paragraph", text: "Deadlocks can occur even when application code uses transactions correctly. Unique checks, foreign keys, secondary indexes, and multi-row updates can add lock dependencies beyond the obvious primary-key reads." },
        { type: "callout", tone: "note", title: "A deadlock is not a partial success", text: "When InnoDB selects a victim, its transaction is rolled back. Do not proceed as though earlier statements in that transaction committed; restart the complete operation from a clean transaction." },
      ],
    },
    {
      title: "Reduce deadlocks with a global lock order",
      blocks: [
        { type: "paragraph", text: "A consistent lock order reduces cycles. If every transfer locks the lower wallet ID first and the higher one second, opposite-direction transfers do not each acquire the other transaction's first lock." },
        { type: "code", language: "sql", title: "ordered-transfer.sql", code: `START TRANSACTION;

-- In application code, sort the two IDs first.
SELECT wallet_id, balance_minor
FROM wallets
WHERE wallet_id IN (101, 102)
ORDER BY wallet_id
FOR UPDATE;

-- Validate funds after both rows are locked.
UPDATE wallets
SET balance_minor = balance_minor - 500
WHERE wallet_id = 101
  AND balance_minor >= 500;

UPDATE wallets
SET balance_minor = balance_minor + 500
WHERE wallet_id = 102;

COMMIT;` },
        { type: "paragraph", text: "An ORDER BY in a locking SELECT is a useful expression of the intended order, but verify the actual plan and behavior for the query. For very strict control, lock rows one at a time in sorted key order and check each result. Keep the order consistent across every code path that touches the same resources." },
      ],
    },
    {
      title: "Diagnose a lock wait",
      blocks: [
        { type: "paragraph", text: "A lock wait is not the same as a deadlock. A waiting transaction is blocked by another transaction that may eventually commit. First identify the waiting session, the blocking session, the object and index involved, and how long each transaction has been open." },
        { type: "code", language: "sql", title: "performance-schema-locks.sql", code: `SELECT
  waiting_pid,
  waiting_query,
  blocking_pid,
  blocking_query,
  wait_age,
  locked_table,
  locked_index,
  waiting_lock_mode,
  blocking_lock_mode
FROM sys.innodb_lock_waits
ORDER BY wait_age_secs DESC;

-- If the sys view is unavailable, inspect the underlying
-- performance_schema.data_locks and data_lock_waits tables.
SELECT * FROM performance_schema.data_lock_waits;` },
        { type: "paragraph", text: "Column names available in sys views can vary across server versions. Query the view definition or inspect the current columns rather than copying a diagnostic query blindly. Avoid selecting sensitive SQL literals into broad logs." },
        { type: "paragraph", text: "The immediate mitigation may be to allow the blocker to finish, cancel a stuck request through an approved path, or reduce workload pressure. Killing a session without understanding its transaction can trigger rollback work and may make recovery slower." },
      ],
    },
    {
      title: "Deadlock diagnostics",
      blocks: [
        { type: "code", language: "sql", title: "deadlock-status.sql", code: `SHOW ENGINE INNODB STATUS\\G

-- For a short diagnostic window only:
SET GLOBAL innodb_print_all_deadlocks = ON;
-- Review the MySQL error log, then restore the setting
-- according to the operational runbook.
SET GLOBAL innodb_print_all_deadlocks = OFF;` },
        { type: "paragraph", text: "The latest deadlock section in SHOW ENGINE INNODB STATUS includes the transactions involved, their statements and lock requests, and which transaction was chosen as victim. Use this evidence to map the cycle back to application operations and index access paths." },
        { type: "list", items: [
          "Capture the deadlock time and affected request or job identifiers.",
          "Compare both transactions' statement order and the indexes they accessed.",
          "Look for inconsistent ordering, broad scans, foreign-key checks, and duplicate-key races.",
          "Correct the shared cause where possible rather than increasing a timeout.",
          "Keep retry telemetry so a rising deadlock rate is visible before users report failures.",
        ] },
      ],
    },
    {
      title: "Lock wait timeout and rollback scope",
      blocks: [
        { type: "paragraph", text: "A lock wait timeout means a statement waited longer than the configured limit. MySQL's behavior around rollback scope can depend on configuration such as innodb_rollback_on_timeout: by default, a timeout generally rolls back the waiting statement, while a deadlock normally rolls back the entire transaction." },
        { type: "callout", tone: "warning", title: "Do not continue blindly after a timeout", text: "The transaction may still be open and may still hold locks after a statement timeout. The safest application response is generally to roll back the transaction, discard its results, and retry the complete operation only if it is safe." },
        { type: "code", language: "sql", title: "timeout-session.sql", code: `SHOW VARIABLES LIKE 'innodb_lock_wait_timeout';
SHOW VARIABLES LIKE 'innodb_rollback_on_timeout';

START TRANSACTION;
-- Run a statement known to wait in the two-session lab.
-- On timeout, inspect transaction state in the client.
ROLLBACK;` },
        { type: "paragraph", text: "Increasing the timeout may only make requests wait longer and consume more connections. Diagnose who holds the lock, whether the transaction is unexpectedly long, and whether the predicate or index makes the lock footprint too broad." },
      ],
    },
    {
      title: "Retry the complete logical transaction",
      blocks: [
        { type: "paragraph", text: "A retry is safe only when the transaction's externally visible effects are either not yet performed or are idempotent. Roll back, start a new transaction, reread current state, and repeat the entire decision. Never retry just the statement that happened to fail if prior decisions depended on an earlier snapshot." },
        { type: "list", ordered: true, items: [
          "Classify the failure: deadlock, lock timeout, duplicate key, serialization conflict, or a permanent data error.",
          "Rollback the current transaction and release its locks.",
          "Apply a small bounded retry budget for transient concurrency errors only.",
          "Wait using capped exponential backoff with jitter to avoid synchronized retry bursts.",
          "Start a new transaction and reload every value used by the business decision.",
          "Return a conflict or failure once the retry budget is exhausted.",
          "Record attempts and terminal outcomes without logging secrets or payment credentials.",
        ] },
        { type: "paragraph", text: "A retry loop that reuses stale objects from the failed attempt can reintroduce the race. A retry loop around a non-idempotent external API can duplicate an action. Define the transaction function and its side-effect boundaries explicitly." },
      ],
    },
    {
      title: "Retry with bounded exponential backoff",
      blocks: [
        { type: "code", language: "java", title: "RetryPolicy.java", code: `int maxAttempts = 4;
long baseDelayMillis = 20;
long maxDelayMillis = 250;

for (int attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
        return transactionRunner.run(this::reservePayment);
    } catch (TransientDataAccessException ex) {
        if (attempt == maxAttempts) {
            throw ex;
        }

        long exponential = Math.min(
            maxDelayMillis,
            baseDelayMillis << (attempt - 1)
        );
        long jitter = ThreadLocalRandom.current()
            .nextLong(0, Math.max(1, exponential / 2));
        sleepWithoutHoldingAConnection(exponential + jitter);
    }
}

throw new IllegalStateException("unreachable");` },
        { type: "paragraph", text: "The example is intentionally schematic: map vendor error codes to a narrow retryable exception policy, preserve interruption, cap total elapsed time, and ensure transactionRunner starts a fresh transaction for each attempt. Do not catch every RuntimeException and retry it." },
      ],
    },
    {
      title: "Idempotency for retried requests",
      blocks: [
        { type: "paragraph", text: "A client may time out after the server commits but before the response reaches the client. The client cannot know whether the operation happened. An idempotency key lets the same logical request be recognized and return its existing result instead of creating a second payment." },
        { type: "code", language: "sql", title: "claim-idempotency-key.sql", code: `START TRANSACTION;

INSERT INTO payments
  (owner_id, idempotency_key, amount_minor, status)
VALUES
  (501, 'request-key-from-client', 1200, 'NEW');

-- The unique index arbitrates concurrent requests.
-- If this insert succeeds, reserve funds and persist the
-- operation's durable state before committing.

COMMIT;` },
        { type: "list", items: [
          "Scope the key to the authenticated customer or tenant.",
          "Persist enough request identity to detect key reuse with a different payload.",
          "Keep the key and resulting operation in the same transaction as the state change.",
          "On duplicate key, load and return the existing operation rather than repeating the debit.",
          "Retain keys for at least the documented client retry window.",
          "Use a separate provider idempotency key for external payment calls.",
        ] },
      ],
    },
    {
      title: "Optimistic concurrency with a version column",
      blocks: [
        { type: "paragraph", text: "Optimistic concurrency lets multiple readers proceed without holding a lock while they think. A writer includes the version it read in the UPDATE predicate and increments the version. Exactly one writer can succeed with that version; a zero-row result means the state changed or no row matched." },
        { type: "code", language: "sql", title: "compare-and-swap.sql", code: `-- Application read returned version = 7.
UPDATE payments
SET status = 'SETTLED',
    version = version + 1
WHERE payment_id = 4242
  AND status = 'RESERVED'
  AND version = 7;

-- One affected row: transition succeeded.
-- Zero affected rows: stale state, wrong status, or missing row.
-- Do not blindly retry with the old version.` },
        { type: "paragraph", text: "A version check is especially useful for web forms and state transitions where the application can return a conflict response. It does not replace a unique constraint, and it only protects fields covered by the same versioned row or transaction." },
      ],
    },
    {
      title: "FOR UPDATE SKIP LOCKED for work queues",
      blocks: [
        { type: "paragraph", text: "`SKIP LOCKED` lets a worker skip rows locked by another transaction instead of waiting. It is useful for independent jobs where any available item is acceptable, not for reads that must present a complete or consistent set." },
        { type: "code", language: "sql", title: "claim-job.sql", code: `START TRANSACTION;

SELECT payment_id
FROM payments
WHERE status = 'NEW'
ORDER BY created_at, payment_id
LIMIT 20
FOR UPDATE SKIP LOCKED;

-- Update only the selected IDs while their locks are held.
UPDATE payments
SET status = 'RESERVED'
WHERE payment_id IN (/* IDs returned above */)
  AND status = 'NEW';

COMMIT;` },
        { type: "paragraph", text: "The worker must commit its claim promptly. A crash before commit releases the locks and leaves the rows available to another worker; a crash after commit leaves durable claimed state that needs a lease, timeout, or recovery process. SKIP LOCKED can also produce starvation if some rows remain perpetually locked." },
        { type: "callout", tone: "warning", title: "Not a general consistency shortcut", text: "The result is intentionally incomplete because locked rows are omitted. Do not use SKIP LOCKED for a balance, report, or decision that assumes every matching row was returned." },
      ],
    },
    {
      title: "NOWAIT for fail-fast locking",
      blocks: [
        { type: "paragraph", text: "`NOWAIT` asks a locking read to fail immediately if it cannot acquire the requested lock, rather than waiting for the lock timeout. This can make a user-facing operation return a clear busy response instead of consuming a connection while queued." },
        { type: "code", language: "sql", title: "claim-nowait.sql", code: `START TRANSACTION;

SELECT payment_id, status
FROM payments
WHERE payment_id = 4242
FOR UPDATE NOWAIT;

-- If a conflicting lock exists, handle the error:
-- rollback this transaction and return a retryable conflict.
UPDATE payments
SET status = 'RESERVED'
WHERE payment_id = 4242;

COMMIT;` },
        { type: "paragraph", text: "NOWAIT changes waiting behavior, not correctness. The caller still needs to handle the lock-not-available error, roll back cleanly, and decide whether to retry or report a conflict. Confirm exact error behavior for your MySQL version and driver." },
      ],
    },
    {
      title: "Savepoints and partial rollback",
      blocks: [
        { type: "paragraph", text: "A savepoint lets a transaction roll back part of its work while keeping earlier work in the transaction. It does not commit anything, and locks acquired after the savepoint may or may not be released depending on lock and engine details; do not treat it as a nested independent transaction." },
        { type: "code", language: "sql", title: "savepoint-example.sql", code: `START TRANSACTION;

INSERT INTO payments
  (owner_id, idempotency_key, amount_minor, status)
VALUES (501, 'attempt-xyz', 1200, 'NEW');

SAVEPOINT before_optional_audit;
INSERT INTO payment_attempts
  (payment_id, attempt_number, outcome)
VALUES (LAST_INSERT_ID(), 1, 'STARTED');

-- If optional work should be undone:
ROLLBACK TO SAVEPOINT before_optional_audit;

-- The payment row still belongs to the open transaction.
-- Decide whether to continue and commit or roll everything back.
ROLLBACK;` },
        { type: "paragraph", text: "For most service methods, a full rollback and a clean retry is easier to reason about than partial recovery. A savepoint is useful when a specific sub-operation is optional and its effects are clearly isolated." },
      ],
    },
    {
      title: "Implicit commits and transaction surprises",
      blocks: [
        { type: "paragraph", text: "Several statements, especially DDL, can cause implicit commits. A migration or administrative command inside an apparent transaction may commit prior work even if later code issues ROLLBACK." },
        { type: "table", headers: ["Statement category", "Guidance"], rows: [
          ["CREATE / ALTER / DROP TABLE", "Run as a schema migration; do not assume normal rollback semantics."],
          ["SET TRANSACTION", "Issue at the correct time; distinguish next-transaction from session settings."],
          ["START TRANSACTION while one is open", "Can end the existing transaction; do not nest boundaries this way."],
          ["Temporary-table DDL", "Some operations have special behavior; verify exact engine/version semantics."],
          ["Stored procedure call", "Inspect statements it executes; hidden DDL or transaction control can surprise callers."],
        ] },
        { type: "paragraph", text: "Keep transaction ownership in one layer. A DAO that commits internally can break a service-level atomic operation, while a service that assumes a helper never changes autocommit can leak transaction state." },
      ],
    },
    {
      title: "Two-session lab: prepare the environment",
      blocks: [
        { type: "paragraph", text: "Use two independent MySQL client connections, not two tabs that share one connection. Label them Session A and Session B. Run the reset once while no other lab transaction is active, then follow each pause exactly." },
        { type: "code", language: "sql", title: "lab-setup.sql", code: `DROP TABLE IF EXISTS lab_values;
CREATE TABLE lab_values (
  id INT NOT NULL,
  label VARCHAR(40) NOT NULL,
  value_num INT NOT NULL,
  PRIMARY KEY (id),
  KEY ix_lab_label_value (label, value_num)
) ENGINE = InnoDB;

INSERT INTO lab_values (id, label, value_num)
VALUES (1, 'account', 100),
       (2, 'account', 200),
       (3, 'queue', 0);

SELECT CONNECTION_ID();
SELECT @@session.transaction_isolation, @@autocommit;` },
        { type: "list", items: [
          "Keep both sessions connected and note their connection IDs.",
          "Use explicit COMMIT or ROLLBACK for every open transaction.",
          "Run the statements in order and do not skip a pause until the other session has completed its step.",
          "Record observed values and whether a statement returned immediately, waited, or failed.",
          "Reset lab data between experiments so that a previous run cannot alter the next result.",
        ] },
      ],
    },
    {
      title: "Lab 1: dirty-read prevention",
      blocks: [
        { type: "paragraph", text: "This lab compares READ UNCOMMITTED with READ COMMITTED. The writer deliberately leaves a value uncommitted. Do not run this against a production table." },
        { type: "code", language: "sql", title: "lab-1-session-a.sql", code: `SET SESSION TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;
START TRANSACTION;
SELECT value_num FROM lab_values WHERE id = 1;
-- Note the committed starting value, 100.
-- Leave Session A open and switch to Session B.` },
        { type: "code", language: "sql", title: "lab-1-session-b.sql", code: `START TRANSACTION;
UPDATE lab_values
SET value_num = 999
WHERE id = 1;
-- Do not commit.

-- Switch to Session A and repeat:
-- SELECT value_num FROM lab_values WHERE id = 1;
-- At READ UNCOMMITTED, it may show the uncommitted 999.

ROLLBACK;` },
        { type: "paragraph", text: "After Session B rolls back, Session A can issue another SELECT and see the original value. Repeat with Session A set to READ COMMITTED; the uncommitted 999 should no longer be visible to its ordinary read." },
        { type: "callout", tone: "warning", title: "Clean up both sessions", text: "Finish Session A with COMMIT or ROLLBACK before changing its isolation level. A session setting change does not magically repair an already-open transaction." },
      ],
    },
    {
      title: "Lab 2: non-repeatable read at READ COMMITTED",
      blocks: [
        { type: "code", language: "sql", title: "lab-2-session-a.sql", code: `SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;
START TRANSACTION;

SELECT value_num FROM lab_values WHERE id = 1;
-- Session B changes and commits the row now.

SELECT value_num FROM lab_values WHERE id = 1;
-- The second statement sees the newer committed value.

COMMIT;` },
        { type: "code", language: "sql", title: "lab-2-session-b.sql", code: `START TRANSACTION;
UPDATE lab_values
SET value_num = value_num + 50
WHERE id = 1;
COMMIT;` },
        { type: "paragraph", text: "Repeat with REPEATABLE READ, making sure Session A performs its first plain SELECT before Session B commits. The second plain SELECT in A should continue to show its snapshot value. A new transaction in A sees the committed update." },
        { type: "paragraph", text: "This experiment demonstrates visibility, not protection of a later write. If A reads 150 and later writes an application-calculated replacement, B may still race unless the update is atomic, versioned, or protected by a locking read." },
      ],
    },
    {
      title: "Lab 3: consistent snapshot versus current read",
      blocks: [
        { type: "code", language: "sql", title: "lab-3-session-a.sql", code: `SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ;
START TRANSACTION;

SELECT value_num FROM lab_values WHERE id = 1;
-- This establishes A's consistent-read snapshot.

-- Session B updates and commits id = 1.

SELECT value_num FROM lab_values WHERE id = 1;
-- Plain SELECT: A's snapshot value.

SELECT value_num FROM lab_values
WHERE id = 1
FOR UPDATE;
-- Locking/current read: see the current committed row.

COMMIT;` },
        { type: "paragraph", text: "Observe the two different values from the same transaction. The first pair are consistent reads from a stable snapshot; FOR UPDATE reads current data and acquires a lock. Applications should not mix them accidentally in one calculation." },
        { type: "paragraph", text: "If Session B still has an uncommitted update when A requests FOR UPDATE, A may wait for B and then return the result determined by the final committed outcome. Complete B deliberately to observe the wait." },
      ],
    },
    {
      title: "Lab 4: a consistent read and a phantom",
      blocks: [
        { type: "code", language: "sql", title: "lab-4-session-a.sql", code: `SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ;
START TRANSACTION;

SELECT COUNT(*) AS account_rows
FROM lab_values
WHERE label = 'account';
-- Establish the snapshot.

-- Session B inserts a new matching row and commits.

SELECT COUNT(*) AS account_rows
FROM lab_values
WHERE label = 'account';
-- Plain consistent read still uses the original view.

COMMIT;` },
        { type: "code", language: "sql", title: "lab-4-session-b.sql", code: `INSERT INTO lab_values (id, label, value_num)
VALUES (4, 'account', 400);
COMMIT;` },
        { type: "paragraph", text: "Now repeat using a locking range read in Session A. Keep it open after the SELECT and try to insert another `account` row from Session B. At REPEATABLE READ, the relevant next-key locks can block the insertion. The exact range depends on the chosen index and scan plan." },
        { type: "callout", tone: "note", title: "Do not reset during the test", text: "Deleting or truncating the table while either session is active changes the lock experiment. Finish both transactions and reset between runs." },
      ],
    },
    {
      title: "Lab 5: show the gap-lock wait",
      blocks: [
        { type: "code", language: "sql", title: "lab-5-session-a.sql", code: `SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ;
START TRANSACTION;

SELECT id, label, value_num
FROM lab_values
WHERE label = 'account'
  AND value_num BETWEEN 100 AND 300
FOR UPDATE;

-- Keep A open. Check its active locks from an admin session
-- before trying the insert in Session B.
` },
        { type: "code", language: "sql", title: "lab-5-session-b.sql", code: `-- This insert matches the protected label/value range.
INSERT INTO lab_values (id, label, value_num)
VALUES (5, 'account', 250);
-- The insert may wait for A's range lock.

-- When A commits, B can proceed.
COMMIT;` },
        { type: "paragraph", text: "Repeat at READ COMMITTED. Ordinary search gap locks are generally not taken at this level, so the insert may proceed, but foreign-key and duplicate-key checking still have special locking behavior. Do not generalize from one index shape to every range query." },
        { type: "paragraph", text: "If the statement does not block as expected, inspect EXPLAIN, the index ordering, the isolation level, and the exact predicate. A meaningful lock lab is an experiment against a known plan, not an assumption based on the SQL text." },
      ],
    },
    {
      title: "Lab 6: reproduce an application lost update",
      blocks: [
        { type: "paragraph", text: "The next schedule models two service instances that read a value, calculate a replacement in application code, and later write that replacement. Use two distinct manually chosen values as if they were calculated from the same initial read." },
        { type: "code", language: "sql", title: "lab-6-session-a.sql", code: `START TRANSACTION;
SELECT value_num FROM lab_values WHERE id = 3;
-- Imagine application A reads 0 and calculates 10.
-- Leave the transaction open; a plain SELECT holds no row lock.

-- Wait for Session B to commit its independent replacement.

UPDATE lab_values
SET value_num = 10
WHERE id = 3;
COMMIT;` },
        { type: "code", language: "sql", title: "lab-6-session-b.sql", code: `START TRANSACTION;
SELECT value_num FROM lab_values WHERE id = 3;
-- Imagine application B reads 0 and calculates 20.
UPDATE lab_values
SET value_num = 20
WHERE id = 3;
COMMIT;

-- A later writes its stale replacement of 10.
-- The correct combined result, if these were increments,
-- would have been 30 rather than 10.` },
        { type: "paragraph", text: "The safer version is `UPDATE lab_values SET value_num = value_num + 10 WHERE id = 3`. For a conditional domain decision, use SELECT ... FOR UPDATE and keep the read and update in one short transaction, or use a version predicate." },
      ],
    },
    {
      title: "Lab 7: lost update with a version predicate",
      blocks: [
        { type: "code", language: "sql", title: "lab-7-version.sql", code: `ALTER TABLE lab_values
  ADD COLUMN version_num INT NOT NULL DEFAULT 0;

-- Both application sessions first read value_num = 100
-- and version_num = 0.

-- Session A wins:
UPDATE lab_values
SET value_num = 110,
    version_num = version_num + 1
WHERE id = 1
  AND version_num = 0;
-- Affected rows: 1.

-- Session B uses the stale version:
UPDATE lab_values
SET value_num = 120,
    version_num = version_num + 1
WHERE id = 1
  AND version_num = 0;
-- Affected rows: 0; return a conflict, do not overwrite A.` },
        { type: "paragraph", text: "For repeatable exercises, drop and recreate the lab table rather than rerunning ALTER TABLE. The migration statement can implicitly commit and is not part of the row-level concurrency experiment." },
      ],
    },
    {
      title: "Lab 8: observe a deadlock",
      blocks: [
        { type: "paragraph", text: "Only run this exercise in a disposable schema. Each session first locks a different row, then requests the row held by the other. InnoDB should detect the cycle and abort one transaction." },
        { type: "code", language: "sql", title: "lab-8-session-a.sql", code: `START TRANSACTION;
SELECT id FROM lab_values WHERE id = 1 FOR UPDATE;
-- Pause so Session B can lock id = 2.
SELECT id FROM lab_values WHERE id = 2 FOR UPDATE;
-- This waits and participates in the cycle.
ROLLBACK;` },
        { type: "code", language: "sql", title: "lab-8-session-b.sql", code: `START TRANSACTION;
SELECT id FROM lab_values WHERE id = 2 FOR UPDATE;
-- After A locks id = 1, request it:
SELECT id FROM lab_values WHERE id = 1 FOR UPDATE;
-- One session receives a deadlock error.
ROLLBACK;` },
        { type: "paragraph", text: "After the error, inspect SHOW ENGINE INNODB STATUS\\G. Then rewrite both transactions to lock ID 1 before ID 2. Repeat the test; consistent ordering should remove this particular cycle, though other lock dependencies may still exist in a real workload." },
      ],
    },
    {
      title: "Lab 9: inspect lock waits safely",
      blocks: [
        { type: "paragraph", text: "When one session is deliberately blocked, use a third observer connection with appropriate privileges. Diagnostic views expose operational details and may include query text, so follow access controls and avoid publishing raw output." },
        { type: "code", language: "sql", title: "lab-lock-inspection.sql", code: `SELECT
  requesting_thread_id,
  requesting_event_id,
  blocking_thread_id,
  blocking_event_id
FROM performance_schema.data_lock_waits;

SELECT
  ENGINE_TRANSACTION_ID,
  THREAD_ID,
  OBJECT_SCHEMA,
  OBJECT_NAME,
  INDEX_NAME,
  LOCK_TYPE,
  LOCK_MODE,
  LOCK_STATUS,
  LOCK_DATA
FROM performance_schema.data_locks
WHERE OBJECT_NAME = 'lab_values';` },
        { type: "paragraph", text: "Join the wait edges to data_locks and performance_schema threads/events to identify the statements. A permission error is expected for a minimally privileged user; request only the required observability privileges from the database administrator." },
        { type: "callout", tone: "warning", title: "End the lab promptly", text: "Once the lock details are captured, commit or roll back both sessions. An abandoned client can leave the blocker open and disrupt other learners using the same schema." },
      ],
    },
    {
      title: "SHOW ENGINE INNODB STATUS",
      blocks: [
        { type: "paragraph", text: "`SHOW ENGINE INNODB STATUS` provides a point-in-time diagnostic report with transaction, lock, semaphore, I/O, and buffer-pool details. The `LATEST DETECTED DEADLOCK` section is especially useful immediately after a deadlock." },
        { type: "code", language: "sql", title: "innodb-status.sql", code: `SHOW ENGINE INNODB STATUS\\G

-- Useful focused server counters (names vary by release).
SHOW GLOBAL STATUS LIKE 'Innodb_row_lock%';
SHOW GLOBAL STATUS LIKE 'Innodb_deadlocks';

-- Long-running and active transactions:
SELECT * FROM information_schema.innodb_trx;` },
        { type: "list", items: [
          "Read the transaction IDs and the SQL statements involved.",
          "Identify which index and record or range each transaction requested.",
          "Find the transaction chosen as the deadlock victim.",
          "Correlate the database timestamp with application request IDs and logs.",
          "Capture the evidence before another deadlock replaces the latest report.",
        ] },
        { type: "paragraph", text: "The report is not an immutable event archive. The latest deadlock entry can be replaced, and counters are cumulative since server start or reset. Export diagnostics through the approved monitoring system when trend analysis is required." },
      ],
    },
    {
      title: "Performance Schema and sys views",
      blocks: [
        { type: "paragraph", text: "Performance Schema exposes current lock structures and wait relationships. The sys schema adds operationally convenient views when installed and enabled. Prefer structured views for identifying current blockers; use the raw status report for contextual details." },
        { type: "code", language: "sql", title: "transaction-observation.sql", code: `SELECT
  trx_id,
  trx_state,
  trx_started,
  trx_wait_started,
  trx_mysql_thread_id,
  trx_query,
  trx_rows_locked,
  trx_rows_modified
FROM information_schema.innodb_trx
ORDER BY trx_started;

SELECT *
FROM sys.innodb_lock_waits
ORDER BY wait_age_secs DESC
LIMIT 20;` },
        { type: "paragraph", text: "A transaction with no current SQL text may still be open and holding locks; the application may have returned to a connection pool without ending it. Check transaction age and connection ownership, not only the current statement." },
        { type: "paragraph", text: "Production monitoring should alert on sustained lock waits, deadlock rates, long transaction age, and undo-history growth. A single occasional deadlock is often expected; an abrupt increase or repeated hot key is a capacity or design signal." },
      ],
    },
    {
      title: "Undo history and purge pressure",
      blocks: [
        { type: "paragraph", text: "InnoDB's purge process reclaims obsolete undo history only when no active read view could need those versions. Long-lived transactions can delay purge even if they make no writes, and a high update rate can grow undo history quickly while cleanup is pinned." },
        { type: "table", headers: ["Signal", "Possible explanation", "Next check"], rows: [
          ["History list length rising", "Old read view pins undo; or purge cannot keep up", "Find oldest open transaction and inspect update rate."],
          ["Large undo tablespaces", "Retained history or workload churn", "Review retention, purge progress, and transaction age."],
          ["Long consistent report", "Snapshot remains open during slow processing", "Page results or move analytics to a suitable read path."],
          ["High rollback work", "Large transaction failed or was killed", "Bound batch sizes and avoid indiscriminate KILL operations."],
        ] },
        { type: "paragraph", text: "Use the history-list value as a trend and correlate it with transaction age, purge activity, and write volume. A number in isolation is not proof of a leak; interpret it against the engine version and workload baseline." },
      ],
    },
    {
      title: "Transaction boundaries in JDBC",
      blocks: [
        { type: "paragraph", text: "With JDBC, a transaction belongs to one database connection. Obtain the connection, disable autocommit, execute the entire unit of work on that connection, and then commit or roll back before releasing it to the pool." },
        { type: "code", language: "java", title: "WalletTransferDao.java", code: `public void transfer(long fromId, long toId, long amount) throws SQLException {
    try (Connection connection = dataSource.getConnection()) {
        connection.setAutoCommit(false);
        try {
            debit(connection, fromId, amount);
            credit(connection, toId, amount);
            insertLedgerEntries(connection, fromId, toId, amount);
            connection.commit();
        } catch (SQLException | RuntimeException failure) {
            try {
                connection.rollback();
            } catch (SQLException rollbackFailure) {
                failure.addSuppressed(rollbackFailure);
            }
            throw failure;
        }
    }
}` },
        { type: "paragraph", text: "Production code should centralize connection lifecycle and transaction cleanup so that rollback failure does not hide the original error. Do not switch autocommit back on after a failed rollback: changing it can commit an open transaction. Close the connection and let the pool's documented cleanup/reset policy discard or repair it." },
      ],
    },
    {
      title: "JDBC prepared statements and affected rows",
      blocks: [
        { type: "code", language: "java", title: "WalletRepository.java", code: `private int debit(Connection connection, long walletId, long amount)
        throws SQLException {
    String sql = """
        UPDATE wallets
        SET balance_minor = balance_minor - ?,
            version = version + 1
        WHERE wallet_id = ?
          AND balance_minor >= ?
        """;

    try (PreparedStatement statement = connection.prepareStatement(sql)) {
        statement.setLong(1, amount);
        statement.setLong(2, walletId);
        statement.setLong(3, amount);
        return statement.executeUpdate();
    }
}

int changed = debit(connection, walletId, amount);
if (changed != 1) {
    throw new InsufficientFundsOrMissingWalletException();
}` },
        { type: "paragraph", text: "Parameter binding avoids SQL injection and prevents accidental formatting errors. Affected-row checks are part of the concurrency contract: zero rows can mean a missing wallet, insufficient funds, stale version, or a status precondition that no longer holds." },
      ],
    },
    {
      title: "JDBC isolation and read-only settings",
      blocks: [
        { type: "code", language: "java", title: "ReportRepository.java", code: `try (Connection connection = dataSource.getConnection()) {
    int originalIsolation = connection.getTransactionIsolation();
    boolean originalAutoCommit = connection.getAutoCommit();

    try {
        connection.setTransactionIsolation(
            Connection.TRANSACTION_READ_COMMITTED
        );
        connection.setAutoCommit(false);
        connection.setReadOnly(true);

        runBoundedReport(connection);
        connection.commit();
    } catch (SQLException | RuntimeException failure) {
        connection.rollback();
        throw failure;
    } finally {
        connection.setReadOnly(false);
        connection.setTransactionIsolation(originalIsolation);
        connection.setAutoCommit(originalAutoCommit);
    }
}` },
        { type: "paragraph", text: "Set connection characteristics before beginning the transaction and restore pool-managed state. A read-only hint may be enforced or merely advisory depending on driver and database behavior. Do not keep a report transaction open while serializing a huge result to a slow client." },
      ],
    },
    {
      title: "Classify JDBC concurrency failures",
      blocks: [
        { type: "paragraph", text: "A JDBC SQLException includes a SQLState, vendor error code, and chained exceptions. MySQL deadlock and lock-timeout errors have vendor-specific codes; drivers and frameworks may wrap them. Centralize classification rather than parsing message text." },
        { type: "code", language: "java", title: "MysqlConcurrencyErrors.java", code: `static boolean isRetryableConcurrencyFailure(SQLException error) {
    for (SQLException current = error;
         current != null;
         current = current.getNextException()) {
        int code = current.getErrorCode();
        String state = current.getSQLState();

        // MySQL: 1213 deadlock; 1205 lock wait timeout.
        // Verify mappings for the Connector/J version in use.
        if (code == 1213 || code == 1205) {
            return true;
        }
        if ("40001".equals(state)) {
            return true;
        }
    }
    return false;
}` },
        { type: "callout", tone: "warning", title: "Keep retries narrow", text: "A duplicate-key error may be an expected idempotency outcome, but it is not automatically a transient failure. Data-integrity errors, syntax errors, and invalid state transitions should not be retried blindly." },
      ],
    },
    {
      title: "Retry outside the JDBC transaction",
      blocks: [
        { type: "paragraph", text: "A retry must start with a clean connection state and a fresh transaction. If a method loops internally but the transaction manager still considers the original transaction active, each iteration may reuse the same failed transaction and snapshot." },
        { type: "code", language: "java", title: "TransferService.java", code: `public void transferWithRetry(long from, long to, long amount) {
    for (int attempt = 1; attempt <= 4; attempt++) {
        try {
            transactionTemplate.execute(status -> {
                transferOnce(from, to, amount);
                return null;
            });
            return;
        } catch (TransientDataAccessException failure) {
            if (attempt == 4) {
                throw failure;
            }
            sleepWithBoundedJitter(attempt);
        }
    }
}` },
        { type: "paragraph", text: "This structure is schematic and depends on the transaction manager's propagation behavior. The retry loop surrounds the transactional callback, so each attempt can obtain a new transaction. Keep the retry budget and total request deadline aligned." },
      ],
    },
    {
      title: "Spring declarative transactions",
      blocks: [
        { type: "paragraph", text: "Spring's `@Transactional` commonly starts or joins a transaction through a proxy and a configured transaction manager. The annotated method is a boundary only when the call passes through that proxy and uses the expected transaction manager and data source." },
        { type: "code", language: "java", title: "PaymentService.java", code: `@Service
public class PaymentService {
    private final WalletRepository wallets;
    private final PaymentRepository payments;

    @Transactional
    public PaymentId reserve(long ownerId, String requestKey, long amount) {
        Payment payment = payments.createNew(ownerId, requestKey, amount);
        int changed = wallets.debitIfSufficient(ownerId, amount);
        if (changed != 1) {
            throw new InsufficientFundsException();
        }
        payments.markReserved(payment.id());
        return payment.id();
    }
}` },
        { type: "paragraph", text: "The insert, conditional debit, and state transition should use the same transaction manager and database transaction. If any failure must undo all three writes, make sure it causes rollback under Spring's configured rollback rules." },
      ],
    },
    {
      title: "Spring rollback rules",
      blocks: [
        { type: "paragraph", text: "By default, Spring rolls back for unchecked exceptions and Errors; checked exceptions do not necessarily trigger rollback unless configured. If a checked exception represents a failed business operation, configure rollback explicitly or convert it into an appropriate runtime exception." },
        { type: "code", language: "java", title: "RollbackRules.java", code: `@Transactional(rollbackFor = PaymentRejectedException.class)
public Receipt reserveAndRecord(Request request)
        throws PaymentRejectedException {
    Payment payment = paymentRepository.insert(request);
    walletRepository.debit(payment.ownerId(), payment.amount());

    if (!providerPolicyAllows(payment)) {
        throw new PaymentRejectedException();
    }

    return receiptRepository.insertFor(payment);
}` },
        { type: "callout", tone: "warning", title: "Do not swallow a rollback trigger", text: "Catching an exception inside the transactional method and returning normally usually tells the interceptor the method succeeded. If the transaction must roll back, rethrow the failure or mark the transaction rollback-only deliberately." },
        { type: "paragraph", text: "Keep rollback rules explicit for checked exceptions and verify them with an integration test that checks committed database state after the method throws." },
      ],
    },
    {
      title: "Spring proxy and self-invocation pitfalls",
      blocks: [
        { type: "paragraph", text: "In proxy-based transaction management, calling an annotated method from another method on the same object typically bypasses the proxy. The annotation is present, but that internal call may not open the transaction the developer expected." },
        { type: "code", language: "java", title: "SelfInvocationExample.java", code: `@Service
public class ImportService {
    public void importBatch(List<Row> rows) {
        for (Row row : rows) {
            // Same-instance call: proxy advice may be bypassed.
            saveOne(row);
        }
    }

    @Transactional
    public void saveOne(Row row) {
        repository.insert(row);
    }
}` },
        { type: "paragraph", text: "Prefer placing a transactional unit of work on a method invoked through a Spring-managed collaborator, or use TransactionTemplate where explicit demarcation is clearer. Also verify method visibility and proxy configuration for the Spring version and proxy mode used." },
      ],
    },
    {
      title: "Propagation: REQUIRED and REQUIRES_NEW",
      blocks: [
        { type: "table", headers: ["Propagation", "Usual meaning", "Risk to examine"], rows: [
          ["REQUIRED", "Join an existing transaction or create one", "An inner method may mark the shared transaction rollback-only."],
          ["REQUIRES_NEW", "Suspend the outer transaction and start an independent one", "Inner commit survives outer rollback; consumes another connection."],
          ["NESTED", "Use a savepoint when supported by the manager", "Not every transaction manager or resource supports it."],
          ["SUPPORTS", "Join if present; otherwise run without a transaction", "The method may have different locking behavior by caller."],
        ] },
        { type: "paragraph", text: "REQUIRES_NEW is not a convenient way to make part of an operation 'more transactional'. It can commit an audit or outbox row even when the main business operation later fails, and it may need an additional pool connection while the outer transaction holds one." },
        { type: "paragraph", text: "Keep propagation choices in the design review: name what must commit together, what may commit independently, and what happens when the outer operation fails." },
      ],
    },
    {
      title: "Isolation settings in Spring",
      blocks: [
        { type: "code", language: "java", title: "IsolationChoice.java", code: `@Transactional(isolation = Isolation.READ_COMMITTED)
public ReportPage loadReport(PageRequest page) {
    return repository.loadPage(page);
}

@Transactional(isolation = Isolation.REPEATABLE_READ)
public TransferReceipt transfer(TransferRequest request) {
    return transferRepository.applyAtomically(request);
}` },
        { type: "paragraph", text: "An isolation annotation generally matters when a new transaction is actually started. If the method joins an existing transaction, the existing transaction's isolation usually governs; validate the transaction manager's behavior and logs. A connection pool can also retain session settings if they are changed outside the manager." },
        { type: "list", items: [
          "Use the database default unless the feature needs a documented different level.",
          "Set isolation at a transaction boundary that actually starts a transaction.",
          "Test both standalone calls and calls nested under another transactional service.",
          "Inspect the session isolation in an integration test against the deployed MySQL version.",
          "Avoid changing session variables in arbitrary repository methods.",
        ] },
      ],
    },
    {
      title: "Spring retry must wrap transaction advice",
      blocks: [
        { type: "paragraph", text: "A retry interceptor placed inside transaction advice can repeatedly invoke work in one transaction. For deadlock retries, the desired order is usually: retry interceptor starts an attempt, transaction interceptor begins a fresh transaction, work runs, then the transaction commits or rolls back before the next retry." },
        { type: "diagram", caption: "Desired retry nesting", text: `retry boundary
  attempt 1
    begin transaction
      execute whole business operation
    rollback after deadlock / commit after success
  backoff outside the transaction
  attempt 2
    begin a new transaction
      reload state and execute again
    rollback or commit` },
        { type: "paragraph", text: "Annotation ordering can be configuration-dependent. A separate retrying facade that calls a separate transactional bean, or a retry loop around TransactionTemplate, makes the lifecycle more explicit and easier to test." },
      ],
    },
    {
      title: "Keep remote calls outside database locks",
      blocks: [
        { type: "paragraph", text: "An HTTP call can take hundreds of milliseconds or time out for minutes. Holding a row lock during that call ties up database concurrency to external network latency and can create long lock chains." },
        { type: "diagram", caption: "Unsafe and safer boundaries", text: `Unsafe:
  begin DB transaction
  lock wallet row
  call external payment provider
  wait / retry / timeout
  update payment row
  commit

Safer workflow:
  short DB transaction: reserve funds + persist payment + outbox
  commit and release locks
  worker calls provider with provider idempotency key
  short DB transaction: record outcome and settle / release funds` },
        { type: "paragraph", text: "The safer workflow is not one giant atomic transaction; it is an explicit state machine. Model intermediate states, retries, timeouts, reconciliation, and compensating actions so that a crash at any step is recoverable." },
      ],
    },
    {
      title: "Transactional outbox",
      blocks: [
        { type: "paragraph", text: "A transactional outbox records the intent to perform an external action in the same database transaction as the business change. A separate worker delivers the message at least once; consumers or providers must make processing idempotent." },
        { type: "code", language: "sql", title: "outbox-schema.sql", code: `CREATE TABLE outbox_events (
  event_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  aggregate_type VARCHAR(40) NOT NULL,
  aggregate_id BIGINT UNSIGNED NOT NULL,
  event_type VARCHAR(80) NOT NULL,
  payload JSON NOT NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  published_at TIMESTAMP(6) NULL,
  PRIMARY KEY (event_id),
  KEY ix_outbox_pending (published_at, event_id)
) ENGINE = InnoDB;

-- Insert the payment state and the outbox event
-- within the same transaction.` },
        { type: "paragraph", text: "The outbox avoids the dual-write failure where the database commits but message publication fails, or the message publishes but the database rolls back. It does not provide exactly-once delivery; deduplicate by event ID or idempotency key." },
      ],
    },
    {
      title: "After-commit events are not durable delivery",
      blocks: [
        { type: "paragraph", text: "A Spring after-commit callback can prevent a message from being published before the transaction commits. However, the process can crash after commit but before the callback runs, so an in-memory callback is not a durable queue." },
        { type: "list", items: [
          "Use an after-commit callback for best-effort local effects such as cache invalidation when a missed callback can be repaired.",
          "Use a transactional outbox when losing an event between commit and publish is unacceptable.",
          "Use idempotent consumers because workers may deliver the same event more than once.",
          "Do not start a slow network call in the callback while the original request thread is still occupied.",
          "Make event payloads versioned and avoid publishing secrets or unnecessary personal data.",
        ] },
        { type: "paragraph", text: "A transaction annotation does not make a broker publish or HTTP request part of the MySQL commit. Distributed transactions require a separate protocol and operational trade-offs; most services use an outbox or saga instead." },
      ],
    },
    {
      title: "End-to-end wallet transfer",
      blocks: [
        { type: "paragraph", text: "A transfer changes two wallets and creates a ledger record. All database writes belong to one transaction. Validate the amount before beginning, lock wallets in a stable order, check the debit, update both rows, and insert a uniquely identified ledger event." },
        { type: "code", language: "sql", title: "transfer-transaction.sql", code: `START TRANSACTION;

-- Acquire locks in deterministic wallet_id order.
SELECT wallet_id, balance_minor
FROM wallets
WHERE wallet_id IN (101, 102)
ORDER BY wallet_id
FOR UPDATE;

-- Application verifies source exists and has enough funds.
UPDATE wallets
SET balance_minor = balance_minor - 1200,
    version = version + 1
WHERE wallet_id = 101
  AND balance_minor >= 1200;

-- If the previous UPDATE affected zero rows: ROLLBACK.
UPDATE wallets
SET balance_minor = balance_minor + 1200,
    version = version + 1
WHERE wallet_id = 102;

-- Insert a transfer row with a unique request key here.
-- Insert debit and credit ledger entries here.

COMMIT;` },
        { type: "paragraph", text: "Check that both wallet rows exist and that the debit affected one row before committing. A failure at any point must roll back both balance changes and all ledger rows. The ledger should record stable transfer IDs so that retries cannot insert duplicate entries." },
      ],
    },
    {
      title: "State transitions as conditional updates",
      blocks: [
        { type: "paragraph", text: "A state transition should state both its expected old state and its new state in one conditional UPDATE. This is a compare-and-swap operation: only a transaction that finds the allowed current state succeeds." },
        { type: "code", language: "sql", title: "payment-transition.sql", code: `START TRANSACTION;

UPDATE payments
SET status = 'SETTLED'
WHERE payment_id = 4242
  AND status = 'RESERVED';

-- Require exactly one affected row.
-- 0 rows means already settled, failed, missing,
-- or changed concurrently; inspect idempotently.

INSERT INTO payment_attempts
  (payment_id, attempt_number, outcome)
VALUES (4242, 1, 'SUCCESS');

COMMIT;` },
        { type: "paragraph", text: "The transition and its audit row must share the same transaction. If a duplicate request repeats the transition, do not manufacture another attempt record; return the persisted outcome or use a unique operation identifier to deduplicate it." },
      ],
    },
    {
      title: "Payment reservation with a unique request",
      blocks: [
        { type: "paragraph", text: "The idempotency key and funds reservation should be coordinated in one transaction. If two requests race with the same key, the unique index selects one winner. The loser must load the winner's durable result and must not run a second debit." },
        { type: "code", language: "sql", title: "reserve-payment.sql", code: `START TRANSACTION;

INSERT INTO payments
  (owner_id, idempotency_key, amount_minor, status)
VALUES
  (501, 'req-7f6a', 1200, 'NEW');

-- Save the generated payment_id.

UPDATE wallets
SET balance_minor = balance_minor - 1200,
    version = version + 1
WHERE owner_id = 501
  AND balance_minor >= 1200;

-- If 0 rows changed, ROLLBACK and return insufficient funds.

UPDATE payments
SET status = 'RESERVED'
WHERE payment_id = ? AND status = 'NEW';

-- Insert outbox event and commit.
COMMIT;` },
        { type: "paragraph", text: "A duplicate-key error on the first insert is not the same as insufficient funds. Handle the duplicate as an idempotent replay, validate that the key's payload matches the original request, and return the existing payment state." },
      ],
    },
    {
      title: "Release a reservation after failure",
      blocks: [
        { type: "paragraph", text: "A compensation is another explicit state transition, not an informal reversal based on stale application state. Release the reserved amount only if the payment is still in the state that owns that reservation." },
        { type: "code", language: "sql", title: "release-reservation.sql", code: `START TRANSACTION;

UPDATE payments
SET status = 'FAILED'
WHERE payment_id = 4242
  AND status = 'RESERVED';

-- Only continue if the transition changed one row.
UPDATE wallets
SET balance_minor = balance_minor + 1200,
    version = version + 1
WHERE owner_id = 501;

INSERT INTO payment_attempts
  (payment_id, attempt_number, outcome)
VALUES (4242, 2, 'PROVIDER_FAILED');

COMMIT;` },
        { type: "paragraph", text: "In a real schema, make the amount and wallet identity derive from the persisted payment rather than trusting a retry request to resupply them. A unique compensation record or conditional payment transition prevents duplicate releases." },
      ],
    },
    {
      title: "Avoid check-then-act races",
      blocks: [
        { type: "paragraph", text: "A check-then-act bug occurs when an application first asks whether a condition is true, then performs an action later without protecting the interval. Another transaction can change the state between those statements." },
        { type: "table", headers: ["Unsafe sequence", "Safer equivalent"], rows: [
          ["SELECT balance; if enough, UPDATE balance = calculated value", "UPDATE ... SET balance = balance - ? WHERE balance >= ?; check affected rows"],
          ["SELECT key; if absent, INSERT", "Insert under a UNIQUE constraint; handle duplicate key"],
          ["SELECT status; if QUEUED, then update", "UPDATE ... WHERE status = 'QUEUED'; require one affected row"],
          ["SELECT count; if below capacity, insert", "Lock a guard/counter row or use a serializable design and retry"],
          ["Read form version; overwrite later", "UPDATE with version in WHERE; return conflict on zero rows"],
        ] },
        { type: "paragraph", text: "A transaction groups statements atomically but does not automatically make a check and a later action indivisible relative to every other transaction. The mechanism must either lock the relevant predicate/state, encode it as an atomic condition, or let a constraint arbitrate." },
      ],
    },
    {
      title: "Constraint design strengthens transaction logic",
      blocks: [
        { type: "paragraph", text: "Constraints are enforced by the database for every writer, including batch jobs and maintenance scripts. They are often the strongest way to protect local invariants, but constraints cannot express every cross-row rule." },
        { type: "table", headers: ["Invariant", "Constraint or index"], rows: [
          ["One payment per customer request key", "UNIQUE(owner_id, idempotency_key)"],
          ["Positive amount", "CHECK(amount_minor > 0)"],
          ["Every attempt belongs to a payment", "FOREIGN KEY(payment_id)"],
          ["One attempt number per payment", "UNIQUE(payment_id, attempt_number)"],
          ["Status belongs to a supported set", "CHECK(status IN (...)) or a normalized reference design"],
        ] },
        { type: "paragraph", text: "A constraint failure aborts the statement, and applications must translate it into a domain result where appropriate. Avoid catching a duplicate error and continuing without verifying which unique constraint failed." },
      ],
    },
    {
      title: "Index design is concurrency design",
      blocks: [
        { type: "paragraph", text: "An index changes the records and gaps an engine scans to find rows. A selective index can narrow a locking read and shorten lock duration. A missing or poorly ordered index can cause a broad scan, more locks, longer waits, and deadlocks." },
        { type: "code", language: "sql", title: "queue-index.sql", code: `-- Candidate index for queue selection:
CREATE INDEX ix_payment_queue
ON payments (status, created_at, payment_id);

EXPLAIN
SELECT payment_id
FROM payments
WHERE status = 'NEW'
ORDER BY created_at, payment_id
LIMIT 20
FOR UPDATE SKIP LOCKED;

-- Confirm the chosen access path in the deployed version.
-- Add indexes through a reviewed migration, not ad hoc in prod.` },
        { type: "paragraph", text: "An index that speeds a scan can also add write overhead and alter lock behavior. Test the actual query plan, cardinality, hot-key contention, and index maintenance cost under representative load." },
      ],
    },
    {
      title: "Hot rows and contention",
      blocks: [
        { type: "paragraph", text: "A single wallet, counter, inventory row, or queue head can become a serialization point. Increasing connection-pool size does not remove a hot-row lock; it may only increase the number of sessions waiting behind it." },
        { type: "list", items: [
          "Measure lock wait age and identify the repeated object, index, and key.",
          "Keep the critical transaction small and remove remote calls from its path.",
          "Replace a read-modify-write with one atomic statement where possible.",
          "Shard a counter or redesign aggregation if strict single-row ordering is unnecessary.",
          "Use bounded queue claims and multiple workers without broad scans.",
          "Keep the correctness invariant intact when changing the data model.",
        ] },
        { type: "paragraph", text: "A distributed lock or cache-based mutex is not automatically safer than InnoDB row locks. It introduces lease expiry, clock, and failure-mode questions while the database still needs to enforce its own durable invariants." },
      ],
    },
    {
      title: "Batch writes and transaction sizing",
      blocks: [
        { type: "paragraph", text: "A batch in one transaction is all-or-nothing, but very large batches hold locks and undo longer and create larger rollback work. Batching too small, on the other hand, may break the required all-or-nothing property." },
        { type: "table", headers: ["Batch strategy", "Trade-off"], rows: [
          ["One transaction for the entire import", "Atomic import, but large lock footprint and rollback cost."],
          ["Commit every fixed number of rows", "Bounded transactions, but partial progress must be resumable."],
          ["Stage then validate and swap", "Separates ingestion from publication, but needs staging and cleanup."],
          ["Idempotent chunk key", "Supports retries, but requires durable progress tracking."],
        ] },
        { type: "paragraph", text: "Choose chunk size with measured row width, indexes, lock contention, undo volume, and recovery time. Record a batch ID and checkpoint committed chunks so an interrupted job can resume without duplicating effects." },
      ],
    },
    {
      title: "Read-only snapshots and reporting",
      blocks: [
        { type: "paragraph", text: "A report that needs a consistent view across multiple queries can use a read-only transaction and a stable snapshot. A long report still retains old versions and can affect purge, so keep its lifetime bounded and consider a replica or analytical store for heavy scans." },
        { type: "code", language: "sql", title: "consistent-report.sql", code: `SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;
START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY;

SELECT COUNT(*) FROM payments WHERE status = 'SETTLED';
SELECT SUM(amount_minor) FROM payments WHERE status = 'SETTLED';
SELECT status, COUNT(*) FROM payments GROUP BY status;

COMMIT;` },
        { type: "paragraph", text: "A consistent snapshot makes these queries agree on a point-in-time view, but a very large result can keep the transaction open during client processing. Materialize a report result or page work in a design that does not require one multi-hour snapshot." },
      ],
    },
    {
      title: "Pagination inside a transaction",
      blocks: [
        { type: "paragraph", text: "Offset pagination repeatedly scans and can become expensive for large offsets. If every page must represent one snapshot, a transaction can hold that view, but doing so across user think time or a slow export is usually undesirable." },
        { type: "code", language: "sql", title: "keyset-pagination.sql", code: `SELECT payment_id, created_at, amount_minor
FROM payments
WHERE status = 'SETTLED'
  AND (created_at, payment_id) > (?, ?)
ORDER BY created_at, payment_id
LIMIT 500;

-- Store the last (created_at, payment_id) as the cursor.
-- Use a composite index that supports the predicate and order.` },
        { type: "paragraph", text: "Keyset pagination improves traversal efficiency and gives a stable cursor order, but pages queried in separate transactions can still observe updates or inserts between requests. Decide whether the export needs snapshot semantics or merely resumable traversal." },
      ],
    },
    {
      title: "Transaction and connection-pool lifecycle",
      blocks: [
        { type: "paragraph", text: "A connection pool reuses physical database connections. Session variables, autocommit, isolation, read-only flags, temporary tables, and open transaction state can therefore leak between borrowers if lifecycle cleanup is incomplete." },
        { type: "list", items: [
          "Let the framework transaction manager own the connection when using declarative transactions.",
          "Do not retain a Connection or JDBC statement in a singleton field.",
          "Always close resources and finish the transaction before returning a connection.",
          "Avoid manual SET SESSION changes unless cleanup and pool reset behavior are defined.",
          "Monitor active, idle, waiting, and timeout connections alongside database lock waits.",
          "Size the pool to the database's sustainable concurrency, not the number of application threads.",
        ] },
        { type: "paragraph", text: "A large pool can overload InnoDB with runnable transactions and amplify hot-row contention. Tune pool size using end-to-end throughput and latency, not merely by eliminating application-side wait queues." },
      ],
    },
    {
      title: "Test concurrency with independent connections",
      blocks: [
        { type: "paragraph", text: "A concurrency test must use separate physical connections and coordinate them with barriers or latches. Two threads sharing one connection do not model two independent transactions." },
        { type: "list", ordered: true, items: [
          "Create a disposable InnoDB schema with deterministic starting rows.",
          "Open two independent connections and set isolation explicitly.",
          "Coordinate the exact interleaving with barriers rather than sleeps.",
          "Assert both returned outcomes and the final committed database state.",
          "Repeat the schedule enough times to catch timing-sensitive defects.",
          "Roll back or reset data in a finally block so tests remain isolated.",
          "Run the test against the same MySQL major version used in production.",
        ] },
        { type: "paragraph", text: "Unit tests with a mocked repository can validate application branching, but they cannot prove InnoDB lock behavior. Keep a smaller integration suite for deadlocks, conditional updates, duplicate keys, and isolation-specific visibility." },
      ],
    },
    {
      title: "JDBC concurrency test outline",
      blocks: [
        { type: "code", language: "java", title: "TwoConnectionTest.java", code: `try (Connection a = dataSource.getConnection();
     Connection b = dataSource.getConnection()) {
    assertNotSame(a, b);
    a.setTransactionIsolation(Connection.TRANSACTION_REPEATABLE_READ);
    b.setTransactionIsolation(Connection.TRANSACTION_REPEATABLE_READ);
    a.setAutoCommit(false);
    b.setAutoCommit(false);

    CountDownLatch aRead = new CountDownLatch(1);
    CountDownLatch bCommitted = new CountDownLatch(1);

    // Thread A reads and signals aRead, then waits for bCommitted.
    // Thread B waits for aRead, updates and commits, then signals.
    // Thread A repeats its plain SELECT and checks snapshot behavior.

    a.rollback();
    b.rollback();
}` },
        { type: "paragraph", text: "Use futures with timeouts so a failed assertion cannot leave a worker blocked forever. Ensure each thread owns its connection and capture exceptions from both tasks. An explicit test timeout is not a substitute for transaction cleanup." },
      ],
    },
    {
      title: "Spring transactional integration tests",
      blocks: [
        { type: "paragraph", text: "Spring test methods annotated @Transactional are often rolled back after the test. That is convenient for isolation, but it can hide behavior that depends on a transaction committing before another connection reads it." },
        { type: "list", items: [
          "Use separate transaction managers or TransactionTemplate callbacks for each concurrent participant.",
          "Commit the writer explicitly before asserting visibility from the other connection.",
          "Do not assume the test framework's thread-bound transaction is shared across executor threads.",
          "Use the actual MySQL engine for lock and isolation tests rather than an in-memory substitute.",
          "Add a test for rollback rules and another for duplicate idempotency-key behavior.",
          "Verify that a retry creates a new transaction and reloads current state.",
        ] },
        { type: "callout", tone: "note", title: "Test the boundary, not the annotation", text: "An annotation alone does not prove that the method was called through a Spring proxy, that the correct transaction manager was used, or that a checked exception rolls back." },
      ],
    },
    {
      title: "Explicit consistent snapshots",
      blocks: [
        { type: "paragraph", text: "`START TRANSACTION WITH CONSISTENT SNAPSHOT` asks InnoDB to establish a consistent read view at transaction start where supported by the isolation level. It is useful when a lab or report must define the snapshot before another session is allowed to commit." },
        { type: "code", language: "sql", title: "snapshot-at-begin.sql", code: `SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ;
START TRANSACTION WITH CONSISTENT SNAPSHOT;

-- This transaction's consistent view is established now.
SELECT COUNT(*) FROM payments;

-- Session B can make later commits; plain consistent reads
-- in this transaction continue using this view.

COMMIT;` },
        { type: "paragraph", text: "This syntax does not lock every row and does not make later locking reads use the same historical version. It also does not replace transaction cleanup or justify keeping the snapshot open for an unbounded export." },
      ],
    },
    {
      title: "DML is not a snapshot-only operation",
      blocks: [
        { type: "paragraph", text: "At REPEATABLE READ, a plain SELECT can use an older transaction snapshot while UPDATE, DELETE, and locking reads operate on current rows and acquire locks. This split avoids overwriting changes based solely on a stale read, but the application can still send a stale replacement value." },
        { type: "code", language: "sql", title: "dml-current-row.sql", code: `START TRANSACTION;

-- Snapshot read may return an earlier committed value.
SELECT value_num FROM lab_values WHERE id = 1;

-- If another transaction changes the row, this UPDATE
-- waits as needed and operates on the current row version.
UPDATE lab_values
SET value_num = value_num + 1
WHERE id = 1;

COMMIT;` },
        { type: "paragraph", text: "The arithmetic expression preserves the concurrent increment. Replacing it with `SET value_num = 101` based on a snapshot read can overwrite the other transaction's change. Make the intended operation explicit in SQL." },
      ],
    },
    {
      title: "Isolation configuration checklist",
      blocks: [
        { type: "code", language: "sql", title: "isolation-check.sql", code: `SELECT VERSION();
SELECT @@global.transaction_isolation;
SELECT @@session.transaction_isolation;
SELECT @@autocommit;
SHOW VARIABLES LIKE 'innodb_flush_log_at_trx_commit';
SHOW VARIABLES LIKE 'innodb_lock_wait_timeout';

-- Inspect the active transaction and its start time.
SELECT trx_id, trx_state, trx_started, trx_query
FROM information_schema.innodb_trx;` },
        { type: "paragraph", text: "On older MySQL versions, the isolation variable may be exposed under a legacy name. Prefer the name documented for the installed release. Query session and global values separately: the global default is not proof of what a pooled connection currently uses." },
        { type: "list", items: [
          "Capture server version and engine for every table in the transaction.",
          "Inspect connection-pool reset behavior after isolation or autocommit changes.",
          "Verify the transaction manager and data source used by the service.",
          "Check the actual execution plan for every locking query.",
          "Confirm durability and binary-log settings against recovery objectives.",
        ] },
      ],
    },
    {
      title: "Error outcomes and application decisions",
      blocks: [
        { type: "table", headers: ["Database outcome", "Transaction response", "Application response"], rows: [
          ["Deadlock victim", "InnoDB rolls back the victim transaction", "Retry whole operation within a bounded policy."],
          ["Lock wait timeout", "Statement or transaction rollback behavior depends on settings", "Rollback explicitly; retry only after classification."],
          ["Duplicate idempotency key", "Insert fails on unique index", "Load existing operation and verify request identity."],
          ["Conditional update affects zero rows", "No row changed by that predicate", "Return insufficient-funds, stale-state, or not-found result."],
          ["Constraint violation", "Failing statement is rejected", "Treat as invariant or validation failure; do not retry blindly."],
          ["Connection lost during commit", "Client may not know whether commit succeeded", "Resolve by idempotency key or durable operation lookup."],
        ] },
        { type: "paragraph", text: "The ambiguous commit case is important: a network failure can occur after the server commits but before the client receives confirmation. The safe recovery is to query the durable operation using its idempotency key, not to assume rollback and submit a new payment." },
      ],
    },
    {
      title: "Commit response ambiguity",
      blocks: [
        { type: "paragraph", text: "A successful COMMIT response means the client received acknowledgement. A connection drop during COMMIT leaves the client uncertain. The server may have committed the transaction even though the application saw an exception." },
        { type: "diagram", caption: "Unknown outcome after network failure", text: `Application                    MySQL
-----------                    -----
send COMMIT ------------------->
                               commit transaction
connection drops <------------- response lost

Application outcome: UNKNOWN
Database outcome: committed

Recovery:
  reconnect
  look up stable operation/idempotency key
  return stored result or safely retry if absent` },
        { type: "paragraph", text: "Do not blindly run the business operation again on an unknown commit outcome. A stable request key and unique constraint turn recovery into a lookup, and a durable state machine lets the caller distinguish pending, completed, and failed work." },
      ],
    },
    {
      title: "Deadlock and retry anti-patterns",
      blocks: [
        { type: "list", items: [
          "Retrying only the final UPDATE while keeping decisions from the failed attempt.",
          "Retrying all SQLExceptions, including permanent syntax and constraint failures.",
          "Sleeping while a failed transaction or connection remains open.",
          "Retrying a payment-provider charge without reusing its idempotency key.",
          "Using an unbounded loop that can exceed the HTTP deadline.",
          "Logging only 'transaction failed' without the MySQL error code or operation ID.",
          "Raising lock wait timeout to hide a long-running blocker.",
        ] },
        { type: "paragraph", text: "A reliable retry is a new transaction around a deterministic, idempotent operation, with a bounded attempt budget, fresh state reads, metrics, and a clear terminal outcome." },
      ],
    },
    {
      title: "Production incident playbook",
      blocks: [
        { type: "list", ordered: true, items: [
          "Record the time window, affected endpoint or job, deployment version, and request IDs.",
          "Check database availability, active connection count, latency, and error rates.",
          "Inspect innodb_trx and lock-wait views to find blockers and waiters.",
          "Capture SHOW ENGINE INNODB STATUS before the latest deadlock is replaced.",
          "Identify the shared row, index range, transaction duration, and query plan.",
          "Mitigate through approved operational procedures; avoid killing sessions blindly.",
          "Fix the invariant, lock order, index, or transaction boundary that caused contention.",
          "Add a deterministic two-connection regression test and retry metrics.",
        ] },
        { type: "paragraph", text: "Preserve operational privacy: transaction diagnostics may include SQL literals, customer identifiers, and payload fragments. Store and share only the minimum details needed for incident response." },
      ],
    },
    {
      title: "Performance measurement for isolation choices",
      blocks: [
        { type: "paragraph", text: "Compare isolation levels using a representative workload, not a single query timing. Record transaction throughput, p50/p95/p99 latency, deadlocks, lock wait time, rollback count, CPU, and history-list growth." },
        { type: "table", headers: ["Dimension", "Questions to answer"], rows: [
          ["Correctness", "Do all invariants hold under the schedules the service can produce?"],
          ["Contention", "Which rows, ranges, and indexes cause waits?"],
          ["Workload", "Are reads, writes, batch jobs, and retries represented?"],
          ["Tail latency", "Do lock waits cluster into long request tails?"],
          ["Recovery", "Can the service resolve unknown commit outcomes and replay safely?"],
          ["Operations", "Can on-call staff identify blockers and explain retry spikes?"],
        ] },
        { type: "paragraph", text: "A lower isolation level may reduce some waits while increasing application-level conflicts or inconsistent reads. A higher level may add coordination and retries. The right choice is the one that meets correctness and service objectives at measured cost." },
      ],
    },
    {
      title: "Common mistakes",
      blocks: [
        { type: "list", items: [
          "Assuming START TRANSACTION makes every SELECT a locking read.",
          "Assuming REPEATABLE READ prevents all write skew or stale application writes.",
          "Reading a balance, computing a new value in Java, and overwriting it later.",
          "Assuming a successful SELECT that checks absence makes a later INSERT unique.",
          "Holding a lock while making an HTTP request or waiting for user input.",
          "Changing isolation on a pooled connection and failing to restore it.",
          "Treating a deadlock as proof that MySQL is broken rather than a retryable schedule.",
          "Continuing after a lock timeout without knowing rollback state.",
          "Using SKIP LOCKED when the complete predicate result is required.",
          "Assuming COMMIT and a remote provider call are one atomic operation.",
          "Leaving a report transaction open while a large result is processed.",
        ] },
      ],
    },
    {
      title: "Best practices checklist",
      blocks: [
        { type: "list", items: [
          "Use InnoDB for every table participating in an atomic transaction.",
          "Keep transaction ownership in one service or transaction-manager layer.",
          "Prefer conditional updates and constraints for simple invariants.",
          "Use locking reads only when a read must coordinate with a later write.",
          "Lock rows in a deterministic order and use selective indexes.",
          "Keep transactions short and end them on every success and failure path.",
          "Retry the complete logical operation only for classified transient failures.",
          "Use idempotency keys for request retries and unknown commit outcomes.",
          "Keep external calls outside database transactions; use an outbox when needed.",
          "Test concurrency with separate connections against the target MySQL version.",
          "Monitor active transaction age, lock waits, deadlocks, and undo-history trends.",
        ] },
      ],
    },
    {
      title: "Practice: explain the schedule",
      blocks: [
        { type: "qa", items: [
          { question: "Session A reads 100 in REPEATABLE READ. Session B commits 120. What does A's next plain SELECT usually return?", answer: "A's consistent read generally reuses its established snapshot and returns 100. A locking read is a current read and can return the current committed value." },
          { question: "Does REPEATABLE READ prevent a lost update when Java writes a value calculated from a stale SELECT?", answer: "No. Use an atomic SQL expression, a locking read around the decision, or a version predicate and handle a conflict." },
          { question: "Two workers SELECT the same queued row without locking and both process it. What is missing?", answer: "A claim protocol such as a conditional state update or FOR UPDATE SKIP LOCKED, plus durable recovery and idempotent processing." },
          { question: "Why can a plain consistent SELECT avoid waiting for a writer?", answer: "MVCC can reconstruct a version visible to the reader from the current record and undo history." },
          { question: "What do undo and redo logs do?", answer: "Undo supports rollback and older-version reconstruction; redo supports crash recovery by replaying page changes." },
        ] },
      ],
    },
    {
      title: "Practice: choose a safe mechanism",
      blocks: [
        { type: "qa", items: [
          { question: "A wallet must not go below zero. What is a robust debit pattern?", answer: "Run an atomic conditional UPDATE with balance >= amount, require one affected row, and keep related payment writes in the same transaction. A CHECK constraint can add a final guard." },
          { question: "Two requests arrive with the same client request key. How do you prevent a duplicate payment?", answer: "Enforce a UNIQUE constraint on the key's tenant/customer scope, then load and return the existing operation on duplicate rather than debiting again." },
          { question: "A transaction updates two wallet rows in opposite directions. How can it reduce deadlocks?", answer: "Acquire locks in the same deterministic key order for every transfer path, keep the transaction short, and still handle deadlock retries." },
          { question: "A report needs a consistent view across several queries. What can it use?", answer: "A bounded read-only transaction with an appropriate consistent snapshot, while accounting for the undo-history cost of keeping the view open." },
          { question: "A payment provider call takes several seconds. Should it happen while the wallet row is locked?", answer: "No. Commit a durable reservation and outbox intent, call the provider outside the DB transaction using an idempotency key, then record the outcome in a short transaction." },
        ] },
      ],
    },
    {
      title: "Interview questions",
      blocks: [
        { type: "qa", items: [
          { question: "What is the difference between a consistent read and a locking read in InnoDB?", answer: "A plain SELECT normally uses an MVCC read view. FOR UPDATE and FOR SHARE read current rows and acquire locks for coordination." },
          { question: "How does InnoDB avoid blocking every reader on a write?", answer: "MVCC uses transaction metadata and undo versions so consistent reads can reconstruct a version visible to their read view." },
          { question: "What is the difference between undo and redo?", answer: "Undo reverses uncommitted changes and reconstructs older versions; redo replays logged page changes during crash recovery." },
          { question: "What is a next-key lock?", answer: "A conceptual combination of a record lock and the preceding index gap, used by InnoDB range locking to prevent inserts into a protected interval." },
          { question: "How do you prevent lost updates?", answer: "Atomic SQL, pessimistic row locking, or optimistic version checks, chosen to match the invariant and contention pattern." },
          { question: "What does MySQL do when InnoDB detects a deadlock?", answer: "It selects a victim transaction to roll back so another participant can continue; the application may retry the whole operation." },
          { question: "Why is retrying a transaction different from retrying a statement?", answer: "Earlier reads and decisions may be stale or rolled back; a new attempt must reread state and redo the complete logical unit." },
          { question: "What do you use to investigate a deadlock?", answer: "SHOW ENGINE INNODB STATUS, Performance Schema lock views, transaction age, query plans, and application request correlation." },
        ] },
      ],
    },
    {
      title: "Quick reference",
      blocks: [
        { type: "table", headers: ["Goal", "Pattern"], rows: [
          ["Stable multi-query view", "REPEATABLE READ consistent snapshot; keep the transaction bounded"],
          ["Fresh committed view each statement", "READ COMMITTED"],
          ["Protect a row before application decision", "SELECT ... FOR UPDATE in a short transaction"],
          ["Share a stable row while reading", "SELECT ... FOR SHARE"],
          ["Atomic debit", "UPDATE ... SET balance = balance - ? WHERE balance >= ?; check row count"],
          ["Stale edit detection", "UPDATE ... WHERE version = ?; increment version and check row count"],
          ["Parallel queue workers", "FOR UPDATE SKIP LOCKED plus durable claim and recovery"],
          ["Fail-fast lock acquisition", "FOR UPDATE NOWAIT plus conflict handling"],
          ["Deadlock response", "Rollback, bounded backoff, fresh transaction, repeat full operation"],
          ["Reliable external event", "Transactional outbox plus idempotent delivery"],
        ] },
      ],
    },
    {
      title: "Choose an isolation strategy",
      blocks: [
        { type: "list", ordered: true, items: [
          "Write the invariant in plain language and identify which rows or predicates participate.",
          "Ask whether one SQL statement and a constraint can enforce it atomically.",
          "If multiple statements must inspect current state, choose a locking protocol or shared guard row.",
          "If stale writes are acceptable as conflicts, use a version predicate and return a conflict response.",
          "Choose the narrowest isolation level that gives the required visibility and coordination.",
          "Define deadlock, timeout, and unknown-commit handling before launch.",
          "Reproduce competing schedules with independent sessions and assert final state.",
          "Measure tail latency and lock footprint under production-like concurrency.",
        ] },
        { type: "paragraph", text: "Isolation level selection follows invariant analysis; it is not a knob to turn after observing one slow query. Begin with the required result, select the mechanism, then validate behavior and cost." },
      ],
    },
    {
      title: "Payment-service review checklist",
      blocks: [
        { type: "table", headers: ["Review question", "Expected evidence"], rows: [
          ["Can a client retry after a timeout?", "Stable idempotency key and durable lookup path."],
          ["Can two debits overspend a wallet?", "Conditional debit, constraint, and concurrency test."],
          ["Can payment state change twice?", "Conditional transition and affected-row assertion."],
          ["Do wallet and ledger remain consistent?", "Same transaction and reconciliation query."],
          ["Can provider call be repeated safely?", "Provider idempotency key and persisted attempt state."],
          ["Can a worker reclaim a crashed job?", "Lease/claim recovery process and idempotent consumer."],
          ["Can on-call see a deadlock cause?", "Structured retry metrics and accessible lock diagnostics."],
        ] },
        { type: "paragraph", text: "A transaction review should cover schema constraints, repository SQL, service orchestration, retry policy, external side effects, and operations together. Correctness is a property of the workflow, not an annotation on one method." },
      ],
    },
    {
      title: "Check invariants after concurrent tests",
      blocks: [
        { type: "paragraph", text: "Concurrency tests should inspect durable state, not just whether each method returned an expected status. A useful test asserts conservation and uniqueness after both sessions finish." },
        { type: "code", language: "sql", title: "post-test-invariants.sql", code: `-- No wallet can be negative.
SELECT wallet_id, balance_minor
FROM wallets
WHERE balance_minor < 0;

-- No duplicate request key should exist.
SELECT owner_id, idempotency_key, COUNT(*) AS copies
FROM payments
GROUP BY owner_id, idempotency_key
HAVING COUNT(*) > 1;

-- Inspect unexpected terminal-state distribution.
SELECT status, COUNT(*)
FROM payments
GROUP BY status
ORDER BY status;` },
        { type: "paragraph", text: "An empty result from a query only checks the predicate shown; it does not prove every business invariant. Define reconciliation queries for balances, ledger totals, orphaned outbox events, and stuck payment states." },
      ],
    },
    {
      title: "Reconciliation complements transactions",
      blocks: [
        { type: "paragraph", text: "Transactions prevent partial changes inside one database commit, but bugs, manual operations, migrations, and external failures still happen. Reconciliation detects invariant drift and routes it to a controlled repair workflow." },
        { type: "list", items: [
          "Compare wallet balances with the sum of immutable ledger entries.",
          "Find payments stuck in RESERVED beyond their expected provider window.",
          "Find outbox events not published within the delivery objective.",
          "Find external provider successes without a matching local settlement.",
          "Record repairs as auditable compensating events rather than silently editing history.",
          "Make repair jobs idempotent and safe to resume after a crash.",
        ] },
        { type: "paragraph", text: "A reconciliation process is not permission to weaken transaction rules. It is an independent safety net for failures that cross process, operator, or system boundaries." },
      ],
    },
    {
      title: "Connection loss, cancellation, and cleanup",
      blocks: [
        { type: "paragraph", text: "When a request is cancelled or a client connection disappears, the database transaction may not immediately end if the application thread is still running or a connection is held. Cancellation handling must propagate to database work where supported and still run rollback/cleanup." },
        { type: "list", items: [
          "Set a request deadline and database statement timeout consistent with it.",
          "On interruption, preserve the thread's interrupted status and stop waiting.",
          "Rollback before returning a borrowed connection to the pool.",
          "Do not assume closing a socket proves the server has already rolled back.",
          "Monitor transactions whose owner request has completed or timed out.",
          "Use stable operation IDs to resolve whether a cancelled commit succeeded.",
        ] },
        { type: "callout", tone: "warning", title: "Cancellation is not rollback confirmation", text: "A client-side timeout may stop waiting without undoing a statement already committed by the server. Resolve the outcome using durable operation state and idempotency." },
      ],
    },
    {
      title: "Hands-on exercises",
      blocks: [
        { type: "list", ordered: true, items: [
          "Run the dirty-read lab at READ UNCOMMITTED, then repeat at READ COMMITTED.",
          "Compare two consistent reads at READ COMMITTED and REPEATABLE READ.",
          "Within one REPEATABLE READ transaction, compare a plain SELECT with FOR UPDATE after another session commits.",
          "Use EXPLAIN and Performance Schema to see how a range locking read behaves with and without a supporting index.",
          "Cause a two-row deadlock, read the status report, then introduce a consistent lock order.",
          "Implement a conditional wallet debit and test simultaneous requests against the same starting balance.",
          "Add an idempotency key and simulate a client retry after an unknown commit outcome.",
          "Write a test showing that a stale version update affects zero rows.",
          "Move a simulated provider call outside the transaction and persist its intent through an outbox.",
        ] },
      ],
    },
    {
      title: "Self-check questions",
      blocks: [
        { type: "qa", items: [
          { question: "Why does a stable REPEATABLE READ snapshot not automatically protect a later update?", answer: "The snapshot governs consistent-read visibility; it does not reserve every row or predicate. A stale application replacement can still overwrite a concurrent change." },
          { question: "Why can an index change blocking behavior?", answer: "InnoDB locks index records and ranges encountered by the access path; a selective index can narrow the scan and lock footprint." },
          { question: "Why does a timeout not imply that the whole transaction was rolled back?", answer: "Lock-timeout rollback scope depends on server settings; by default the statement may be rolled back while the transaction remains open." },
          { question: "Why is a retry after deadlock a new transaction?", answer: "The victim has been rolled back and its earlier reads are no longer a valid basis for the operation; reload state and repeat atomically." },
          { question: "Why is an in-memory after-commit callback weaker than an outbox?", answer: "The process can crash after commit but before the callback publishes; the outbox intent is committed durably with the business change." },
        ] },
      ],
    },
    {
      title: "Isolation myths to avoid",
      blocks: [
        { type: "table", headers: ["Myth", "Correction"], rows: [
          ["A transaction makes all reads lock rows.", "Plain InnoDB SELECT is ordinarily a consistent MVCC read."],
          ["REPEATABLE READ makes a workflow serializable.", "Stable snapshot reads do not eliminate every cross-row write skew."],
          ["A row lock protects an application object forever.", "The lock exists only until transaction end and only protects database operations that conflict with it."],
          ["Every deadlock is a bug.", "Deadlocks are possible under valid concurrent schedules; applications should handle selected victims."],
          ["A timeout means the transaction is gone.", "The statement may fail while the transaction remains open, depending on configuration."],
          ["COMMIT makes an HTTP call atomic.", "MySQL commit controls database state only; external systems need a durable workflow."],
          ["A connection error means rollback.", "A lost response during commit leaves an unknown outcome that must be resolved idempotently."],
        ] },
      ],
    },
    {
      title: "Vocabulary for review and debugging",
      blocks: [
        { type: "table", headers: ["Term", "Concise meaning"], rows: [
          ["Read view", "Transaction visibility rules for a consistent read."],
          ["Undo version", "Prior row information used for rollback or historical reconstruction."],
          ["Redo record", "Logged page modification used for crash recovery."],
          ["Current read", "A locking read or DML operation that coordinates with current row state."],
          ["Gap lock", "Protection of an interval between index records from inserts."],
          ["Next-key lock", "Record lock combined with the preceding index gap."],
          ["Deadlock victim", "Transaction chosen by InnoDB to roll back so a wait cycle can break."],
          ["Idempotency key", "Stable identifier that maps repeated requests to one logical operation."],
        ] },
      ],
    },
    {
      title: "Final production checklist",
      blocks: [
        { type: "list", items: [
          "Every transactional table uses InnoDB and has the expected constraints.",
          "Every money-changing operation checks affected rows and preserves ledger invariants.",
          "Every lock-taking query has a reviewed access path and bounded transaction duration.",
          "Every deadlock or timeout path rolls back and has a bounded, observable retry policy.",
          "Every client retry and ambiguous commit can be resolved with durable idempotency state.",
          "Every external side effect is outside the database lock window and safely replayable.",
          "Every Spring transaction boundary has tests for proxy invocation and rollback behavior.",
          "Every production incident can correlate a database transaction to an application operation.",
        ] },
      ],
    },
    {
      title: "Summary",
      blocks: [
        { type: "paragraph", text: "A MySQL transaction is a boundary around work, while isolation defines how concurrent work is observed and coordinated. InnoDB combines MVCC read views and undo history for consistent reads with record, gap, and next-key locks for current reads and writes. Redo supports crash recovery; neither logging structure is a substitute for application-level correctness." },
        { type: "paragraph", text: "For safe services, encode simple invariants in conditional DML and constraints, use locking reads for deliberate read-modify-write decisions, and use version checks for optimistic conflicts. Keep transactions short, order locks consistently, expect deadlocks, retry only the complete idempotent operation, and diagnose waits with engine and Performance Schema evidence." },
        { type: "paragraph", text: "In Java and Spring, make transaction ownership explicit, verify rollback and proxy behavior, and ensure each retry gets a fresh transaction. External side effects require idempotency and durable workflow patterns such as an outbox; they are not made atomic by `@Transactional`." },
      ],
    },
  ],
};
