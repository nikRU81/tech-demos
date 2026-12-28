import { buildWeeks } from '../domain/calendar'
import { COMPANY, OPERATIONS } from '../domain/seed'
import type { ScenarioParams } from '../domain/types'

function sqlString(value: string): string {
  return `'${value.replaceAll("'", "''")}'`
}

export const SETUP_SQL = `
SET autoinstall_known_extensions=false;
SET autoload_known_extensions=false;

CREATE TABLE settings (
  opening_balance BIGINT,
  min_balance BIGINT,
  horizon_start DATE,
  horizon_end DATE
);

CREATE TABLE weeks (
  week_no INTEGER,
  start_date DATE,
  end_date DATE
);

CREATE TABLE operations (
  id INTEGER,
  op_date DATE,
  amount BIGINT,
  direction VARCHAR,
  category VARCHAR,
  counterparty VARCHAR,
  title VARCHAR
);
`

export function seedSql(): string {
  const weeks = buildWeeks()
    .map(
      (week) =>
        `(${week.weekNo}, DATE ${sqlString(week.startDate)}, DATE ${sqlString(week.endDate)})`,
    )
    .join(',\n  ')

  const operations = OPERATIONS.map((item) => {
    return `(${item.id}, DATE ${sqlString(item.date)}, ${item.amountRub}, ${sqlString(item.direction)}, ${sqlString(item.category)}, ${sqlString(item.counterparty)}, ${sqlString(item.title)})`
  }).join(',\n  ')

  return `
INSERT INTO settings VALUES (
  ${COMPANY.openingBalanceRub},
  ${COMPANY.minBalanceRub},
  DATE ${sqlString(COMPANY.horizonStart)},
  DATE ${sqlString(COMPANY.horizonEnd)}
);

INSERT INTO weeks VALUES
  ${weeks};

INSERT INTO operations VALUES
  ${operations};
`
}

function adjustedCte(params: ScenarioParams): string {
  return `
adjusted AS (
  SELECT
    o.id,
    o.op_date,
    o.amount,
    o.direction,
    o.category,
    o.counterparty,
    o.title,
    CASE
      WHEN o.category = 'customer' THEN o.op_date + CAST(${params.delayDays} AS INTEGER)
      WHEN o.category = 'equipment' THEN o.op_date + CAST(${params.equipmentShiftWeeks * 7} AS INTEGER)
      ELSE o.op_date
    END AS effective_date,
    CASE
      WHEN o.category = 'supplier' THEN CAST(ROUND(o.amount * (100 + ${params.purchaseDeltaPct}) / 100.0) AS BIGINT)
      ELSE o.amount
    END AS effective_amount
  FROM operations o
)`
}

export function forecastSql(params: ScenarioParams): string {
  return `
WITH ${adjustedCte(params)},
weekly_flows AS (
  SELECT
    w.week_no,
    w.start_date,
    w.end_date,
    CAST(COALESCE(SUM(CASE WHEN a.direction = 'in' THEN a.effective_amount ELSE 0 END), 0) AS BIGINT) AS inflows,
    CAST(COALESCE(SUM(CASE WHEN a.direction = 'out' THEN a.effective_amount ELSE 0 END), 0) AS BIGINT) AS outflows
  FROM weeks w
  LEFT JOIN adjusted a
    ON a.effective_date BETWEEN w.start_date AND w.end_date
  GROUP BY w.week_no, w.start_date, w.end_date
),
running AS (
  SELECT
    week_no,
    start_date,
    end_date,
    inflows,
    outflows,
    CAST(
      (SELECT opening_balance FROM settings)
      + COALESCE(
          SUM(inflows - outflows) OVER (
            ORDER BY week_no
            ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
          ),
          0
        ) AS BIGINT
    ) AS opening,
    CAST(
      (SELECT opening_balance FROM settings)
      + SUM(inflows - outflows) OVER (ORDER BY week_no) AS BIGINT
    ) AS closing
  FROM weekly_flows
)
SELECT
  CAST(week_no AS INTEGER) AS week_no,
  CAST(start_date AS VARCHAR) AS start_date,
  CAST(end_date AS VARCHAR) AS end_date,
  CAST(opening AS BIGINT) AS opening,
  CAST(inflows AS BIGINT) AS inflows,
  CAST(outflows AS BIGINT) AS outflows,
  CAST(closing AS BIGINT) AS closing
FROM running
ORDER BY week_no
`
}

