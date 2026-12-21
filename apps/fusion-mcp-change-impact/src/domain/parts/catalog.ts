import type { PartDefinition } from "@/domain/types";

export const PARTS: PartDefinition[] = [
  {
    id: "kn180",
    designation: "КН-180",
    title: "Корпус насосного узла КН-180",
    unitBudgetRub: 52_000,
    batchBudgetRub: 13_500_000,
    revisionABaseline: {
      kind: "housing",
      wallThicknessMm: 12,
      outerDiaMm: 320,
      innerDiaMm: 260,
      lengthMm: 480,
      ribCount: 0,
      materialId: "steel45",
    },
    paramSchema: [
      {
        key: "wallThicknessMm",
        label: "Толщина стенки",
        type: "number",
        min: 8,
        max: 24,
        step: 1,
        unit: "мм",
      },
      {
        key: "outerDiaMm",
        label: "Наружный Ø",
        type: "number",
        min: 280,
        max: 380,
        step: 5,
        unit: "мм",
      },
      {
        key: "lengthMm",
        label: "Длина корпуса",
        type: "number",
        min: 360,
        max: 560,
        step: 10,
        unit: "мм",
      },
      {
        key: "ribCount",
        label: "Рёбра жёсткости",
        type: "number",
        min: 0,
        max: 8,
        step: 1,
        unit: "шт.",
      },
      { key: "materialId", label: "Марка материала", type: "material" },
    ],
    presets: [
      {
        id: "kn-wall-16",
        label: "Увеличить толщину стенки 12 → 16 мм",
        apply: (base) =>
          base.kind === "housing"
            ? { ...base, wallThicknessMm: 16 }
            : base,
      },
      {
        id: "kn-ribs-4",
        label: "Добавить 4 ребра жёсткости",
        apply: (base) =>
          base.kind === "housing" ? { ...base, ribCount: 4 } : base,
      },
      {
        id: "kn-od-340",
        label: "Увеличить наружный Ø до 340 мм",
        apply: (base) =>
          base.kind === "housing" ? { ...base, outerDiaMm: 340 } : base,
      },
      {
        id: "kn-material-short",
        label: "Заменить сталь 45 на 09Г2С и укоротить корпус на 40 мм",
        apply: (base) =>
          base.kind === "housing"
            ? {
                ...base,
                materialId: "steel09g2s",
                lengthMm: base.lengthMm - 40,
              }
            : base,
      },
    ],
  },
  {
    id: "fp240",
    designation: "ФП-240",
    title: "Фланец переходной ФП-240",
    unitBudgetRub: 9_800,
    batchBudgetRub: 2_600_000,
    revisionABaseline: {
      kind: "flange",
      outerDiaMm: 240,
      thicknessMm: 28,
      holeCount: 8,
      holeDiaMm: 22,
      hubDiaMm: 120,
      materialId: "steel45",
    },
    paramSchema: [
      {
        key: "thicknessMm",
        label: "Толщина диска",
        type: "number",
        min: 18,
        max: 40,
        step: 1,
        unit: "мм",
      },
      {
        key: "holeCount",
        label: "Число отверстий",
        type: "number",
        min: 4,
        max: 12,
        step: 1,
        unit: "шт.",
      },
      {
        key: "outerDiaMm",
        label: "Наружный Ø",
        type: "number",
        min: 200,
        max: 280,
        step: 5,
        unit: "мм",
      },
      { key: "materialId", label: "Марка материала", type: "material" },
    ],
    presets: [
      {
        id: "fp-thick-34",
        label: "Увеличить толщину диска 28 → 34 мм",
        apply: (base) =>
          base.kind === "flange" ? { ...base, thicknessMm: 34 } : base,
      },
      {
        id: "fp-holes-10",
        label: "Добавить 2 отверстия (8 → 10)",
        apply: (base) =>
          base.kind === "flange" ? { ...base, holeCount: 10 } : base,
      },
      {
        id: "fp-od-260",
        label: "Увеличить наружный Ø до 260 мм",
        apply: (base) =>
          base.kind === "flange" ? { ...base, outerDiaMm: 260 } : base,
      },
      {
        id: "fp-09g2s",
        label: "Заменить сталь 45 на 09Г2С",
        apply: (base) =>
          base.kind === "flange" ? { ...base, materialId: "steel09g2s" } : base,
      },
    ],
  },
  {
    id: "ro420",
    designation: "РО-420",
    title: "Рама опоры РО-420",
    unitBudgetRub: 24_000,
    batchBudgetRub: 22_000_000,
    revisionABaseline: {
      kind: "frame",
      lengthMm: 1_420,
      widthMm: 680,
      heightMm: 420,
      tubeWallMm: 8,
      ribCount: 2,
      materialId: "steel09g2s",
    },
    paramSchema: [
      {
        key: "heightMm",
        label: "Высота рамы",
        type: "number",
        min: 320,
        max: 520,
        step: 10,
        unit: "мм",
      },
      {
        key: "tubeWallMm",
        label: "Толщина стенки трубы",
        type: "number",
        min: 6,
        max: 14,
        step: 1,
        unit: "мм",
      },
      {
        key: "ribCount",
        label: "Поперечные рёбра",
        type: "number",
        min: 0,
        max: 6,
        step: 1,
        unit: "шт.",
      },
      { key: "materialId", label: "Марка материала", type: "material" },
    ],
    presets: [
      {
        id: "ro-wall-10",
        label: "Увеличить толщину стенки трубы 8 → 10 мм",
        apply: (base) =>
          base.kind === "frame" ? { ...base, tubeWallMm: 10 } : base,
      },
      {
        id: "ro-ribs-4",
        label: "Добавить 2 поперечных ребра (2 → 4)",
        apply: (base) =>
          base.kind === "frame" ? { ...base, ribCount: 4 } : base,
      },
      {
        id: "ro-height-460",
        label: "Повысить раму до 460 мм",
        apply: (base) =>
          base.kind === "frame" ? { ...base, heightMm: 460 } : base,
      },
      {
        id: "ro-al",
        label: "Заменить 09Г2С на алюминий 5083 (−15 % массы)",
        apply: (base) =>
          base.kind === "frame" ? { ...base, materialId: "al5083" } : base,
      },
    ],
  },
];

export function getPartById(id: string): PartDefinition | undefined {
  return PARTS.find((p) => p.id === id);
}