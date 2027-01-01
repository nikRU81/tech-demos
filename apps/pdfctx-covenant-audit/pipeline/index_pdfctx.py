"""Index the synthetic PDFs with pdfctx and export a static corpus JSON."""

from __future__ import annotations

import json
import math
import shutil
from pathlib import Path

import pypdfium2 as pdfium
from pdfctx.indexer import IndexOptions, index_file
from pdfctx.store import Store

ROOT = Path(__file__).resolve().parent
APP = ROOT.parent
DOCS = APP / "public" / "docs"
INDEX_DIR = APP / "public" / "index"
DB_PATH = ROOT / ".pdfctx" / "index.db"

SLUGS = {
    "facility-agreement.pdf": "facility",
    "financial-statements.pdf": "statements",
    "capex-covenant-pack.pdf": "capex",
}


def tokens(text: str) -> int:
    return math.ceil(len(text) / 4) if text else 0


def page_size(path: Path) -> tuple[float, float, int]:
    pdf = pdfium.PdfDocument(str(path))
    try:
        page = pdf[0]
        size = (float(page.get_width()), float(page.get_height()), len(pdf))
        page.close()
        return size
    finally:
        pdf.close()


def page_words(path: Path, page_no: int) -> list[dict]:
    pdf = pdfium.PdfDocument(str(path))
    try:
        page = pdf[page_no - 1]
        height = page.get_height()
        textpage = page.get_textpage()
        words: list[dict] = []
        chars: list[str] = []
        box = [0.0, 0.0, 0.0, 0.0]
        started = False

        def flush() -> None:
            nonlocal started
            if chars:
                words.append(
                    {
                        "text": "".join(chars),
                        "x0": round(box[0], 1),
                        "top": round(box[1], 1),
                        "x1": round(box[2], 1),
                        "bottom": round(box[3], 1),
                    }
                )
            chars.clear()
            started = False

        for i in range(textpage.count_chars()):
            raw = textpage.get_text_range(i, 1)
            if not raw or raw.isspace():
                flush()
                continue
            left, bottom, right, top = textpage.get_charbox(i, loose=True)
            c_top, c_bottom = height - top, height - bottom
            if started and (abs(c_top - box[1]) > 3 or left - box[2] > 2.4):
                flush()
            if not started:
                box[:] = [left, c_top, right, c_bottom]
                started = True
            else:
                box[0] = min(box[0], left)
                box[1] = min(box[1], c_top)
                box[2] = max(box[2], right)
                box[3] = max(box[3], c_bottom)
            chars.append(raw)
        flush()
        textpage.close()
        page.close()
        return words
    finally:
        pdf.close()


def union(boxes: list[tuple[float, float, float, float]]) -> list[float]:
    return [
        round(min(b[0] for b in boxes), 1),
        round(min(b[1] for b in boxes), 1),
        round(max(b[2] for b in boxes), 1),
        round(max(b[3] for b in boxes), 1),
    ]


def line_groups(words: list[dict]) -> list[list[dict]]:
    lines: list[list[dict]] = []
    for word in sorted(words, key=lambda w: ((w["top"] + w["bottom"]) / 2, w["x0"])):
        mid = (word["top"] + word["bottom"]) / 2
        if lines:
            last = lines[-1]
            last_mid = (last[0]["top"] + last[0]["bottom"]) / 2
            if abs(mid - last_mid) <= 3.2:
                last.append(word)
                continue
        lines.append([word])
    for line in lines:
        line.sort(key=lambda w: w["x0"])
    return lines


def split_label_words(line: list[dict], label: str) -> tuple[list[dict], list[dict]]:
    taken: list[dict] = []
    joined = ""
    for index, word in enumerate(line):
        taken.append(word)
        joined = " ".join(item["text"] for item in taken)
        if joined == label:
            return taken, line[index + 1 :]
        if not label.startswith(joined):
            break
    return [], line


def take_value_words(words: list[dict], value: str) -> list[dict]:
    target = value.replace(" ", "")
    for start in range(len(words)):
        group: list[dict] = []
        compact = ""
        for word in words[start:]:
            group.append(word)
            compact += word["text"].replace(" ", "")
            if compact == target:
                return group
            if not target.startswith(compact):
                break
    return []


