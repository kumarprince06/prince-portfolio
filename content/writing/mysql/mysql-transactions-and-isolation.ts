import type { Lesson } from "../types";

export const mysqlTransactionsAndIsolation: Lesson = {
  slug: "mysql-transactions-and-isolation",
  date: "2026-12-01",
  title: "MySQL Transactions and Isolation Levels",
  description:
    "ACID, InnoDB MVCC, MySQL's REPEATABLE READ default, transaction anomalies and isolation-level trade-offs.",
  tags: ["MySQL", "Transactions", "InnoDB", "Isolation"],
  sections: [
    {
      title: "ACID and transaction boundaries",
      blocks: [
        { type: "paragraph", text: "A transaction treats several statements as one unit of work. InnoDB provides atomicity through undo logs and transaction rollback, durability through redo logs and the doublewrite buffer, consistency through constraints and isolation rules, and isolation through MVCC plus locks." },
        { type: "code", language: "sql", code: `START TRANSACTION;

UPDATE accounts
SET balance_paise = balance_paise - 50000
WHERE id = 10;

UPDATE accounts
SET balance_paise = balance_paise + 50000
WHERE id = 20;

COMMIT;
-- ROLLBACK restores both changes if an error occurs.` },
      ],
    },
    {
      title: "Isolation levels",
      blocks: [
        { type: "table", headers: ["Isolation level", "Dirty read", "Non-repeatable read", "Phantom"], rows: [
          ["READ UNCOMMITTED", "Possible", "Possible", "Possible"],
          ["READ COMMITTED", "Prevented", "Possible", "Possible"],
          ["REPEATABLE READ", "Prevented", "Prevented", "Prevented in InnoDB with next-key locking"],
          ["SERIALIZABLE", "Prevented", "Prevented", "Prevented"],
        ] },
        { type: "code", language: "sql", code: `SELECT @@transaction_isolation;
SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;

START TRANSACTION;
SELECT balance_paise FROM accounts WHERE id = 10;
-- Other transactions are visible according to the isolation snapshot.
COMMIT;` },
      ],
    },
    {
      title: "MVCC and transaction discipline",
      blocks: [
        { type: "paragraph", text: "InnoDB keeps versions of rows and exposes a version visible to the transaction snapshot. Consistent reads avoid locking many rows, while locking reads and DML add row locks. Keep transactions short and never wait on external HTTP calls while holding them." },
        { type: "callout", tone: "warning", title: "Retry write conflicts", text: "A lost-update-style application read followed by a write can need optimistic version checks or SELECT ... FOR UPDATE. Always make update paths retryable when MySQL reports a deadlock or lock timeout." },
      ],
    },
  ],
};
