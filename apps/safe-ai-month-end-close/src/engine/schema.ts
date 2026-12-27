import {
  CANONICAL_HEADERS,
  SUBSIDIARIES,
  type RawExtract,
  type SchemaFailure,
  type SchemaGate,
  type SubsidiaryId,
} from './types'

export const DRIFT_SUBSIDIARY: SubsidiaryId = 'snab'
export const DRIFT_EXPECTED = 'Сумма_НДС'
export const DRIFT_ACTUAL = 'НДС_итого_нов'

export function applySchemaDrift(extracts: RawExtract[], driftEnabled: boolean): RawExtract[] {
  if (!driftEnabled) {
    return extracts.map((extract) => ({
      ...extract,
      headers: [...extract.headers],
      rows: extract.rows.map((row) => ({ ...row })),
    }))
  }

  return extracts.map((extract) => {
    if (extract.subsidiaryId !== DRIFT_SUBSIDIARY) {
      return {
        ...extract,
        headers: [...extract.headers],
        rows: extract.rows.map((row) => ({ ...row })),
      }
    }

    const headers = extract.headers.map((header) =>
      header === DRIFT_EXPECTED ? DRIFT_ACTUAL : header,
    )
    const rows = extract.rows.map((row) => {
      const next: Record<string, string> = {}
      for (const [key, value] of Object.entries(row)) {
        next[key === DRIFT_EXPECTED ? DRIFT_ACTUAL : key] = value
      }
      return next
    })
    return { ...extract, headers, rows }
  })
}

export function checkSchema(extracts: RawExtract[]): SchemaGate {
  for (const extract of extracts) {
    const subsidiary = SUBSIDIARIES.find((item) => item.id === extract.subsidiaryId)
    const subsidiaryName = subsidiary?.name ?? extract.subsidiaryId

    for (const expected of CANONICAL_HEADERS) {
      if (!extract.headers.includes(expected)) {
        const actualColumn =
          extract.headers.find((header) => !(CANONICAL_HEADERS as readonly string[]).includes(header)) ??
          '(колонка отсутствует)'
        const failure: SchemaFailure = {
          ok: false,
          subsidiaryId: extract.subsidiaryId,
          subsidiaryName,
          filename: extract.filename,
          expectedColumn: expected,
          actualColumn,
          message: `Утренняя проверка схемы: файл ${extract.filename} (${subsidiaryName}) не содержит колонку «${expected}». Найдена колонка «${actualColumn}». Сверка и журнал остановлены.`,
        }
        return failure
      }
    }

    for (const header of extract.headers) {
      if (!(CANONICAL_HEADERS as readonly string[]).includes(header)) {
        const failure: SchemaFailure = {
          ok: false,
          subsidiaryId: extract.subsidiaryId,
          subsidiaryName,
          filename: extract.filename,
          expectedColumn: DRIFT_EXPECTED,
          actualColumn: header,
          message: `Утренняя проверка схемы: файл ${extract.filename} (${subsidiaryName}) содержит неизвестную колонку «${header}». Сверка и журнал остановлены.`,
        }
        return failure
      }
    }
  }

  return {
    ok: true,
    checkedFiles: extracts.map((extract) => extract.filename),
  }
}
