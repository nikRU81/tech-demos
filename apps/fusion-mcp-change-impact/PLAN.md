# PLAN — fusion-mcp-change-impact

Руководитель производства и проекта за минуту видит, как инженерная правка геометрии в 3D-модели (Autodesk Fusion через MCP) меняет объёмы материала, трудоёмкость и себестоимость партии — до запуска изменений в цех.

## Goal
One screen: pick a synthetic industrial part, compare Revision A vs B (presets + sliders), see live isometric geometry diff, structured Fusion MCP tool calls, and a side-by-side cost impact table with batch budget verdict — powered by local parametric geometry engine with optional `FUSION_MCP_URL` live MCP adapter.

## Single-user MVP
- Three parametric parts: «Корпус насосного узла КН-180», «Фланец переходной ФП-240», «Рама опоры РО-420» with realistic dimensions and materials.
- 3–4 one-click engineering change presets per part + sliders for key parameters + batch size (50 / 250 / 1 000).
- Interactive isometric 2.5D/Canvas view: Revision A vs B with changed dimensions highlighted.
- MCP inspector: `fusion.get_parameters`, `fusion.update_parameter`, `fusion.get_body_metrics`, `fusion.diff_revisions` with live JSON I/O.
- Cost table: volume (cm³), net mass, blank mass with KIM, machining/welding labor (norm-hours), material cost, processing cost, unit and batch totals in ₽; budget verdict badge and cost drivers.
- `FUSION_MCP_URL` optional; seamless local engine fallback — no demo/ учебные banners in UI.
- Unit tests for geometry + cost modules; `bun run build`.

## Out of scope
- Real Fusion desktop connection required for MVP (HTTP adapter stub when URL set).
- Multi-user auth, persistence, file upload of real STEP/FC3D.
- contractor KS-2 flow (separate app).

## Outcome-oriented tasks
1. Scaffold Next.js + shadcn + bunfig + vercel.json.
2. Domain: part catalog, parametric geometry, body metrics, revision diff, cost engine.
3. MCP adapter: local simulator + optional remote proxy route.
4. UI: part picker, presets, sliders, 3D view, MCP panel, cost table, verdict.
5. Tests + build + screenshot/video + PR.

## Stack
- **Bun** — runtime, tests.
- **Next.js App Router** — UI + optional API proxy for MCP.
- **shadcn/ui** — controls and tables.
- **Canvas 2.5D isometric** — lightweight geometry preview (no heavy Three.js dependency unless needed).

## Deferred
- Live Fusion MCP WebSocket protocol parity.
- STEP export and CAM time simulation.
- Multi-part assembly BOM rollup.