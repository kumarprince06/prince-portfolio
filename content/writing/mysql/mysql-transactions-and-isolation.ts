import type { Lesson } from "../types";

export const mysqlTransactionsAndIsolation: Lesson = {
  slug: "mysql-transactions-and-isolation",
  date: "2026-12-01",
  title: "MySQL Transactions and Isolation Levels",
  description:
    "ACID, InnoDB MVCC, undo and redo logs, MySQL's REPEATABLE READ default, consistent versus locking reads, dirty/non-repeatable/phantom anomalies and retry-safe payment and payout workflows.",
  tags: ["MySQL", "Transactions", "InnoDB", "Isolation", "MVCC"],
  sections: [
    {
      title: "What a Transaction Is",
      blocks: [
        { type: "paragraph", text: "A transaction is a unit of work that makes several changes appear atomically to other sessions. A payment of 500 rupees can debit a rider and credit a wallet only if both statements commit together or both roll back together." },
        { type: "code", language: "sql", title: "transfer.sql", code: `START TRANSACTION;

UPDATE accounts
SET balance_paise = balance_paise - 50000
WHERE id = 10;

UPDATE accounts
SET balance_paise = balance_paise + 50000
WHERE id = 20;

COMMIT;
-- ROLLBACK restores every change if a Java service discovers an error.` },
        { type: "table", headers: ["Property", "Meaning"], rows: [
          ["Atomicity", "All statements commit or the transaction rolls back"],
          ["Consistency", "Schema constraints and invariants remain valid"],
          ["Isolation", "Concurrent transactions see controlled views of rows"],
          ["Durability", "Committed changes survive crashes"],
        ] },
      ],
    },
    {
      title: "How InnoDB implements transactions",
      blocks: [
        { type: "paragraph", text: "InnoDB writes changed pages through redo logs for crash recovery and old row values to undo logs for rollback and consistent reads. MVCC exposes a transaction's visible row version without blocking every reader." },
        { type: "table", headers: ["Structure", "Purpose"], rows: [
          ["Undo log", "Rollback and reconstruct an earlier row version"],
          ["Redo log", "Make committed page changes durable after a crash"],
          ["Read view / transaction snapshot", "Decide which row version a transaction may see"],
          ["Data dictionary", "Transactional table and constraint metadata"],
          ["Doublewrite buffer", "Prevent partial page writes during a crash"],
        ] },
        { type: "paragraph", text: "A consistent `SELECT` is not a snapshot of the whole database copied to memory. InnoDB reads the current index entry and follows undo versions until it finds a version visible to the transaction." },
      ],
    },
    {
      title: "Autocommit and explicit transactions",
      blocks: [
        { type: "code", language: "sql", code: `SELECT @@autocommit;

-- Each statement is its own transaction
UPDATE accounts SET balance_paise = balance_paise + 100 WHERE id = 10;

SET autocommit = 0;
START TRANSACTION;
UPDATE accounts SET balance_paise = balance_paise + 100 WHERE id = 10;
COMMIT;
SET autocommit = 1;` },
        { type: "callout", tone: "warning", title: "Do not mix transaction boundaries", text: "Java should control `commit()` and `rollback()` explicitly. Avoid application code that turns autocommit off and relies on connection pooling or framework cleanup." },
      ],
    },
    {
      title: "Consistent reads",
      blocks: [
        { type: "code", language: "sql", title: "session-a.sql", code: `SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ;
START TRANSACTION;
SELECT balance_paise FROM accounts WHERE id = 10;
-- returns 10000` },
        { type: "code", language: "sql", title: "session-b.sql", code: `UPDATE accounts SET balance_paise = 12000 WHERE id = 10;
COMMIT;` },
        { type: "code", language: "sql", title: "session-a.sql continued", code: `SELECT balance_paise FROM accounts WHERE id = 10;
-- returns 10000 in the REPEATABLE READ transaction
COMMIT;` },
        { type: "paragraph", text: "This is a **consistent read**: an ordinary `SELECT` sees a snapshot established according to isolation semantics. It does not block the writer and is not the same as `SELECT ... FOR UPDATE`, which creates a locking read." },
      ],
    },
    {
      title: "Isolation levels",
      blocks: [
        { type: "table", headers: ["Level", "Dirty read", "Non-repeatable read", "Phantom"], rows: [
          ["READ UNCOMMITTED", "Possible", "Possible", "Possible"],
          ["READ COMMITTED", "Prevented", "Possible", "Possible"],
          ["REPEATABLE READ", "Prevented", "Prevented", "Prevented for InnoDB DML under common next-key-lock rules"],
          ["SERIALIZABLE", "Prevented", "Prevented", "Prevented"],
        ] },
        { type: "code", language: "sql", code: `SELECT @@transaction_isolation;

SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;
SELECT @@transaction_isolation;

SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ;
SELECT @@transaction_isolation;` },
      ],
    },
    {
      title: "Dirty reads",
      blocks: [
        { type: "paragraph", text: "A dirty read sees an uncommitted row version. MySQL's default does not allow dirty reads, and `READ UNCOMMITTED` is rarely appropriate for financial or business state." },
        { type: "code", language: "sql", code: `SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;
START TRANSACTION;
SELECT balance_paise FROM accounts WHERE id = 10;
-- May observe a row updated but not committed by another session
COMMIT;` },
      ],
    },
    {
      title: "Non-repeatable reads",
      blocks: [
        { type: "paragraph", text: "A non-repeatable read occurs if one transaction reads the same row twice and sees a different value because another transaction committed an update." },
        { type: "table", headers: ["Session A", "Session B"], rows: [
          ["`SELECT` balance = 10,000", "Update to 12,000 and commit"],
          ["`SELECT` balance = 12,000", "READ COMMITTED behavior"],
        ] },
        { type: "paragraph", text: "REPEATABLE READ prevents this for consistent reads in MySQL. It does not replace `FOR UPDATE` for read-then-write code that changes the row." },
      ],
    },
    {
      title: "Phantom rows",
      blocks: [
        { type: "paragraph", text: "A phantom is a new row that appears when the same range predicate is evaluated twice. InnoDB's next-key locks protect range locking reads and prevent common phantom cases at REPEATABLE READ." },
        { type: "code", language: "sql", code: `START TRANSACTION;

SELECT COUNT(*)
FROM trips
WHERE requested_at >= '2026-11-01';

-- Another transaction inserts a matching trip

SELECT COUNT(*)
FROM trips
WHERE requested_at >= '2026-11-01';

COMMIT;` },
        { type: "paragraph", text: "An ordinary consistent `SELECT` under REPEATABLE READ generally sees the transaction snapshot and won't include the insert. A range locking read can also hold next-key locks to block it." },
      ],
    },
    {
      title: "READ COMMITTED in MySQL",
      blocks: [
        { type: "paragraph", text: "READ COMMITTED gives each consistent read a newer view of committed versions. This can be useful for reporting or systems that prefer less locking, but it can change the result of the same statement executed by parts of a transaction." },
        { type: "code", language: "sql", code: `SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;
START TRANSACTION;

SELECT * FROM payments WHERE status='QUEUED';
-- Later consistent reads see newly committed matching or updated rows

COMMIT;` },
      ],
    },
    {
      title: "Locking reads",
      blocks: [
        { type: "code", language: "sql", code: `START TRANSACTION;

SELECT balance_paise
FROM accounts
WHERE id=10
FOR UPDATE;

UPDATE accounts
SET balance_paise = balance_paise - 50000
WHERE id=10;

COMMIT;` },
        { type: "table", headers: ["Read", "Purpose"], rows: [
          ["Plain `SELECT`", "Consistent MVCC read"],
          ["`SELECT ... FOR UPDATE`", "Exclusive row lock for later update/delete"],
          ["`SELECT ... FOR SHARE`", "Shared lock in MySQL 8.0"],
          ["`SELECT ... SKIP LOCKED`", "Skip rows locked by another transaction"],
        ] },
      ],
    },
    {
      title: "Lost updates",
      blocks: [
        { type: "paragraph", text: "Lost updates happen when application code reads `balance=100`, computes `110`, and another transaction updates it to `120` before the first writes `110`. The second application write overwrites the 120 update." },
        { type: "code", language: "sql", code: `START TRANSACTION;
SELECT balance_paise
FROM accounts
WHERE id=10
FOR UPDATE;

-- Calculate in application code, then
UPDATE accounts
SET balance_paise=?
WHERE id=10;
COMMIT;` },
        { type: "paragraph", text: "A better SQL-only increment is `UPDATE accounts SET balance_paise = balance_paise + ? WHERE id=?`. For domain logic that cannot be expressed atomically, lock the row or use an optimistic version column." },
      ],
    },
    {
      title: "Optimistic concurrency",
      blocks: [
        { type: "code", language: "sql", code: `UPDATE trips
SET status='COMPLETED',
    version=version+1
WHERE id=4242
  AND version=7;

-- Affected rows 1 means the update won
-- Affected rows 0 means stale state or a concurrent update` },
        { type: "paragraph", text: "Optimistic concurrency avoids holding locks while doing application work. It requires bounded retries or a conflict response when the update affects zero rows." },
      ],
    },
    {
      title: "Transaction boundaries in Java",
      blocks: [
        { type: "code", language: "java", code: `@Transactional
public void settleTrip(long tripId) {
    Trip trip = tripRepository
        .findById(tripId)
        .orElseThrow();

    trip.markSettled();
    tripRepository.save(trip);
}

// Keep HTTP calls, sleep, and unbounded queue waits outside @Transactional.` },
        { type: "list", items: [
          "**Begin only around database work.**",
          "**Read and lock once in a consistent order.**",
          "**Never wait on remote APIs while holding a row lock.**",
          "**Catch deadlocks and retry the complete logical transaction.**",
          "**Return after commit when the response can report success.**",
        ] },
      ],
    },
    {
      title: "Setting isolation safely",
      blocks: [
        { type: "code", language: "sql", code: `SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ;
START TRANSACTION;
-- Long read-only reporting transaction
COMMIT;

SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;
START TRANSACTION;
-- Short write transaction
COMMIT;` },
        { type: "paragraph", text: "Changing isolation for the whole application is a broad decision. Start with the database default, use an explicit isolation level for a feature that proves it needs one, and test concurrent behavior." },
      ],
    },
    {
      title: "Practice",
      blocks: [
        { type: "qa", items: [
          { question: "What is MySQL's default isolation level?", answer: "REPEATABLE READ for MySQL's InnoDB server configuration." },
          { question: "What is the difference between a consistent and locking read?", answer: "A consistent plain SELECT uses MVCC visibility. SELECT ... FOR UPDATE is a locking read." },
          { question: "How does a service prevent a lost update?", answer: "Atomic SQL increments, row locks, or optimistic version checks." },
          { question: "Why keep transactions short?", answer: "Locks and undo/long-read views become wider over time, increasing contention and memory pressure." },
          { question: "What should a JDBC service do on a deadlock?", answer: "Rollback and retry the bounded logical transaction." },
        ] },
      ],
    },
  ],
};
