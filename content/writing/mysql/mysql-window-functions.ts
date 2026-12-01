import type { Lesson } from "../types";

export const mysqlWindowFunctions: Lesson = {
  slug: "mysql-window-functions",
  date: "2026-12-01",
  title: "Window Functions: ROW_NUMBER, RANK and Running Totals",
  description:
    "Ranking and cumulative analytics in MySQL 8.0 using ROW_NUMBER, RANK, DENSE_RANK, LAG, LEAD and SUM OVER.",
  tags: ["MySQL", "Window Functions", "Analytics", "SQL"],
  sections: [
    {
      title: "What Window Functions Are",
      blocks: [
        { type: "paragraph", text: "A window function calculates a value for each row without collapsing the result set. Unlike GROUP BY, it keeps every input row. The PARTITION BY groups rows for the calculation, while ORDER BY controls a ranking or running sequence inside each partition." },
        { type: "code", language: "sql", title: "ranked-trips.sql", code: `SELECT
  driver_id,
  fare_paise,
  ROW_NUMBER() OVER (PARTITION BY driver_id ORDER BY fare_paise DESC, id ASC) AS row_num,
  RANK() OVER (PARTITION BY driver_id ORDER BY fare_paise DESC) AS fare_rank,
  DENSE_RANK() OVER (PARTITION BY driver_id ORDER BY fare_paise DESC) AS dense_rank
FROM trips;` },
        { type: "callout", tone: "warning", title: "Make ties deterministic", text: "ROW_NUMBER is not a stable rank across ties unless the ORDER BY contains a unique column. Add id to the tie-breaker." },
      ],
    },
    {
      title: "Running totals and comparisons",
      blocks: [
        { type: "code", language: "sql", title: "analytics.sql", code: `SELECT
  city,
  requested_at,
  fare_paise,
  SUM(fare_paise) OVER (
    PARTITION BY city
    ORDER BY requested_at, id
    ROWS UNBOUNDED PRECEDING
  ) AS running_fare_paise,
  LAG(fare_paise) OVER (
    PARTITION BY city
    ORDER BY requested_at, id
  ) AS previous_fare_paise,
  fare_paise - LAG(fare_paise) OVER (
    PARTITION BY city
    ORDER BY requested_at, id
  ) AS fare_change
FROM trips;` },
        { type: "table", headers: ["Frame", "Meaning"], rows: [
          ["ROWS UNBOUNDED PRECEDING", "From the first row through the current row"],
          ["ROWS BETWEEN 6 PRECEDING AND CURRENT ROW", "A fixed seven-row frame"],
          ["RANGE UNBOUNDED PRECEDING", "Peers with the same ORDER BY value are included"],
        ] },
      ],
    },
    {
      title: "Practical greatest-N-per-group",
      blocks: [
        { type: "paragraph", text: "Use ROW_NUMBER in a CTE, then filter outside it. A WHERE clause cannot filter directly on a window function." },
        { type: "code", language: "sql", code: `WITH ranked AS (
  SELECT t.*,
         ROW_NUMBER() OVER (
           PARTITION BY driver_id
           ORDER BY requested_at DESC, id DESC
         ) AS rn
  FROM trips t
)
SELECT id, driver_id, status, requested_at
FROM ranked
WHERE rn = 1;` },
        { type: "callout", tone: "tip", title: "Index alignment", text: "An index such as (driver_id, requested_at DESC, id DESC) lets MySQL avoid sorting for this common pattern." },
      ],
    },
  ],
};