def enrich_rows(path: Path, block: dict) -> list[dict]:
    if block["kind"] != "table" or not block.get("rows"):
        return []
    words = page_words(path, block["page"])
    lines = line_groups(words)
    used: set[int] = set()
    out: list[dict] = []
    header = block.get("header") or []
    table_top = float(block["bbox"][1])
    table_bottom = float(block["bbox"][3])
    for row_index, row in enumerate(block["rows"]):
        label = (row[0] if row else "").strip()
        values = [str(v) for v in row[1:]]
        match = None
        for i, line in enumerate(lines):
            if i in used:
                continue
            mid = (line[0]["top"] + line[0]["bottom"]) / 2
            if mid < table_top - 4 or mid > table_bottom + 4:
                continue
            text = " ".join(w["text"] for w in line)
            rest = text[len(label) :].strip() if label and text.startswith(label) else None
            if rest is None or not (not rest or rest[0].isdigit() or rest[0] in "(-—–"):
                continue
            compact = text.replace(" ", "")
            expected = [v.replace(" ", "") for v in values if v not in {"—", "-", "–"}]
            if expected and not any(item in compact for item in expected):
                continue
            match = i
            break
        if match is None:
            bbox = block["bbox"]
            cells = [{"text": label, "bbox": bbox, "role": "label"}]
            for n, value in enumerate(values):
                cells.append({"text": value, "bbox": bbox, "role": header[n] if n < len(header) else f"col{n+1}"})
            out.append(
                {
                    "blockId": block["id"],
                    "rowIndex": row_index,
                    "label": label,
                    "values": values,
                    "page": block["page"],
                    "bbox": bbox,
                    "cells": cells,
                }
            )
            continue
        used.add(match)
        line = lines[match]
        bbox = union([(w["x0"], w["top"], w["x1"], w["bottom"]) for w in line])
        cells = []
        label_words, value_words = split_label_words(line, label)
        if label_words:
            cells.append(
                {
                    "text": label,
                    "bbox": union([(w["x0"], w["top"], w["x1"], w["bottom"]) for w in label_words]),
                    "role": "label",
                }
            )
        unused = list(value_words)
        for n, value in enumerate(values):
            group = take_value_words(unused, value)
            unused = [word for word in unused if word not in group]
            cells.append(
                {
                    "text": value,
                    "bbox": union([(w["x0"], w["top"], w["x1"], w["bottom"]) for w in group]) if group else bbox,
                    "role": header[n] if n < len(header) else f"col{n+1}",
                }
            )
        out.append(
            {
                "blockId": block["id"],
                "rowIndex": row_index,
                "label": label,
                "values": values,
                "page": block["page"],
                "bbox": bbox,
                "cells": cells,
            }
        )
    return out


def section_span(sections: list[dict], blocks: list[dict], section: dict, pages: int) -> tuple[int, int, int]:
    children = [s for s in sections if s["parentId"] == section["id"]]
    owned = [b for b in blocks if b["sectionId"] == section["id"]]
    start = section["page"]
    end = start
    token_sum = 0
    for block in owned:
        end = max(end, block["page"])
        token_sum += block["tokens"]
    for child in children:
        c_start, c_end, c_tokens = section_span(sections, blocks, child, pages)
        end = max(end, c_end)
        token_sum += c_tokens
        start = min(start, c_start)
    if not owned and not children:
        end = start
    return start, min(end, pages), token_sum


