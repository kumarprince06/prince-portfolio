import type { Lesson } from "../types";

export const mysqlLocking: Lesson = {
  slug: "mysql-locking",
  date: "2026-12-01",
  title: "Locking in InnoDB",
  description:
    "Record locks, gap locks, next-key locks, deadlocks, SKIP LOCKED and lock-aware transaction design.",
  tags: ["MySQL", "InnoDB", "Locking", "Transactions"],
  sections: [
    {
      title: "What InnoDB locks",
      blocks: [
        { type: "paragraph", text: "InnoDB has shared and exclusive row locks. A row lock protects an existing record. A gap lock protects the range between indexed records. A next-key lock combines both to block inserts and preserves the transaction's range semantics." },
        { type: "code", language: "sql", code: `START TRANSACTION;
SELECT * FROM trips
WHERE id = 4242
FOR UPDATE;

-- Same transaction
UPDATE trips SET status = 'COMPLETED' WHERE id = 4242;
COMMIT;` },
        { type: "table", headers: ["Lock form", "Use"], rows: [
          ["FOR UPDATE", "Exclusive lock for a row that will be changed"],
          ["FOR SHARE", "Shared lock in MySQL 8.0"],
          ["FOR UPDATE SKIP LOCKED", "Skip rows already locked by another transaction"],
          ["FOR UPDATE NOWAIT", "Fail immediately instead of waiting"],
        ] },
      ],
    },
    {
      title: "Job queues with SKIP LOCKED",
      blocks: [
        { type: "paragraph", text: "SKIP LOCKED is useful for competing workers. It reserves available jobs rather than making every worker queue behind the first worker." },
        { type: "code", language: "sql", code: `START TRANSACTION;

SELECT id
FROM jobs
WHERE status = 'QUEUED'
ORDER BY id
LIMIT 1
FOR UPDATE SKIP LOCKED;

UPDATE jobs
SET status = 'PROCESSING'
WHERE id = ?;

COMMIT;` },
        { type: "callout", tone: "warning", title: "Not for exactly-once work", text: "SKIP LOCKED prevents one transaction from blocking on another worker's row, but application retries and side-effect idempotency are still required." },
      ],
    },
    {
      title: "Deadlocks and lock visibility",
      blocks: [
        { type: "paragraph", text: "InnoDB detects cycles and rolls back one transaction. It does not guarantee that the application-selected transaction is the victim, so every write transaction should be retryable." },
        { type: "code", language: "sql", code: `SHOW ENGINE INNODB STATUS;

SELECT object_name, index_name, lock_type, lock_mode, lock_status
FROM performance_schema.data_locks;` },
        { type: "list", items: [
          "**Always touch rows in a consistent order.** Sort account or payment ids before updates.",
          "**Keep transactions short.** Avoid network calls, files and user input inside a transaction.",
          "**Use narrow WHERE and indexed predicates.** A missing index can lock a much larger range.",
          "**Retry deadlocks only for the same logical transaction.** Add a bounded retry count.",
        ] },
      ],
    },
  ],
};
