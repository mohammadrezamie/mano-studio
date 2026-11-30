# Generation 2 interaction spike

Experimental browser-only interaction slice, not the selected desktop stack, not an installer or production feature. From this directory run `python -m http.server 8000 --bind 127.0.0.1` and open http://127.0.0.1:8000. All resources are local. Tests: `node --test engine.test.mjs`.

Actual half-adder model; add input/gate/probe parts, move via pointer, wire by selecting output then input, toggle input by click, run/undo/reset, language selection and skippable first-run tour. Early translucent CSS material, not native Apple Liquid Glass or final graphics. No save/load, keyboard schematic operation, electrical/clock model, RTL port, desktop shell, benchmark or Windows acceptance yet.

## Adopted source

The renderer directly imports the unchanged `wirePath` function from [LogicFlow](https://github.com/HybridzDynamics/logicflow/blob/79a81cf3c2c6b0dd5e7579097b18b13db35a605c/shared/renderer/wire-path.js), pinned commit `79a81cf3c2c6b0dd5e7579097b18b13db35a605c`, upstream blob `3837cbb2837224ec6302c7d85fb88dacf4eb1cb4`. MIT license and original copyright retained in [vendor/logicflow/LICENSE](vendor/logicflow/LICENSE). It supplies actual SVG paths during dragging/wiring. Original model, UI and tests are Mano Studio code; the upstream project is not a dependency or claim of endorsement. The curved paths are a prototype, not orthogonal routing. No other upstream implementation is adopted here.