def export_corpus(pdf_paths: list[Path]) -> dict:
    if DB_PATH.exists():
        DB_PATH.unlink()
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    store = Store(DB_PATH)
    options = IndexOptions()
    documents = []
    sections = []
    blocks = []
    units = []
    rows = []
    path_by_id: dict[str, Path] = {}

    for path in pdf_paths:
        row = index_file(store, path, options)
        if row.status != "ok":
            raise SystemExit(f"{path.name}: {row.status} {row.error}")
        width, height, pages = page_size(path)
        slug = SLUGS[path.name]
        path_by_id[row.id] = path
        doc_sections = store.sections_for(row.id)
        doc_blocks = store.blocks_for(row.id)
        block_dicts = []
        for block in doc_blocks:
            item = {
                "id": block.id,
                "docId": block.doc_id,
                "idx": block.idx,
                "sectionId": block.section_id,
                "kind": block.kind,
                "page": block.page,
                "bbox": list(block.bbox),
                "text": block.text,
                "tokens": block.tokens,
                "header": block.header,
                "rows": block.rows,
                "caption": block.caption,
                "leadIn": block.lead_in,
            }
            block_dicts.append(item)
            blocks.append(item)
            rows.extend(enrich_rows(path, item))
        section_dicts = []
        for section in doc_sections:
            section_dicts.append(
                {
                    "id": section.id,
                    "docId": section.doc_id,
                    "idx": section.idx,
                    "parentId": section.parent_id,
                    "level": section.level,
                    "title": section.title,
                    "page": section.page,
                    "pageEnd": section.page,
                    "tokens": 0,
                }
            )
        for section in section_dicts:
            start, end, token_sum = section_span(section_dicts, block_dicts, section, pages)
            section["page"] = start
            section["pageEnd"] = end
            section["tokens"] = token_sum
        sections.extend(section_dicts)
        unit_rows = store.db.execute(
            "SELECT id, doc_id, block_id, kind, text, context, page FROM units WHERE doc_id=? ORDER BY rowid",
            (row.id,),
        )
        row_by_unit_text = {(r["blockId"], r["label"]): r for r in rows if r["blockId"]}
        block_by_id = {b["id"]: b for b in block_dicts}
        for unit in unit_rows:
            block = block_by_id[unit["block_id"]]
            bbox = list(block["bbox"])
            row_index = None
            if unit["kind"] == "row":
                label = unit["text"].split(" | ", 1)[0]
                if " › " in label:
                    label = label.split(" › ", 1)[1]
                found = row_by_unit_text.get((unit["block_id"], label))
                if found is None:
                    for candidate in rows:
                        if candidate["blockId"] == unit["block_id"] and candidate["label"] and candidate["label"] in unit["text"]:
                            found = candidate
                            break
                if found:
                    bbox = found["bbox"]
                    row_index = found["rowIndex"]
            units.append(
                {
                    "id": unit["id"],
                    "docId": unit["doc_id"],
                    "blockId": unit["block_id"],
                    "kind": unit["kind"],
                    "text": unit["text"],
                    "context": unit["context"],
                    "page": unit["page"],
                    "bbox": bbox,
                    "rowIndex": row_index,
                    "tokens": tokens(unit["text"]),
                }
            )
        documents.append(
            {
                "id": row.id,
                "slug": slug,
                "title": row.title,
                "file": f"docs/{path.name}",
                "pages": pages,
                "pageWidth": width,
                "pageHeight": height,
                "tokens": sum(b["tokens"] for b in block_dicts),
                "sha256": row.sha256,
            }
        )

    store.close()
    return {
        "version": 1,
        "pdfctxVersion": "0.4.1",
        "bboxUnits": "PDF points, origin top-left",
        "documents": documents,
        "sections": sections,
        "blocks": blocks,
        "units": units,
        "rows": rows,
        "corpusTokens": sum(d["tokens"] for d in documents),
    }


def assert_index(corpus: dict) -> None:
    tables = [b for b in corpus["blocks"] if b["kind"] == "table"]
    if len(tables) < 8:
        raise SystemExit(f"expected at least 8 tables, got {len(tables)}")
    labels = {row["label"] for row in corpus["rows"]}
    for needed in ("Чистый долг", "EBITDA", "DSCR", "Денежные средства", "Итого CAPEX"):
        if needed not in labels:
            raise SystemExit(f"missing table row {needed}")
    capex_limit = next(row for row in corpus["rows"] if row["label"] == "Лимит CAPEX 2026")
    threshold = next(cell for cell in capex_limit["cells"] if cell["role"] == "Порог")
    if threshold["text"] != "8,400" or threshold["bbox"][0] < 300:
        raise SystemExit(f"CAPEX threshold box landed on the label year: {threshold}")
    if not any(u["kind"] == "row" and u["bbox"][3] - u["bbox"][1] < 20 for u in corpus["units"]):
        raise SystemExit("row units kept the whole-table box")
    for doc in corpus["documents"]:
        if doc["pages"] < 2:
            raise SystemExit(f"{doc['file']} is not multi-page")


def main() -> None:
    pdf_paths = [DOCS / name for name in SLUGS]
    for path in pdf_paths:
        if not path.exists():
            raise SystemExit(f"missing {path}")
    corpus = export_corpus(pdf_paths)
    assert_index(corpus)
    INDEX_DIR.mkdir(parents=True, exist_ok=True)
    out = INDEX_DIR / "corpus.json"
    out.write_text(json.dumps(corpus, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"wrote {out} docs={len(corpus['documents'])} tables={sum(1 for b in corpus['blocks'] if b['kind']=='table')} rows={len(corpus['rows'])}")


if __name__ == "__main__":
    main()
