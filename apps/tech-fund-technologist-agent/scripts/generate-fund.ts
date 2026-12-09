import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { FundPart, MaterialGroup, PartType } from "../src/features/fund/types";
import type { TechCardExtraction } from "../src/features/techcard/types";
import { OK_FLANGE_005, OK_VTULKA_015 } from "./reference-cards";

const SEED = 0x4b1d_0f47;
const OUT = join(import.meta.dir, "../src/data/fund/fund.json");

function mulberry32(seed: number): () => number {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(SEED);

function pick<T>(arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}

function field<T>(value: T) {
  return { value, confidence: 1 as const };
}

function cloneCard(
  base: TechCardExtraction,
  designation: string,
  material: string,
  fundId: string,
): TechCardExtraction {
  return {
    ...base,
    cardId: fundId,
    part: {
      name: field(base.part.name.value),
      designation: field(designation),
      material: field(material),
    },
    operations: base.operations.map((op) => ({
      ...op,
      name: field(op.name.value),
      equipment: op.equipment ? field(op.equipment.value) : null,
      tooling: op.tooling.map((t) => field(t.value)),
      materials: op.materials.map((m) => ({
        name: field(m.name.value),
        qty: field(m.qty.value),
        unit: field(m.unit.value),
      })),
      transitions: op.transitions.map((tr) => ({
        ...tr,
        text: field(tr.text.value),
        timeMin: tr.timeMin ? field(tr.timeMin.value) : null,
      })),
      setupTimeMin: op.setupTimeMin ? field(op.setupTimeMin.value) : null,
      pieceTimeMin: op.pieceTimeMin ? field(op.pieceTimeMin.value) : null,
    })),
    declaredTotalTimeMin: base.declaredTotalTimeMin
      ? field(base.declaredTotalTimeMin.value)
      : null,
  };
}

function genericFlangeCard(
  designation: string,
  material: string,
  fundId: string,
): TechCardExtraction {
  return cloneCard(OK_FLANGE_005, designation, material, fundId);
}

function genericBushingCard(
  designation: string,
  material: string,
  fundId: string,
): TechCardExtraction {
  return cloneCard(OK_VTULKA_015, designation, material, fundId);
}

function genericShaftCard(
  designation: string,
  material: string,
  fundId: string,
): TechCardExtraction {
  const card = cloneCard(OK_FLANGE_005, designation, material, fundId);
  card.part.name = field("Вал");
  card.operations = [
    {
      opNo: "005",
      name: field("Токарная черновая"),
      equipment: field("Токарный станок с ЧПУ 16К20Ф3"),
      tooling: [field("Резец проходной Т15К6")],
      materials: [
        {
          name: field("Заготовка круглая"),
          qty: field(8),
          unit: field("кг"),
        },
      ],
      transitions: [
        {
          no: 1,
          text: field("Точить по диаметру"),
          timeMin: field(6),
        },
      ],
      setupTimeMin: field(14),
      pieceTimeMin: field(12),
    },
    {
      opNo: "010",
      name: field("Токарная чистовая"),
      equipment: field("Токарный станок с ЧПУ 16К20Ф3"),
      tooling: [field("Резец подрезной")],
      materials: [],
      transitions: [
        {
          no: 1,
          text: field("Доводка шеек"),
          timeMin: field(5),
        },
      ],
      setupTimeMin: field(10),
      pieceTimeMin: field(8),
    },
    {
      opNo: "015",
      name: field("Фрезерная пазов"),
      equipment: field("Фрезерный станок 6Р82"),
      tooling: [field("Фреза дисковая")],
      materials: [],
      transitions: [
        {
          no: 1,
          text: field("Вырезать шпоночный паз"),
          timeMin: field(7),
        },
      ],
      setupTimeMin: field(12),
      pieceTimeMin: field(6),
    },
    {
      opNo: "020",
      name: field("Контрольная"),
      equipment: field("Измерительный стол"),
      tooling: [field("Микрометр")],
      materials: [],
      transitions: [
        {
          no: 1,
          text: field("Контроль длин и диаметров"),
          timeMin: field(4),
        },
      ],
      setupTimeMin: field(3),
      pieceTimeMin: field(3),
    },
  ];
  return card;
}

function genericCoverCard(
  designation: string,
  material: string,
  fundId: string,
): TechCardExtraction {
  const card = genericFlangeCard(designation, material, fundId);
  card.operations[0].name = field("Токарная с ЧПУ");
  card.operations.push({
    opNo: "025",
    name: field("Покрытие лакокрасочное"),
    equipment: field("Камера окраски"),
    tooling: [field("Пистолет распылительный")],
    materials: [
      {
        name: field("Грунт-эмаль"),
        qty: field(0.2),
        unit: field("кг"),
      },
    ],
    transitions: [
      {
        no: 1,
        text: field("Нанести покрытие"),
        timeMin: field(10),
      },
    ],
    setupTimeMin: field(15),
    pieceTimeMin: field(12),
  });
  return card;
}

function makePart(
  partType: PartType,
  designation: string,
  outer: number,
  material: string,
  group: MaterialGroup,
  year: number,
  extras?: Partial<FundPart["features"]>,
): FundPart {
  const slug = designation.replace(/\s+/g, "-").toLowerCase();
  const fundId = `fund-${slug}`;
  let card: TechCardExtraction;
  switch (partType) {
    case "flange":
      card = genericFlangeCard(designation, material, fundId);
      break;
    case "bushing":
      card = genericBushingCard(designation, material, fundId);
      break;
    case "shaft":
      card = genericShaftCard(designation, material, fundId);
      break;
    case "cover":
      card = genericCoverCard(designation, material, fundId);
      break;
    default: {
      const _x: never = partType;
      throw new Error(String(_x));
    }
  }
  const massKg =
    extras?.massKg ??
  Math.round((outer / 100) * (rand() * 4 + 6) * 10) / 10;
  return {
    fundId,
    partType,
    designation,
    archiveYear: year,
    features: {
      outerDiameterMm: outer,
      innerDiameterMm: extras?.innerDiameterMm ?? null,
      lengthMm: extras?.lengthMm ?? null,
      massKg,
      material,
      materialGroup: group,
      tolerance: extras?.tolerance ?? pick(["h11", "H8", "h9", null]),
    },
    card,
  };
}

const flangeSizes = [
  180, 185, 190, 195, 200, 205, 210, 215, 220, 250, 260, 265, 270, 275, 280, 285,
];
const bushSizes = [25, 28, 32, 35, 38, 40, 42, 45, 48, 50, 55, 60];
const shaftSizes = [50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105];
const coverSizes = [120, 130, 140, 150, 160, 170, 180, 190];

const parts: FundPart[] = [];

function flangeMaterial(d: number): { material: string; group: MaterialGroup } {
  if (d === 220 || d === 260) {
    return { material: "Сталь 40Х", group: "alloy_steel" };
  }
  if (d === 250) {
    return { material: "Сталь 45", group: "carbon_steel" };
  }
  const alt = pick(["Сталь 45", "Сталь 12Х18Н10Т", "АМг6"]);
  return {
    material: alt,
    group: alt.includes("12Х")
      ? "stainless"
      : alt.includes("АМг")
        ? "nonferrous"
        : "carbon_steel",
  };
}

for (const d of flangeSizes) {
  if (d === 200) {
    parts.push(
      makePart(
        "flange",
        "Фланец Ф-200",
        200,
        "Сталь 45",
        "carbon_steel",
        2010,
        { massKg: 8.2, tolerance: "h11" },
      ),
    );
    parts[parts.length - 1].card = cloneCard(
      OK_FLANGE_005,
      "Фланец Ф-200",
      "Сталь 45",
      parts[parts.length - 1].fundId,
    );
    continue;
  }
  const { material, group } = flangeMaterial(d);
  parts.push(
    makePart(
      "flange",
      `Фланец Ф-${d}`,
      d,
      material,
      group,
      2004 + Math.floor(rand() * 18),
    ),
  );
}

for (const d of bushSizes) {
  if (d === 40) {
    const p = makePart(
      "bushing",
      "Втулка В-40",
      40,
      "Бронза БрОФ10-1",
      "nonferrous",
      2012,
      { innerDiameterMm: 28, lengthMm: 55, massKg: 1.4 },
    );
    p.card = cloneCard(
      OK_VTULKA_015,
      "Втулка В-40",
      "Бронза БрОФ10-1",
      p.fundId,
    );
    parts.push(p);
    continue;
  }
  parts.push(
    makePart(
      "bushing",
      `Втулка В-${d}`,
      d,
      pick(["Сталь 45", "Сталь 40Х", "БрАЖ9-4"]),
      "carbon_steel",
      2005 + Math.floor(rand() * 16),
      {
        innerDiameterMm: Math.round(d * 0.55),
        lengthMm: Math.round(d * 1.2 + rand() * 10),
      },
    ),
  );
}

for (const d of shaftSizes) {
  parts.push(
    makePart(
      "shaft",
      `Вал В-${d}`,
      d,
      pick(["Сталь 45", "Сталь 40Х"]),
      d % 2 === 0 ? "carbon_steel" : "alloy_steel",
      2006 + Math.floor(rand() * 15),
      { lengthMm: Math.round(250 + rand() * 200), massKg: Math.round(d / 8) },
    ),
  );
}

for (const d of coverSizes) {
  parts.push(
    makePart(
      "cover",
      `Крышка К-${d}`,
      d,
      d === 160 ? "Чугун СЧ20" : pick(["Чугун СЧ20", "Сталь 45", "АМг6"]),
      d === 160 ? "cast_iron" : pick(["cast_iron", "carbon_steel", "nonferrous"]),
      2008 + Math.floor(rand() * 12),
    ),
  );
}

parts.sort((a, b) => a.fundId.localeCompare(b.fundId));

if (parts.length !== 48) {
  throw new Error(`Expected 48 parts, got ${parts.length}`);
}

mkdirSync(join(import.meta.dir, "../src/data/fund"), { recursive: true });
writeFileSync(OUT, `${JSON.stringify(parts, null, 2)}\n`, "utf8");
console.log(`Wrote ${parts.length} parts to ${OUT}`);