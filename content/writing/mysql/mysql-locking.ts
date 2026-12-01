import type { Lesson } from "../types";

export const mysqlLocking: Lesson = {
  "slug": "mysql-locking",
  "date": "2026-12-01",
  "title": "MySQL InnoDB Locking in Practice",
  "description": "A detailed operational guide to record, gap, next-key and intention locks; locking reads; SKIP LOCKED and NOWAIT; deadlocks; index-shaped lock ranges; performance_schema.data_locks; SHOW ENGINE INNODB STATUS; two-session labs; job queues; Spring/JDBC retry; and practice.",
  "tags": [
    "MySQL",
    "InnoDB",
    "Locking",
    "Transactions",
    "Deadlocks",
    "Job Queues",
    "JDBC",
    "Spring"
  ],
  "sections": [
    {
      "title": "What This Lesson Teaches",
      "blocks": [
        {
          "type": "paragraph",
          "text": "InnoDB locking protects index records and index ranges, not merely application table rows. It works together with MVCC: ordinary SELECTs often see committed versions, while locking reads and DML acquire locks."
        },
        {
          "type": "list",
          "items": [
            "Record and gap lock concepts",
            "Next-key and intention lock concepts",
            "SKIP LOCKED and NOWAIT behavior",
            "Deadlock diagnosis and retry",
            "Job queues and Spring/JDBC boundaries"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Topic",
            "What to remember",
            "Operational result"
          ],
          "rows": [
            [
              "MVCC",
              "Version visibility",
              "No row write lock for ordinary snapshot reads"
            ],
            [
              "Locking read",
              "Current value plus lock",
              "Blocks compatible writers"
            ],
            [
              "Range read",
              "Locks index range",
              "Protects adjacent gaps"
            ],
            [
              "Queue claim",
              "Competing consumers",
              "SKIP LOCKED avoids wait"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SELECT order_id FROM lock_orders WHERE order_id=1 FOR UPDATE;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "History of InnoDB Locking",
      "blocks": [
        {
          "type": "paragraph",
          "text": "MyISAM-era table locks were replaced in transactional workloads by InnoDB row locks, undo, redo, and MVCC. Later versions added better diagnostics and performance_schema lock views."
        },
        {
          "type": "list",
          "items": [
            "Engine choice matters",
            "MVCC changed ordinary read waits",
            "Index shape became central",
            "Modern diagnostics expose lock objects"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Period",
            "Behavior",
            "Lesson"
          ],
          "rows": [
            [
              "Early MySQL",
              "Table-lock style",
              "Data engines differed"
            ],
            [
              "InnoDB adoption",
              "Row locks and transactions",
              "More concurrency"
            ],
            [
              "MySQL 5.7",
              "Instrumentation matured",
              "Diagnosis improved"
            ],
            [
              "MySQL 8.0",
              "data_locks/data_lock_waits",
              "Live lock evidence"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SELECT @@version,@@transaction_isolation;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Create the Lab Schema",
      "blocks": [
        {
          "type": "paragraph",
          "text": "Use two InnoDB tables with primary and secondary indexes. Integer cent values avoid floating arithmetic; composite indexes are needed for exact queue and account predicates."
        },
        {
          "type": "list",
          "items": [
            "Define primary keys",
            "Define composite indexes",
            "Enable CHECK constraints",
            "Keep data isolated between sessions"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Table",
            "Primary key",
            "Useful index"
          ],
          "rows": [
            [
              "lock_orders",
              "order_id",
              "account_id,status,created_at"
            ],
            [
              "lock_jobs",
              "job_id",
              "queue_name,status,available_at,job_id"
            ],
            [
              "lock_outbox",
              "outbox_id",
              "delivered_at,outbox_id"
            ],
            [
              "audit tables",
              "attempt_id",
              "payment_id,attempt_number"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "CREATE TABLE lock_orders (order_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, account_id BIGINT UNSIGNED NOT NULL, status VARCHAR(16) NOT NULL, amount_cents INT UNSIGNED NOT NULL, PRIMARY KEY(order_id), KEY ix_account_status(account_id,status), KEY ix_status_created(status,created_at)) ENGINE=InnoDB;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Verify Server Settings",
      "blocks": [
        {
          "type": "paragraph",
          "text": "Before reproducing locks, record isolation, autocommit, timeout, and deadlock detection settings."
        },
        {
          "type": "list",
          "items": [
            "Record isolation",
            "Record lock timeout",
            "Record deadlock setting",
            "Record MySQL version"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Setting",
            "Why record it",
            "Typical command"
          ],
          "rows": [
            [
              "transaction isolation",
              "Changes snapshot/gap behavior",
              "@@transaction_isolation"
            ],
            [
              "autocommit",
              "Changes commit scope",
              "@@autocommit"
            ],
            [
              "lock timeout",
              "Changes waits",
              "@@innodb_lock_wait_timeout"
            ],
            [
              "deadlock detect",
              "Controls victim detection",
              "@@innodb_deadlock_detect"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SELECT @@version,@@autocommit,@@transaction_isolation,@@innodb_lock_wait_timeout,@@innodb_deadlock_detect;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Consistent Read",
      "blocks": [
        {
          "type": "paragraph",
          "text": "A plain SELECT under normal isolation is a consistent read. It uses MVCC and normally does not acquire an exclusive row lock merely because a writer exists."
        },
        {
          "type": "list",
          "items": [
            "Use plain SELECT for reports",
            "Do not expect latest row with locking semantics",
            "Isolation determines read-view reuse",
            "Locking reads use current state"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Read",
            "Version source",
            "Lock behavior"
          ],
          "rows": [
            [
              "Plain SELECT",
              "Read view",
              "Usually no row write lock"
            ],
            [
              "FOR SHARE",
              "Current row",
              "Shared lock"
            ],
            [
              "FOR UPDATE",
              "Current row",
              "Exclusive lock"
            ],
            [
              "UPDATE",
              "Current row",
              "Exclusive/range locks"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SELECT * FROM lock_orders WHERE order_id=1;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Locking Read",
      "blocks": [
        {
          "type": "paragraph",
          "text": "A locking read is a current read that returns a row and then protects it from incompatible change. It is used to inspect and later update or delete the row."
        },
        {
          "type": "list",
          "items": [
            "FOR SHARE is shared",
            "FOR UPDATE is exclusive",
            "NOWAIT fails immediately",
            "SKIP LOCKED ignores held rows"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Syntax",
            "Mode",
            "Behavior"
          ],
          "rows": [
            [
              "FOR SHARE",
              "S",
              "Shared stability"
            ],
            [
              "FOR UPDATE",
              "X",
              "Exclusive stability"
            ],
            [
              "FOR UPDATE NOWAIT",
              "X",
              "Immediate conflict error"
            ],
            [
              "FOR UPDATE SKIP LOCKED",
              "X",
              "Skip waiting rows"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "START TRANSACTION; SELECT * FROM lock_orders WHERE order_id=1 FOR UPDATE; COMMIT;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Record Lock",
      "blocks": [
        {
          "type": "paragraph",
          "text": "A record lock protects an existing index entry. InnoDB may lock the primary record, a secondary entry, or both when executing a secondary-index locking statement."
        },
        {
          "type": "list",
          "items": [
            "Point lookup best case",
            "Missing keys become gaps",
            "Secondary entries matter",
            "Primary key determines clustered record"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Predicate",
            "Index",
            "Lock scope"
          ],
          "rows": [
            [
              "order_id=1",
              "PRIMARY",
              "One clustered record"
            ],
            [
              "account_id=10",
              "secondary",
              "Matching secondary entries"
            ],
            [
              "status='NEW'",
              "status index",
              "Multiple records/ranges"
            ],
            [
              "status='NEW' + account",
              "composite",
              "Narrower range"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SELECT * FROM lock_orders WHERE order_id=1 FOR UPDATE;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Gap Lock",
      "blocks": [
        {
          "type": "paragraph",
          "text": "A gap lock protects the index range between existing keys. It is designed to stop a matching insert into that range while another transaction holds it."
        },
        {
          "type": "list",
          "items": [
            "No existing record needed",
            "Range predicates expose gaps",
            "Adjacent keys shape boundary",
            "Isolation affects use"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Index state",
            "Gap coverage",
            "Insert result"
          ],
          "rows": [
            [
              "10,20",
              "gap 10–20",
              "Adjacent insert wait"
            ],
            [
              "missing 15",
              "gap around 15",
              "Potential insert wait"
            ],
            [
              "infinity",
              "tail/head gap",
              "Tail/head insert wait"
            ],
            [
              "record lock only",
              "no gap",
              "Insert may proceed"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SELECT * FROM lock_orders WHERE order_id BETWEEN 100 AND 200 FOR UPDATE;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Next-Key Lock",
      "blocks": [
        {
          "type": "paragraph",
          "text": "A next-key lock combines an existing record lock with gap protection on the ordered index side used by the locking scan."
        },
        {
          "type": "list",
          "items": [
            "Record plus gap",
            "Used on locking ranges",
            "Repeatable read commonly visible",
            "Live lock data may refine boundary"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Lock",
            "Record",
            "Gap"
          ],
          "rows": [
            [
              "Record",
              "Yes",
              "No"
            ],
            [
              "Gap",
              "No",
              "Yes"
            ],
            [
              "Next-key",
              "Yes",
              "Yes"
            ],
            [
              "Insert intention",
              "No",
              "Intent at insert position"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SELECT * FROM lock_orders WHERE order_id>=100 AND order_id<200 FOR UPDATE;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Insert-Intention Lock",
      "blocks": [
        {
          "type": "paragraph",
          "text": "An INSERT waiting to enter a gap can use an insert-intention mode. It announces a specific insertion position instead of waiting as a normal table/record write lock."
        },
        {
          "type": "list",
          "items": [
            "Multiple inserts can be compatible",
            "A gap blocker may delay it",
            "Lock status is WAITING",
            "LOCK_MODE identifies intention"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Session",
            "Action",
            "Result"
          ],
          "rows": [
            [
              "A",
              "Range FOR UPDATE",
              "Gap protected"
            ],
            [
              "B",
              "INSERT inside gap",
              "Wait"
            ],
            [
              "C",
              "INSERT outside gap",
              "May proceed"
            ],
            [
              "After A",
              "COMMIT",
              "B is released"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "INSERT INTO lock_orders(order_id,account_id,status,amount_cents) VALUES(150,40,'NEW',100);"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Intention Locks",
      "blocks": [
        {
          "type": "paragraph",
          "text": "Table-level IS/IX intention locks signal that a transaction may hold row-level shared or exclusive locks. They coordinate row DML with table-level operations."
        },
        {
          "type": "list",
          "items": [
            "IS means row S intent",
            "IX means row X intent",
            "Table S/X can conflict",
            "DDL can see table intent"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Table mode",
            "Meaning",
            "Rows"
          ],
          "rows": [
            [
              "IS",
              "Shared intent",
              "May have S rows"
            ],
            [
              "IX",
              "Exclusive intent",
              "May have X rows"
            ],
            [
              "S",
              "Table shared",
              "Table-wide"
            ],
            [
              "X",
              "Table exclusive",
              "Table-wide"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SHOW TABLE STATUS LIKE 'lock_orders';"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Repeatable Read",
      "blocks": [
        {
          "type": "paragraph",
          "text": "MySQL commonly defaults to repeatable read. Ordinary consistent reads reuse transaction snapshot behavior, while locking reads use current state and take locks."
        },
        {
          "type": "list",
          "items": [
            "Snapshot plain reads",
            "Locking reads current",
            "Range locking protects gaps",
            "Test exact query plans"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Operation",
            "RR behavior",
            "Lock result"
          ],
          "rows": [
            [
              "Plain SELECT",
              "Snapshot-style",
              "MVCC"
            ],
            [
              "FOR UPDATE",
              "Current",
              "X/record/gap"
            ],
            [
              "Range scan",
              "Locking range",
              "Next-key/gaps"
            ],
            [
              "Missing key",
              "Gap potential",
              "Insert wait"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ; START TRANSACTION; SELECT * FROM lock_orders WHERE order_id=1 FOR UPDATE; COMMIT;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Index-Shaped Lock Range",
      "blocks": [
        {
          "type": "paragraph",
          "text": "InnoDB locks index entries and gaps. The actual range depends on access type, key columns, predicate, collation, and optimizer choice."
        },
        {
          "type": "list",
          "items": [
            "Use EXPLAIN",
            "Show indexes",
            "Inspect lock index_name",
            "Avoid table scans"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Predicate",
            "Preferred index",
            "Risk"
          ],
          "rows": [
            [
              "order_id=1",
              "PRIMARY",
              "One record"
            ],
            [
              "account_id=10",
              "account prefix",
              "Multiple records"
            ],
            [
              "status='NEW'",
              "status prefix",
              "Many records"
            ],
            [
              "LOWER(status)=...",
              "none usually",
              "Broad scan"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "EXPLAIN FORMAT=TREE SELECT * FROM lock_orders WHERE account_id=10 AND status='NEW' FOR UPDATE;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Lock Wait Timeout",
      "blocks": [
        {
          "type": "paragraph",
          "text": "A lock wait timeout ends waiting after the configured seconds. It is distinct from deadlock detection; a timeout may indicate a blocked hot row or long transaction."
        },
        {
          "type": "list",
          "items": [
            "Show timeout setting",
            "Set only if intended",
            "Classify SQLSTATE/error",
            "Shorten blocker"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Failure",
            "Indicator",
            "Response"
          ],
          "rows": [
            [
              "1205-style timeout",
              "Lock wait timeout",
              "Inspect blocker"
            ],
            [
              "1213-style deadlock",
              "Victim cycle",
              "Retry complete unit"
            ],
            [
              "NOWAIT",
              "Immediate conflict",
              "Busy result"
            ],
            [
              "SKIP LOCKED",
              "No/partial result",
              "No work or claim subset"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SHOW VARIABLES LIKE 'innodb_lock_wait_timeout'; SET SESSION innodb_lock_wait_timeout=5;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "NOWAIT",
      "blocks": [
        {
          "type": "paragraph",
          "text": "NOWAIT makes a locking read fail immediately if a conflicting lock is held. It avoids queueing on the lock wait but can produce busy responses."
        },
        {
          "type": "list",
          "items": [
            "Use in fail-fast APIs",
            "Roll back session",
            "Do not convert to success",
            "Retry only if idempotent"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Session A",
            "Session B",
            "Result"
          ],
          "rows": [
            [
              "FOR UPDATE",
              "FOR UPDATE NOWAIT",
              "Immediate conflict"
            ],
            [
              "SHARED lock",
              "NOWAIT X",
              "Conflict"
            ],
            [
              "No conflict",
              "NOWAIT X",
              "Success"
            ],
            [
              "Timeout setting",
              "ignored for NOWAIT",
              "No wait"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SELECT * FROM lock_orders WHERE order_id=1 FOR UPDATE NOWAIT;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "SKIP LOCKED",
      "blocks": [
        {
          "type": "paragraph",
          "text": "SKIP LOCKED skips locked records rather than waiting, which enables competing workers to claim different queue rows."
        },
        {
          "type": "list",
          "items": [
            "Use for job queues",
            "Update status and worker",
            "Expect fewer than LIMIT",
            "Still need stale recovery"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Result",
            "Worker response",
            "Next step"
          ],
          "rows": [
            [
              "rows available",
              "Claim batch",
              "PROCESSING"
            ],
            [
              "all locked",
              "No work",
              "Wait/retry"
            ],
            [
              "partial batch",
              "Claim subset",
              "PROCESSING subset"
            ],
            [
              "crashed worker",
              "Stale record",
              "Recovery"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SELECT job_id FROM lock_jobs WHERE status='QUEUED' ORDER BY job_id LIMIT 10 FOR UPDATE SKIP LOCKED;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Record Lock Lab",
      "blocks": [
        {
          "type": "paragraph",
          "text": "A primary-key point update in Session A blocks a second primary-key update in Session B until A commits or rolls back."
        },
        {
          "type": "list",
          "items": [
            "Use order_id=1",
            "Set long timeout",
            "Observe process",
            "Release lock"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Session",
            "Action",
            "Lock effect"
          ],
          "rows": [
            [
              "A",
              "FOR UPDATE",
              "Record X granted"
            ],
            [
              "B",
              "UPDATE",
              "WAITING"
            ],
            [
              "A",
              "COMMIT",
              "A released"
            ],
            [
              "B",
              "UPDATE",
              "B proceeds"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "-- A START TRANSACTION; SELECT * FROM lock_orders WHERE order_id=1 FOR UPDATE;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Gap Lock Lab",
      "blocks": [
        {
          "type": "paragraph",
          "text": "With repeatable read, hold a range locking read on a missing-key range and try inserting a key inside it from another session."
        },
        {
          "type": "list",
          "items": [
            "Verify adjacent keys",
            "Open range lock",
            "Insert inside range",
            "Observe wait"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Session",
            "Predicate",
            "Outcome"
          ],
          "rows": [
            [
              "A",
              "BETWEEN 5 AND 7",
              "Gap protected"
            ],
            [
              "B",
              "INSERT 6",
              "WAIT"
            ],
            [
              "A",
              "COMMIT",
              "Gap released"
            ],
            [
              "B",
              "INSERT",
              "May proceed"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SELECT * FROM lock_orders WHERE order_id BETWEEN 5 AND 7 FOR UPDATE;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "SKIP LOCKED Lab",
      "blocks": [
        {
          "type": "paragraph",
          "text": "Hold several queue rows in Session A and run SKIP LOCKED in Session B. B should claim only available rows."
        },
        {
          "type": "list",
          "items": [
            "Hold first row",
            "Run SKIP LOCKED",
            "Order rows",
            "Update states"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Session",
            "Batch",
            "Result"
          ],
          "rows": [
            [
              "A",
              "Job 1",
              "Locked"
            ],
            [
              "B",
              "LIMIT 3",
              "Jobs 2–4"
            ],
            [
              "B",
              "UPDATE status",
              "Claim"
            ],
            [
              "A",
              "COMMIT",
              "Job 1 available"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SELECT job_id FROM lock_jobs WHERE status='QUEUED' ORDER BY job_id LIMIT 3 FOR UPDATE SKIP LOCKED;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Deadlock Lab",
      "blocks": [
        {
          "type": "paragraph",
          "text": "Create a cycle by locking rows in opposite order in separate sessions."
        },
        {
          "type": "list",
          "items": [
            "A locks 1 then 2",
            "B locks 2 then 1",
            "Capture deadlock status",
            "Identify victim"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Session",
            "First row",
            "Second row"
          ],
          "rows": [
            [
              "A",
              "1",
              "2"
            ],
            [
              "B",
              "2",
              "1"
            ],
            [
              "Engine",
              "Detect cycle",
              "Choose victim"
            ],
            [
              "App",
              "ROLLBACK victim",
              "Retry unit"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "UPDATE lock_orders SET amount_cents=amount_cents+100 WHERE order_id=1; UPDATE lock_orders SET amount_cents=amount_cents+100 WHERE order_id=2;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Deadlock Victim",
      "blocks": [
        {
          "type": "paragraph",
          "text": "InnoDB chooses a victim, rolls it back, and returns a deadlock error to the application. The victim is not guaranteed to be the session that began the cycle."
        },
        {
          "type": "list",
          "items": [
            "Rollback victim state",
            "Retry complete unit",
            "Do not continue partial transaction",
            "Bound retry attempts"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Evidence",
            "Meaning",
            "Action"
          ],
          "rows": [
            [
              "1213",
              "Deadlock loser",
              "Retry"
            ],
            [
              "40001",
              "Serialization/deadlock state",
              "Retry/classify"
            ],
            [
              "SHOW status",
              "Cycle text",
              "Fix order"
            ],
            [
              "lost unit",
              "Partial changes",
              "Rollback/restart"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SHOW ENGINE INNODB STATUS;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Consistent Lock Order",
      "blocks": [
        {
          "type": "paragraph",
          "text": "All code paths should acquire the same resources in the same sorted order. This removes many circular wait schedules."
        },
        {
          "type": "list",
          "items": [
            "Sort primary keys",
            "Same parent/child order",
            "Short transaction",
            "One state transition"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Pattern",
            "Benefit",
            "Cost"
          ],
          "rows": [
            [
              "sorted IDs",
              "No cycle by inversion",
              "Sort overhead"
            ],
            [
              "parent first",
              "Predictable",
              "Lock parent row"
            ],
            [
              "single resource",
              "Simple",
              "Potential hot row"
            ],
            [
              "small batch",
              "Short wait",
              "More iterations"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SELECT order_id FROM lock_orders WHERE order_id IN (1,2) ORDER BY order_id FOR UPDATE;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Lost Updates",
      "blocks": [
        {
          "type": "paragraph",
          "text": "A lost update happens when two transactions read a value and later each write a stale calculated value."
        },
        {
          "type": "list",
          "items": [
            "Use atomic arithmetic",
            "Use row lock",
            "Use optimistic version",
            "Check affected rows"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Strategy",
            "Atomicity",
            "Conflict handling"
          ],
          "rows": [
            [
              "read/compute/write",
              "Weak",
              "Lost update"
            ],
            [
              "atomic update",
              "Strong",
              "Database serializes"
            ],
            [
              "FOR UPDATE",
              "Strong",
              "Wait"
            ],
            [
              "WHERE version",
              "Strong",
              "Zero rows"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "UPDATE lock_orders SET amount_cents=amount_cents-100 WHERE order_id=1;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Job Queue Lifecycle",
      "blocks": [
        {
          "type": "paragraph",
          "text": "A queue row moves between QUEUED, PROCESSING, DONE, or FAILED. Processing ownership and timestamps enable stale recovery."
        },
        {
          "type": "list",
          "items": [
            "Claim atomically",
            "Set worker_id",
            "Set started_at",
            "Recover stale claims"
          ]
        },
        {
          "type": "table",
          "headers": [
            "State",
            "Meaning",
            "Fields"
          ],
          "rows": [
            [
              "QUEUED",
              "Available",
              "available_at"
            ],
            [
              "PROCESSING",
              "Worker active",
              "worker_id,started_at"
            ],
            [
              "DONE",
              "Complete",
              "completed_at"
            ],
            [
              "FAILED",
              "Terminal/retry",
              "failure_reason,next_attempt"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "UPDATE lock_jobs SET status='PROCESSING',worker_id='worker-A',started_at=UTC_TIMESTAMP(6) WHERE job_id=1 AND status='QUEUED';"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Queue Composite Index",
      "blocks": [
        {
          "type": "paragraph",
          "text": "For queue predicates, lead with equality fields, then available-time range, and finish with deterministic job_id ordering."
        },
        {
          "type": "list",
          "items": [
            "queue_name equality",
            "status equality",
            "available_at range",
            "job_id tie-break"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Prefix",
            "Purpose",
            "Effect"
          ],
          "rows": [
            [
              "queue_name",
              "Separate queue",
              "Narrow lock"
            ],
            [
              "status",
              "QUEUED filter",
              "Skip terminal"
            ],
            [
              "available_at",
              "Delayed jobs",
              "Range limit"
            ],
            [
              "job_id",
              "Ordering",
              "Determinism"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "CREATE INDEX ix_queue_claim ON lock_jobs(queue_name,status,available_at,job_id);"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Queue Claim Transaction",
      "blocks": [
        {
          "type": "paragraph",
          "text": "The SKIP LOCKED SELECT and conditional PROCESSING update belong in one transaction. Verify the result count and return no work when the batch is empty."
        },
        {
          "type": "list",
          "items": [
            "Short transaction",
            "Conditional state",
            "No external call",
            "Verify row count"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Step",
            "SQL",
            "Failure"
          ],
          "rows": [
            [
              "SELECT",
              "SKIP LOCKED",
              "No rows"
            ],
            [
              "UPDATE",
              "WHERE QUEUED",
              "0 rows"
            ],
            [
              "count",
              "ROW_COUNT",
              "Mismatch"
            ],
            [
              "COMMIT",
              "Lock release",
              "Success"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "START TRANSACTION; SELECT job_id FROM lock_jobs WHERE status='QUEUED' LIMIT 10 FOR UPDATE SKIP LOCKED; UPDATE lock_jobs SET status='PROCESSING' WHERE job_id=1 AND status='QUEUED'; COMMIT;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Stale Claim Recovery",
      "blocks": [
        {
          "type": "paragraph",
          "text": "Workers crash after claim. Use started_at, worker_id, and attempt_count to release claims older than a threshold that exceeds worst-case processing."
        },
        {
          "type": "list",
          "items": [
            "Store ownership",
            "Store start time",
            "Bound recovery batch",
            "Keep idempotency"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Claim age",
            "Action",
            "Warning"
          ],
          "rows": [
            [
              "< threshold",
              "Do not recover",
              "Active worker"
            ],
            [
              "> threshold",
              "Requeue",
              "Crash likely"
            ],
            [
              "no heartbeat",
              "Requeue policy",
              "Provider work may continue"
            ],
            [
              "after requeue",
              "Increment attempt",
              "Duplicate risk"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "UPDATE lock_jobs SET status='QUEUED',worker_id=NULL,started_at=NULL WHERE status='PROCESSING' AND started_at < UTC_TIMESTAMP(6)-INTERVAL 30 MINUTE;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Outbox Pattern",
      "blocks": [
        {
          "type": "paragraph",
          "text": "Create an outbox event atomically with the business state. A sender later claims outbox records and calls external providers separately."
        },
        {
          "type": "list",
          "items": [
            "Durable event",
            "Idempotency key",
            "Separate sender",
            "No external call in DB transaction"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Phase",
            "Database",
            "External"
          ],
          "rows": [
            [
              "state change",
              "Business UPDATE",
              "none"
            ],
            [
              "outbox INSERT",
              "Same transaction",
              "none"
            ],
            [
              "sender",
              "Claim outbox",
              "provider call"
            ],
            [
              "delivery",
              "Mark delivered",
              "idempotent API"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "INSERT INTO lock_outbox(job_id,idempotency_key,event_type,payload) VALUES(1,'email:1','email.sent','{\"ok\":true}');"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Performance Schema data_locks",
      "blocks": [
        {
          "type": "paragraph",
          "text": "The data_locks table exposes live InnoDB lock objects, including index name, lock mode, status, and key data when available."
        },
        {
          "type": "list",
          "items": [
            "Enable instrumentation",
            "Grant access",
            "Filter object schema",
            "Join waits"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Column",
            "Meaning",
            "Use"
          ],
          "rows": [
            [
              "OBJECT_NAME",
              "Table",
              "Scope"
            ],
            [
              "INDEX_NAME",
              "Index",
              "Lock shape"
            ],
            [
              "LOCK_MODE",
              "S/X/gap",
              "Conflict type"
            ],
            [
              "LOCK_STATUS",
              "GRANTED/WAITING",
              "Wait state"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SELECT OBJECT_NAME,INDEX_NAME,LOCK_TYPE,LOCK_MODE,LOCK_STATUS,LOCK_DATA FROM performance_schema.data_locks WHERE OBJECT_SCHEMA=DATABASE();"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Performance Schema data_lock_waits",
      "blocks": [
        {
          "type": "paragraph",
          "text": "data_lock_waits connects each requesting lock to a blocking lock. It is the direct wait edge for a live lock diagnosis."
        },
        {
          "type": "list",
          "items": [
            "Get requesting lock",
            "Get blocking lock",
            "Join thread IDs",
            "Inspect SQL/plan"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Edge field",
            "Meaning",
            "Diagnosis"
          ],
          "rows": [
            [
              "REQUESTING_LOCK_ID",
              "Waiting lock",
              "No wait grant"
            ],
            [
              "BLOCKING_LOCK_ID",
              "Grant owner",
              "Blocker"
            ],
            [
              "REQUESTING_THREAD_ID",
              "Waiting connection",
              "Process state"
            ],
            [
              "BLOCKING_THREAD_ID",
              "Blocking connection",
              "Transaction state"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SELECT * FROM performance_schema.data_lock_waits;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "SHOW ENGINE INNODB STATUS",
      "blocks": [
        {
          "type": "paragraph",
          "text": "SHOW ENGINE INNODB STATUS provides a snapshot with transactions, waits, and latest detected deadlock text."
        },
        {
          "type": "list",
          "items": [
            "Capture incident promptly",
            "Read TRANSACTIONS section",
            "Read latest deadlock",
            "Correlate lock data"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Section",
            "Evidence",
            "Use"
          ],
          "rows": [
            [
              "TRANSACTIONS",
              "Age/state",
              "Idle blocker"
            ],
            [
              "WAITING",
              "Wait target",
              "Block edge"
            ],
            [
              "LATEST DEADLOCK",
              "Cycle",
              "Ordering fix"
            ],
            [
              "BUFFER POOL",
              "Memory context",
              "Recovery load"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SHOW ENGINE INNODB STATUS;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Lock Diagnosis Sequence",
      "blocks": [
        {
          "type": "paragraph",
          "text": "Diagnose waits in a fixed order: waiting thread, blocking lock, index, key/range, transaction age, SQL plan, and application transaction duration."
        },
        {
          "type": "list",
          "items": [
            "Find WAITING lock",
            "Find BLOCKING lock",
            "Inspect index",
            "Inspect EXPLAIN",
            "Inspect transaction"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Step",
            "Source",
            "Question"
          ],
          "rows": [
            [
              "wait",
              "data_lock_waits",
              "Who waits?"
            ],
            [
              "blocker",
              "data_locks",
              "Who holds?"
            ],
            [
              "index",
              "LOCK INDEX",
              "Which range?"
            ],
            [
              "plan",
              "EXPLAIN",
              "How selected?"
            ],
            [
              "age",
              "status/process",
              "How long open?"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "EXPLAIN FORMAT=TREE SELECT * FROM lock_orders WHERE account_id=10 AND status='NEW' FOR UPDATE;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "JDBC Transaction Boundary",
      "blocks": [
        {
          "type": "paragraph",
          "text": "JDBC uses setAutoCommit(false), commit, and rollback. Every SQL catch path must explicitly roll back and close the connection cleanly."
        },
        {
          "type": "list",
          "items": [
            "Disable autocommit",
            "Execute unit",
            "COMMIT success",
            "ROLLBACK failure"
          ]
        },
        {
          "type": "table",
          "headers": [
            "JDBC action",
            "State",
            "Cleanup"
          ],
          "rows": [
            [
              "setAutoCommit false",
              "Begin explicit",
              "Required"
            ],
            [
              "commit",
              "Success",
              "Unlock"
            ],
            [
              "rollback",
              "Failure",
              "Discard"
            ],
            [
              "close",
              "Pool return",
              "Reset state"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "Connection c=dataSource.getConnection(); c.setAutoCommit(false); try { /* SQL */ c.commit(); } catch(SQLException e){ c.rollback(); throw e;} finally { c.close(); }"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "JDBC Exception Classification",
      "blocks": [
        {
          "type": "paragraph",
          "text": "Use SQLState and vendor error code to distinguish deadlocks, lock timeout, NOWAIT, and duplicate key. Do not retry every SQLException."
        },
        {
          "type": "list",
          "items": [
            "Check SQLState",
            "Check MySQL error code",
            "Unwrap nested exceptions",
            "Map service response"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Exception",
            "SQL indicator",
            "Map"
          ],
          "rows": [
            [
              "deadlock",
              "SQLState 40001/1213",
              "Retry"
            ],
            [
              "timeout",
              "1205",
              "Busy/retry later"
            ],
            [
              "duplicate",
              "1062",
              "Idempotency/existing"
            ],
            [
              "NOWAIT",
              "3572-style/driver",
              "Busy"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "if (ex.getErrorCode()==1213 || '40001'.equals(ex.getSQLState())) { /* retry */ }"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Spring Retry",
      "blocks": [
        {
          "type": "paragraph",
          "text": "Retry deadlock losers around a new proxy transaction. The complete unit executes again; no partial SQL state survives rollback."
        },
        {
          "type": "list",
          "items": [
            "Fresh transaction",
            "Max 3–4 attempts",
            "Exponential jitter",
            "Idempotent operation"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Attempt",
            "Transaction",
            "Outcome"
          ],
          "rows": [
            [
              "1",
              "new unit",
              "success/deadlock"
            ],
            [
              "2",
              "new unit",
              "retry"
            ],
            [
              "3",
              "new unit",
              "retry"
            ],
            [
              "4",
              "stop",
              "surface error"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "@Retryable(retryFor=DeadlockLoserDataAccessException.class,maxAttempts=3) @Transactional public void settle(long id) {}"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Spring Queue Claim",
      "blocks": [
        {
          "type": "paragraph",
          "text": "Use JdbcTemplate or JPA native SQL to claim available queue rows with SKIP LOCKED. Update status/worker/attempt in the same transaction and check affected rows."
        },
        {
          "type": "list",
          "items": [
            "SKIP LOCKED native SQL",
            "Conditional UPDATE",
            "Check row count",
            "Commit before work"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Layer",
            "Responsibility",
            "Output"
          ],
          "rows": [
            [
              "JDBC",
              "Lock/read",
              "Job IDs"
            ],
            [
              "UPDATE",
              "Claim state",
              "Row count"
            ],
            [
              "tx proxy",
              "Commit",
              "Worker record"
            ],
            [
              "sender",
              "External work",
              "Outbox"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "@Transactional public Optional<Job> claimNext(String q,String w) { /* SELECT SKIP LOCKED + conditional UPDATE */ return Optional.empty(); }"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Lock Incident Capture",
      "blocks": [
        {
          "type": "paragraph",
          "text": "Capture SQL, parameters, isolation, timeout, EXPLAIN, lock waits, engine status, exception code, and transaction timing. One error alone is rarely enough."
        },
        {
          "type": "list",
          "items": [
            "Capture plan",
            "Capture wait graph",
            "Capture blocker SQL",
            "Capture metrics"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Artifact",
            "Why",
            "Source"
          ],
          "rows": [
            [
              "exception",
              "Classify",
              "JDBC/Spring"
            ],
            [
              "plan",
              "Lock range",
              "EXPLAIN"
            ],
            [
              "locks",
              "Object state",
              "data_locks"
            ],
            [
              "cycle",
              "Victim",
              "SHOW ENGINE"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SELECT @@transaction_isolation,@@innodb_lock_wait_timeout; SHOW CREATE TABLE lock_orders;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Practice: Deadlock",
      "blocks": [
        {
          "type": "paragraph",
          "text": "Acquire order_id=1 then 2 in A and 2 then 1 in B. Capture engine status and victim."
        },
        {
          "type": "list",
          "items": [
            "Cross lock order",
            "Detect cycle",
            "Capture victim",
            "Fix order"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Step",
            "Session",
            "Expected"
          ],
          "rows": [
            [
              "A",
              "1",
              "lock"
            ],
            [
              "B",
              "2",
              "lock"
            ],
            [
              "cycle",
              "A waits 2/B waits1",
              "detect"
            ],
            [
              "retry",
              "sorted order",
              "success"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SHOW ENGINE INNODB STATUS;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Practice: Queue Index",
      "blocks": [
        {
          "type": "paragraph",
          "text": "Create ix_queue_claim and explain a claim query. Hold a row and verify SKIP LOCKED chooses only available work."
        },
        {
          "type": "list",
          "items": [
            "Create index",
            "EXplain plan",
            "Hold a row",
            "Compare lock index"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Artifact",
            "Check",
            "Success"
          ],
          "rows": [
            [
              "index",
              "prefix shape",
              "key selected"
            ],
            [
              "plan",
              "range",
              "available_at"
            ],
            [
              "data_locks",
              "index name",
              "narrow"
            ],
            [
              "claim",
              "subset",
              "no wait"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "CREATE INDEX ix_queue_claim ON lock_jobs(queue_name,status,available_at,job_id);"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Practice: Spring Retry",
      "blocks": [
        {
          "type": "paragraph",
          "text": "Write a Spring method that creates an atomic outbox event and retries only deadlock losers around a fresh transaction."
        },
        {
          "type": "list",
          "items": [
            "Transactional proxy",
            "Conditional update",
            "Outbox insert",
            "Retry boundary"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Component",
            "Requirement",
            "Test"
          ],
          "rows": [
            [
              "service",
              "conditional state",
              "0/1 rows"
            ],
            [
              "tx",
              "short unit",
              "commit"
            ],
            [
              "retry",
              "deadlock only",
              "3 attempts"
            ],
            [
              "provider",
              "outside tx",
              "idempotent"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "@Transactional public void settle(long id){ /* conditional update + outbox */ }"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Cheat Sheet: Lock Types",
      "blocks": [
        {
          "type": "paragraph",
          "text": "Record locks protect existing entries; gap locks protect empty ranges; next-key locks combine record/gap behavior; intention locks coordinate table and row intent."
        },
        {
          "type": "list",
          "items": [
            "Name index",
            "Name lock mode",
            "Name status",
            "Name key/range"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Term",
            "Short",
            "View"
          ],
          "rows": [
            [
              "record",
              "existing entry",
              "LOCK_MODE"
            ],
            [
              "gap",
              "empty range",
              "LOCK_MODE"
            ],
            [
              "next-key",
              "record+gap",
              "LOCK_STATUS/DATA"
            ],
            [
              "intention",
              "table intent",
              "IX/IS"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SELECT INDEX_NAME,LOCK_MODE,LOCK_STATUS,LOCK_DATA FROM performance_schema.data_locks;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Cheat Sheet: SQL Syntax",
      "blocks": [
        {
          "type": "paragraph",
          "text": "Use plain SELECT for ordinary snapshot reports, FOR SHARE for stable shared reads, and FOR UPDATE for later write intent."
        },
        {
          "type": "list",
          "items": [
            "NOWAIT immediate fail",
            "SKIP LOCKED batch subset",
            "No modifier waits",
            "Isolation still matters"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Syntax",
            "Meaning",
            "Use"
          ],
          "rows": [
            [
              "SELECT",
              "MVCC",
              "Report"
            ],
            [
              "FOR SHARE",
              "S lock",
              "Stable read"
            ],
            [
              "FOR UPDATE",
              "X lock",
              "Write intent"
            ],
            [
              "SKIP/NOWAIT",
              "Modifier",
              "Queue/fail-fast"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SELECT * FROM lock_jobs WHERE job_id=1 FOR UPDATE NOWAIT;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    },
    {
      "title": "Final Practice Questions",
      "blocks": [
        {
          "type": "paragraph",
          "text": "Answer each question with an index name and transaction schedule. Row-lock knowledge is strongest when it predicts a live two-session result."
        },
        {
          "type": "list",
          "items": [
            "Record vs gap",
            "NOWAIT vs SKIP",
            "Deadlock vs timeout",
            "MVCC vs locking read"
          ]
        },
        {
          "type": "table",
          "headers": [
            "Question",
            "Answer focus",
            "Lab"
          ],
          "rows": [
            [
              "missing key",
              "gap range",
              "insert wait"
            ],
            [
              "hot row",
              "serial lock",
              "batch/length"
            ],
            [
              "queue",
              "claim index",
              "SKIP"
            ],
            [
              "retry",
              "fresh tx",
              "deadlock"
            ]
          ]
        },
        {
          "type": "code",
          "language": "sql",
          "code": "SELECT * FROM lock_jobs WHERE status='QUEUED' ORDER BY job_id LIMIT 10 FOR UPDATE SKIP LOCKED;"
        },
        {
          "type": "callout",
          "tone": "tip",
          "title": "Lock range check",
          "text": "Run EXPLAIN and performance_schema.data_locks during the relevant lab. The selected index and LOCK_MODE are the strongest evidence of the actual range."
        }
      ]
    }
  ]
};
