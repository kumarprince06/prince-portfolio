import type { Lesson } from "../types";

export const mysqlLocking: Lesson = {
  slug: "mysql-locking",
  date: "2026-12-01",
  title: "Locking in InnoDB",
  description:
    "Record, gap and next-key locks; shared and exclusive locks; locking reads; deadlock detection; lock waits; SKIP LOCKED and NOWAIT; index-shaped lock ranges; and a retry-safe design for job queues and settlements.",
  tags: ["MySQL", "InnoDB", "Locking", "Transactions", "Deadlocks"],
  sections: [
    {
      title: "Why InnoDB has locks",
      blocks: [
        { type: "paragraph", text: "MVCC lets ordinary readers see old row versions while writers update the table. Locks are still necessary when a transaction chooses a row and changes it, or when it reads a range that must not change underneath it." },
        { type: "table", headers: ["Type", "Protects", "Example"], rows: [
          ["Record lock", "One existing index record", "`WHERE id = 4242 FOR UPDATE`"],
          ["Gap lock", "The empty range before/between records", "Prevent a matching row being inserted"],
          ["Next-key lock", "Record plus gap on one side", "Lock an existing row and the adjacent range"],
          ["Intention lock", "A table-level intention to lock rows", "Coordinates table and row locks"],
        ] },
      ],
    },
    {
      title: "Shared and exclusive locks",
      blocks: [
        { type: "code", language: "sql", code: `START TRANSACTION;
SELECT * FROM trips
WHERE id=4242
FOR SHARE;

-- FOR SHARE permits consistent readers and compatible shared locks.
COMMIT;

START TRANSACTION;
SELECT * FROM trips
WHERE id=4242
FOR UPDATE;

UPDATE trips SET status='COMPLETED' WHERE id=4242;
COMMIT;` },
        { type: "table", headers: ["Mode", "Compatible readers", "Used for"], rows: [
          ["Shared (`FOR SHARE`)", "Other shared locks", "Reading a row that must remain stable"],
          ["Exclusive (`FOR UPDATE`)", "No competing write lock", "Changing or deleting a row"],
          ["No explicit lock", "MVCC readers", "Ordinary reporting reads"],
        ] },
      ],
    },
    {
      title: "Record locks",
      blocks: [
        { type: "paragraph", text: "A record lock locks an existing index entry, not merely the primary-key column in an application table. If the `WHERE` uses a secondary index, InnoDB may also need to lock the primary key reached by that secondary entry." },
        { type: "code", language: "sql", code: `ALTER TABLE trips ADD INDEX idx_status (status);

START TRANSACTION;
SELECT * FROM trips
WHERE status='PROCESSING'
FOR UPDATE;
COMMIT;` },
      ],
    },
    {
      title: "Gap and next-key locks",
      blocks: [
        { type: "paragraph", text: "A gap lock stops another transaction from inserting into a range. A next-key lock is a record lock plus a gap lock, and is the normal locking range used by InnoDB for repeatable-read range statements." },
        { type: "code", language: "sql", code: `-- At REPEATABLE READ, this range locking read can block inserts
-- that satisfy the WHERE predicate.
SELECT *
FROM trips
WHERE requested_at >= '2026-11-01'
  AND requested_at < '2026-12-01'
FOR UPDATE;` },
        { type: "paragraph", text: "Gap locks are most visible with range predicates or a missing exact index record. A missing key lookup can hold a gap lock around the insertion point." },
      ],
    },
    {
      title: "Index shape controls lock width",
      blocks: [
        { type: "paragraph", text: "A missing or unsuitable index does not only make a query slow. A locking statement may scan and lock many more records or gaps than the application intended." },
        { type: "code", language: "sql", code: `-- Bad: unindexed status forces a broad lock range
UPDATE trips
SET status='ARCHIVED'
WHERE status='CANCELLED';

-- Better: an index narrows range locking
CREATE INDEX idx_trips_status ON trips(status);

UPDATE trips
SET status='ARCHIVED'
WHERE status='CANCELLED';` },
        { type: "callout", tone: "warning", title: "Safe update mode", text: "MySQL Workbench safe-update mode can reject `UPDATE` or `DELETE` without a key predicate. Production JDBC code should still use bounded keys and indexed predicates." },
      ],
    },
    {
      title: "SKIP LOCKED",
      blocks: [
        { type: "paragraph", text: "`FOR UPDATE SKIP LOCKED` skips existing locked rows instead of waiting behind the first lock. It is useful for competing workers where each worker takes a set of available jobs." },
        { type: "code", language: "sql", title: "worker.sql", code: `START TRANSACTION;

SELECT id
FROM jobs
WHERE status='QUEUED'
ORDER BY id
LIMIT 10
FOR UPDATE SKIP LOCKED;

UPDATE jobs
SET status='PROCESSING',
    worker_id=?
WHERE id IN (?, ?, ?, ?);

COMMIT;` },
        { type: "paragraph", text: "If the worker crashes after reserving jobs, another mechanism must retry or release stale processing records. Locks do not make a job exactly once." },
      ],
    },
    {
      title: "NOWAIT",
      blocks: [
        { type: "code", language: "sql", code: `SELECT *
FROM trips
WHERE id=4242
FOR UPDATE NOWAIT;

SELECT *
FROM trips
WHERE id=4242
FOR UPDATE SKIP LOCKED;` },
        { type: "table", headers: ["Option", "When another transaction holds the lock"], rows: [
          ["No option", "Wait until lock_timeout or deadlock handling"],
          ["`NOWAIT`", "Return an error immediately"],
          ["`SKIP LOCKED`", "Skip this row and continue"],
        ] },
      ],
    },
    {
      title: "Lock waits",
      blocks: [
        { type: "code", language: "sql", code: `SHOW VARIABLES LIKE 'innodb_lock_wait_timeout';
SET SESSION innodb_lock_wait_timeout=5;

SHOW ENGINE INNODB STATUS;

SELECT OBJECT_SCHEMA, OBJECT_NAME, INDEX_NAME,
       LOCK_TYPE, LOCK_MODE, LOCK_STATUS
FROM performance_schema.data_locks;` },
        { type: "table", headers: ["Lock mode", "Meaning"], rows: [
          ["`X`", "Exclusive record/next-key lock"],
          ["`S`", "Shared lock"],
          ["`GAP`", "Gap lock only"],
          ["`REC_NOT_GAP`", "Record lock only"],
          ["`INSERT_INTENTION`", "An insert waiting to enter a gap"],
        ] },
      ],
    },
    {
      title: "Deadlocks",
      blocks: [
        { type: "paragraph", text: "A deadlock is a cycle: transaction A holds row 1 and waits for row 2, while transaction B holds row 2 and waits for row 1. InnoDB detects cycles and rolls back one transaction, not both." },
        { type: "code", language: "sql", title: "deadlock-setup.sql", code: `-- Session A
START TRANSACTION;
UPDATE accounts SET balance_paise=balance_paise-100 WHERE id=1;

-- Session B
START TRANSACTION;
UPDATE accounts SET balance_paise=balance_paise-100 WHERE id=2;

-- Cross-updates create a cycle
UPDATE accounts SET balance_paise=balance_paise+100 WHERE id=2;
UPDATE accounts SET balance_paie=balance_paise+100 WHERE id=1;` },
        { type: "paragraph", text: "The exact deadlock victim is not an application-level guarantee. The losing transaction should roll back and retry the complete logical unit." },
      ],
    },
    {
      title: "Consistent lock order",
      blocks: [
        { type: "code", language: "java", code: `List<Long> ids = accounts.stream()
    .map(Account::id)
    .sorted()
    .toList();

// Lock rows in sorted id order inside the transaction
accountRepository.lockAllByIdInOrder(ids);` },
        { type: "paragraph", text: "Most business deadlocks vanish when every transaction acquires rows in the same order and keeps the transaction short." },
      ],
    },
    {
      title: "Job queue pattern",
      blocks: [
        { type: "code", language: "sql", code: `START TRANSACTION;

SELECT id
FROM jobs
WHERE status='QUEUED'
  AND available_at <= UTC_TIMESTAMP()
ORDER BY available_at, id
LIMIT 1
FOR UPDATE SKIP LOCKED;

UPDATE jobs
SET status='PROCESSING',
    started_at=UTC_TIMESTAMP(),
    attempt_count=attempt_count+1
WHERE id=?;

COMMIT;` },
        { type: "list", items: [
          "**Keep idempotency keys.** A retry must not duplicate a settlement or notification.",
          "**Add stale-job recovery.** If `PROCESSING` lasts too long, release or retry it.",
          "**Index queue predicates.** `(status, available_at, id)` is usually a useful shape.",
          "**Bound batches.** Locking one or a small number of rows is easier to recover than a huge batch.",
        ] },
      ],
    },
    {
      title: "Lock observation",
      blocks: [
        { type: "code", language: "sql", code: `SELECT dl.OBJECT_SCHEMA,
       dl.OBJECT_NAME,
       dl.LOCK_TYPE,
       dl.LOCK_MODE,
       dl.LOCK_STATUS,
       ml.THREAD_ID,
       ml.EVENT_NAME
FROM performance_schema.data_locks dl
JOIN performance_schema.metadata_locks ml
  ON dl.THREAD_ID = ml.OWNER_THREAD_ID;` },
        { type: "paragraph", text: "Start with `SHOW ENGINE INNODB STATUS` for a deadlock snapshot. Use `performance_schema.data_locks` and `data_lock_waits` to follow live lock blockers." },
      ],
    },
    {
      title: "Retry pattern",
      blocks: [
        { type: "code", language: "java", code: `for (int attempt = 0; attempt < 3; attempt++) {
  try {
    settleService.settleTrip(tripId);
    break;
  } catch (DeadlockLoserDataAccessException ex) {
    if (attempt == 2) throw ex;
  }
}` },
        { type: "callout", tone: "warning", title: "Do not retry blindly", text: "Only retry if the operation is idempotent or guaranteed to rollback completely. Retry after a lock timeout or a deadlock may be safe; retry after every external side effect is not." },
      ],
    },
    {
      title: "Practice",
      blocks: [
        { type: "qa", items: [
          { question: "What is a gap lock?", answer: "A lock over the range between index records, preventing inserts into that range." },
          { question: "What does SKIP LOCKED do?", answer: "It skips records already locked by another transaction instead of waiting." },
          { question: "Why can one missing index lock too many rows?", answer: "InnoDB must scan a broad range and lock records or gaps it evaluated." },
          { question: "Why is NOWAIT useful?", answer: "It fails fast instead of waiting for a lock timeout." },
          { question: "How should a service handle deadlocks?", answer: "Rollback and retry the complete logical transaction with a bounded retry policy." },
        ] },
      ],
    },
  ],
};
