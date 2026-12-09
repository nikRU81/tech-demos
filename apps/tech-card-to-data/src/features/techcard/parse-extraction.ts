import type {
  Field,
  Operation,
  TechCardExtraction,
} from "./types";

function clampConfidence(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function parseField<T>(
  value: unknown,
  parseValue: (v: unknown) => T,
): Field<T> | null {
  if (typeof value !== "object" || value === null) return null;
  const obj = value as Record<string, unknown>;
  if (!("value" in obj) || !("confidence" in obj)) return null;
  if (!isFiniteNumber(obj.confidence)) return null;
  return {
    value: parseValue(obj.value),
    confidence: clampConfidence(obj.confidence),
  };
}

function parseStringField(value: unknown): Field<string> | null {
  return parseField(value, (v) => {
    if (typeof v !== "string") throw new Error("ожидалась строка");
    return v;
  });
}

function parseNumberField(value: unknown): Field<number> | null {
  return parseField(value, (v) => {
    if (!isFiniteNumber(v)) throw new Error("ожидалось число");
    return v;
  });
}

function parseTransition(value: unknown): Operation["transitions"][number] | null {
  if (typeof value !== "object" || value === null) return null;
  const t = value as Record<string, unknown>;
  if (!isFiniteNumber(t.no)) return null;
  const text = parseStringField(t.text);
  if (!text) return null;
  let timeMin: Field<number> | null = null;
  if (t.timeMin != null) {
    timeMin = parseNumberField(t.timeMin);
    if (!timeMin && t.timeMin !== null) return null;
  }
  const rawUnit =
    typeof t.rawUnit === "string" ? t.rawUnit : undefined;
  return { no: t.no, text, timeMin, rawUnit };
}

function parseOperation(value: unknown): Operation | null {
  if (typeof value !== "object" || value === null) return null;
  const op = value as Record<string, unknown>;
  if (typeof op.opNo !== "string") return null;
  const name = parseStringField(op.name);
  if (!name) return null;

  let equipment: Field<string> | null = null;
  if (op.equipment != null) {
    equipment = parseStringField(op.equipment);
    if (!equipment && op.equipment !== null) return null;
  }

  if (!Array.isArray(op.tooling)) return null;
  const tooling: Field<string>[] = [];
  for (const item of op.tooling) {
    const f = parseStringField(item);
    if (!f) return null;
    tooling.push(f);
  }

  if (!Array.isArray(op.materials)) return null;
  const materials: Operation["materials"] = [];
  for (const m of op.materials) {
    if (typeof m !== "object" || m === null) return null;
    const mat = m as Record<string, unknown>;
    const mName = parseStringField(mat.name);
    const qty = parseNumberField(mat.qty);
    const unit = parseStringField(mat.unit);
    if (!mName || !qty || !unit) return null;
    materials.push({ name: mName, qty, unit });
  }

  if (!Array.isArray(op.transitions)) return null;
  const transitions: Operation["transitions"] = [];
  for (const tr of op.transitions) {
    const parsed = parseTransition(tr);
    if (!parsed) return null;
    transitions.push(parsed);
  }

  let setupTimeMin: Field<number> | null = null;
  if (op.setupTimeMin != null) {
    setupTimeMin = parseNumberField(op.setupTimeMin);
    if (!setupTimeMin && op.setupTimeMin !== null) return null;
  }

  let pieceTimeMin: Field<number> | null = null;
  if (op.pieceTimeMin != null) {
    pieceTimeMin = parseNumberField(op.pieceTimeMin);
    if (!pieceTimeMin && op.pieceTimeMin !== null) return null;
  }

  return {
    opNo: op.opNo,
    name,
    equipment,
    tooling,
    materials,
    transitions,
    setupTimeMin,
    pieceTimeMin,
  };
}

export function parseTechCardExtraction(value: unknown): TechCardExtraction {
  if (typeof value !== "object" || value === null) {
    throw new Error("Ответ модели не похож на техкарту: ожидался объект");
  }
  const root = value as Record<string, unknown>;
  if (typeof root.cardId !== "string") {
    throw new Error("Отсутствует cardId");
  }
  if (typeof root.documentTitle !== "string") {
    throw new Error("Отсутствует documentTitle");
  }
  if (typeof root.part !== "object" || root.part === null) {
    throw new Error("Отсутствует part");
  }
  const partObj = root.part as Record<string, unknown>;
  const partName = parseStringField(partObj.name);
  const designation = parseStringField(partObj.designation);
  const material = parseStringField(partObj.material);
  if (!partName || !designation || !material) {
    throw new Error("Некорректные поля детали");
  }

  let declaredTotalTimeMin: Field<number> | null = null;
  if (root.declaredTotalTimeMin != null) {
    declaredTotalTimeMin = parseNumberField(root.declaredTotalTimeMin);
    if (!declaredTotalTimeMin) {
      throw new Error("Некорректное declaredTotalTimeMin");
    }
  }

  if (!Array.isArray(root.operations) || root.operations.length === 0) {
    throw new Error("Ожидался непустой массив operations");
  }
  const operations: Operation[] = [];
  for (const op of root.operations) {
    const parsed = parseOperation(op);
    if (!parsed) {
      throw new Error("Операция не соответствует схеме");
    }
    operations.push(parsed);
  }

  return {
    cardId: root.cardId,
    documentTitle: root.documentTitle,
    part: { name: partName, designation, material },
    declaredTotalTimeMin,
    operations,
  };
}