export type Confidence = number;

export type Field<T> = { value: T; confidence: Confidence };

export type TechCardExtraction = {
  cardId: string;
  documentTitle: string;
  part: {
    name: Field<string>;
    designation: Field<string>;
    material: Field<string>;
  };
  declaredTotalTimeMin: Field<number> | null;
  operations: Operation[];
};

export type Operation = {
  opNo: string;
  name: Field<string>;
  equipment: Field<string> | null;
  tooling: Field<string>[];
  materials: { name: Field<string>; qty: Field<number>; unit: Field<string> }[];
  transitions: {
    no: number;
    text: Field<string>;
    timeMin: Field<number> | null;
    rawUnit?: string;
  }[];
  setupTimeMin: Field<number> | null;
  pieceTimeMin: Field<number> | null;
};

export type ValidationSeverity = "error" | "warning";

export type ValidationFlag = {
  severity: ValidationSeverity;
  opNo: string | null;
  fieldPath: string | null;
  code: string;
  message: string;
};