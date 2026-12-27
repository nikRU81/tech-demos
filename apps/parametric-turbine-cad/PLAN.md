# PLAN — parametric-turbine-cad

Инженер открывает в браузере студию «Деталь как код» и за минуту видит, как параметры газотурбинной установки ГТУ-42 «Альтаир» (42 МВт) пересобирают 3D-сборку, спецификацию и массу.

## Goal
One-screen parametric CAD-as-code viewer: typed `TurbineSpec` compiles a procedural industrial gas turbine, live cutaway and exploded view, Russian controls, BOM, and export of the current spec and STL.

## Single-user MVP
- Procedural Three.js assembly from typed parameters. No GLB or OBJ files.
- Parts: split casing with flanges and bolts, intake cone and guide vanes, axial compressor (3–8 stages), annular combustor with injectors, power turbine (2–4 stages), concentric shafts and bearings, exhaust diffuser.
- Each part carries `PartSpec`: id, Russian name, alloy, density, solid count, blade count, volume, mass.
- Cutaway slider 0–100% with presets, exploded slider, OrbitControls, rotor spin and RPM.
- Live «Код сборки» panel, copy, JSON export, binary and ASCII STL export.
- BOM totals and a clickable part list that focuses the selected sub-assembly.
- Unit tests for counts, mass, volume, deterministic updates, and STL output.

## Out of scope
- Real manufacturer geometry, STEP import, CFD, or multi-user storage.
- Claiming affiliation with any real turbine program.

## Outcome-oriented tasks
1. Scaffold Vite React TS, Tailwind, shadcn/ui, bunfig, vercel.json.
2. Pure CAD compiler in `src/cad/` plus tests.
3. Viewer: clipping planes, explode offsets, spin, selection highlight.
4. Russian studio UI, code panel, BOM.
5. `bun test`, `bun run build`, browser screenshots and walkthrough video.

## Stack
- **Bun + Vite + React + TypeScript** — one-screen client app.
- **three** — procedural meshes, clipping, orbit camera.
- **Tailwind + shadcn/ui** — sliders, switches, cards.

## Data shape
`TurbineSpec` is the only design input. `compileAssembly(spec)` returns `AssemblyModel` (`parts`, `solids`, `totals`). View state (cutaway, explode, selection, spin) stays in the React shell and never mutates the spec.

## Deferred
- Multi-spool independent RPM.
- Dimensioned 2D drawings.
