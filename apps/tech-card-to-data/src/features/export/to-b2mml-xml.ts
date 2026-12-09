import { validate } from "@/features/techcard/validate";
import { timeToMinutes } from "@/features/techcard/normalize-units";
import type { Operation, TechCardExtraction } from "@/features/techcard/types";

const NS = "http://www.mesa.org/xml/B2MML";

export function minutesToXsdDuration(totalMinutes: number): string {
  const sign = totalMinutes < 0 ? "-" : "";
  const abs = Math.abs(totalMinutes);
  const wholeMin = Math.floor(abs);
  const seconds = Math.round((abs - wholeMin) * 60);
  if (seconds === 0) {
    return `${sign}PT${wholeMin}M`;
  }
  return `${sign}PT${wholeMin}M${seconds}S`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function operationDurationMin(op: Operation): number {
  const tpz = op.setupTimeMin?.value ?? 0;
  const tsht = op.pieceTimeMin?.value ?? 0;
  return tpz + tsht;
}

function transitionDurationMin(
  tr: Operation["transitions"][number],
): number {
  if (tr.timeMin?.value == null) return 0;
  return timeToMinutes(tr.timeMin.value, tr.rawUnit ?? "мин").minutes;
}

function renderParameter(id: string, value: string, indent: string): string {
  return `${indent}<ParameterSpecification>
${indent}  <ID>${escapeXml(id)}</ID>
${indent}  <Value>
${indent}    <ValueString>${escapeXml(value)}</ValueString>
${indent}  </Value>
${indent}</ParameterSpecification>`;
}

function renderTransitionChild(
  op: Operation,
  tr: Operation["transitions"][number],
  indent: string,
): string {
  const id = `${op.opNo}.${tr.no}`;
  const dur = transitionDurationMin(tr);
  return `${indent}<OperationsSegmentChild>
${indent}  <ID>${escapeXml(id)}</ID>
${indent}  <Description>${escapeXml(tr.text.value)}</Description>
${indent}  <Duration>${minutesToXsdDuration(dur)}</Duration>
${indent}</OperationsSegmentChild>`;
}

function renderOperationSegment(
  op: Operation,
  reviewParamIds: string[],
  reviewParamValues: string[],
  indent: string,
): string {
  const children = op.transitions
    .map((tr) => renderTransitionChild(op, tr, `${indent}  `))
    .join("\n");

  const equipmentXml = op.equipment
    ? `${indent}  <EquipmentSpecification>
${indent}    <ID>EQ-${escapeXml(op.opNo)}</ID>
${indent}    <Description>${escapeXml(op.equipment.value)}</Description>
${indent}  </EquipmentSpecification>`
    : "";

  const toolingXml = op.tooling
    .map(
      (t, i) => `${indent}  <MaterialSpecification>
${indent}    <ID>TOOL-${escapeXml(op.opNo)}-${i + 1}</ID>
${indent}    <Description>${escapeXml(t.value)}</Description>
${indent}    <MaterialUse>Consumable</MaterialUse>
${indent}  </MaterialSpecification>`,
    )
    .join("\n");

  const materialsXml = op.materials
    .map(
      (m, i) => `${indent}  <MaterialSpecification>
${indent}    <ID>MAT-${escapeXml(op.opNo)}-${i + 1}</ID>
${indent}    <Description>${escapeXml(m.name.value)}</Description>
${indent}    <MaterialUse>Consumed</MaterialUse>
${indent}    <Quantity>
${indent}      <QuantityString>${escapeXml(String(m.qty.value))}</QuantityString>
${indent}      <UnitOfMeasure>${escapeXml(m.unit.value)}</UnitOfMeasure>
${indent}    </Quantity>
${indent}  </MaterialSpecification>`,
    )
    .join("\n");

  const params = reviewParamIds
    .map((id, i) =>
      renderParameter(id, reviewParamValues[i] ?? "flagged", `${indent}  `),
    )
    .join("\n");

  return `${indent}<OperationsSegment>
${indent}  <ID>${escapeXml(op.opNo)}</ID>
${indent}  <Description>${escapeXml(op.name.value)}</Description>
${indent}  <Duration>${minutesToXsdDuration(operationDurationMin(op))}</Duration>
${params}
${equipmentXml}
${toolingXml}
${materialsXml}
${children}
${indent}</OperationsSegment>`;
}

export function toB2MmlXml(card: TechCardExtraction): string {
  const flags = validate(card);
  const reviewStatus = flags.length > 0 ? "needs_review" : "ok";

  const needsReviewParams = flags
    .filter((f) => f.fieldPath)
    .map((f) => `NeedsReview:${f.fieldPath}`);

  const partId = card.part.designation.value;
  const infoId = `INFO-${card.cardId}`;

  const opSegments = card.operations
    .map((op, index) => {
      const opFlags = flags.filter(
        (f) => f.opNo === op.opNo && f.fieldPath,
      );
      const opReview = opFlags.map((f) => `NeedsReview:${f.fieldPath}`);
      if (index === 0) {
        opReview.unshift("ReviewStatus");
        if (needsReviewParams.length > 0) {
          opReview.push(...needsReviewParams);
        }
      }
      const paramValues =
        index === 0
          ? [
              reviewStatus,
              ...opFlags.map(() => "flagged"),
              ...needsReviewParams.map(() => "review"),
            ]
          : opFlags.map(() => "flagged");
      return renderOperationSegment(op, opReview, paramValues, "        ");
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<OperationsDefinitionInformation xmlns="${NS}">
  <ID>${escapeXml(infoId)}</ID>
  <Description>${escapeXml(card.documentTitle)}</Description>
  <OperationsDefinition>
    <ID>${escapeXml(partId)}</ID>
    <Description>${escapeXml(card.part.name.value)}; ${escapeXml(card.part.material.value)}</Description>
${opSegments}
  </OperationsDefinition>
</OperationsDefinitionInformation>
`;
}