export function summarySql(params: ScenarioParams): string {
  return `
WITH ${adjustedCte(params)},
weekly_flows AS (
  SELECT
    w.week_no,
    CAST(COALESCE(SUM(CASE WHEN a.direction = 'in' THEN a.effective_amount ELSE 0 END), 0) AS BIGINT) AS inflows,
    CAST(COALESCE(SUM(CASE WHEN a.direction = 'out' THEN a.effective_amount ELSE 0 END), 0) AS BIGINT) AS outflows
  FROM weeks w
  LEFT JOIN adjusted a
    ON a.effective_date BETWEEN w.start_date AND w.end_date
  GROUP BY w.week_no
),
running AS (
  SELECT
    week_no,
    CAST(
      (SELECT opening_balance FROM settings)
      + SUM(inflows - outflows) OVER (ORDER BY week_no) AS BIGINT
    ) AS closing
  FROM weekly_flows
),
lowest AS (
  SELECT week_no, closing
  FROM running
  ORDER BY closing ASC, week_no ASC
  LIMIT 1
),
breach AS (
  SELECT week_no, closing
  FROM running
  WHERE closing < (SELECT min_balance FROM settings)
  ORDER BY week_no ASC
  LIMIT 1
),
beyond AS (
  SELECT CAST(COALESCE(SUM(effective_amount), 0) AS BIGINT) AS beyond_horizon
  FROM adjusted
  WHERE category = 'customer'
    AND effective_date > (SELECT horizon_end FROM settings)
)
SELECT
  CAST((SELECT closing FROM lowest) AS BIGINT) AS lowest_closing,
  CAST((SELECT week_no FROM lowest) AS INTEGER) AS lowest_week,
  CAST((SELECT week_no FROM breach) AS INTEGER) AS first_breach_week,
  CAST(
    CASE
      WHEN (SELECT closing FROM breach) IS NOT NULL
        THEN (SELECT min_balance FROM settings) - (SELECT closing FROM breach)
      ELSE 0
    END AS BIGINT
  ) AS first_breach_shortfall,
  CAST(
    CASE
      WHEN (SELECT closing FROM lowest) < (SELECT min_balance FROM settings)
        THEN (SELECT min_balance FROM settings) - (SELECT closing FROM lowest)
      ELSE 0
    END AS BIGINT
  ) AS shortfall,
  CAST((SELECT beyond_horizon FROM beyond) AS BIGINT) AS beyond_horizon,
  CAST((SELECT closing FROM running ORDER BY week_no DESC LIMIT 1) AS BIGINT) AS ending
`
}

export function weekOperationsSql(params: ScenarioParams, weekNo: number): string {
  return `
WITH ${adjustedCte(params)}
SELECT
  CAST(a.id AS INTEGER) AS id,
  CAST(a.op_date AS VARCHAR) AS op_date,
  CAST(a.effective_date AS VARCHAR) AS effective_date,
  CAST(a.effective_amount AS BIGINT) AS amount,
  a.direction,
  a.category,
  a.counterparty,
  a.title
FROM adjusted a
JOIN weeks w ON w.week_no = ${weekNo}
WHERE a.effective_date BETWEEN w.start_date AND w.end_date
ORDER BY a.effective_date, a.id
`
}

export function customerConservationSql(params: ScenarioParams): string {
  return `
WITH ${adjustedCte(params)}
SELECT
  CAST(COALESCE(SUM(CASE
    WHEN category = 'customer'
     AND effective_date BETWEEN (SELECT horizon_start FROM settings) AND (SELECT horizon_end FROM settings)
    THEN effective_amount ELSE 0 END), 0) AS BIGINT) AS in_horizon,
  CAST(COALESCE(SUM(CASE
    WHEN category = 'customer'
     AND effective_date > (SELECT horizon_end FROM settings)
    THEN effective_amount ELSE 0 END), 0) AS BIGINT) AS beyond_horizon,
  CAST(COALESCE(SUM(CASE WHEN category = 'customer' THEN amount ELSE 0 END), 0) AS BIGINT) AS original_total
FROM adjusted
`
}

export function equipmentMoveSql(params: ScenarioParams): string {
  return `
WITH ${adjustedCte(params)}
SELECT
  CAST(amount AS BIGINT) AS original_amount,
  CAST(effective_amount AS BIGINT) AS effective_amount,
  CAST(op_date AS VARCHAR) AS original_date,
  CAST(effective_date AS VARCHAR) AS effective_date
FROM adjusted
WHERE category = 'equipment'
`
}

export const SETTINGS_SQL = `
SELECT
  CAST(opening_balance AS BIGINT) AS opening_balance,
  CAST(min_balance AS BIGINT) AS min_balance
FROM settings
`
