# SpriteSplit

**Slice sprite sheets, remove backgrounds, ship clean PNGs.**

SpriteSplit is a desktop sprite-sheet editor built with Electron, React and TypeScript. It removes flat backgrounds, detects individual sprites automatically and exports them as numbered PNGs with transparency.

![status](https://img.shields.io/badge/status-in%20development-2dd4a3)

## Why

Unity's Sprite Editor is great at grid slicing, but it does not remove backgrounds or separate sprites intelligently. SpriteSplit does both in one pass:

- **Background removal** — auto/alpha/color modes, flood fill from the edges, soft matte, spill suppression and edge cleanup.
- **Automatic slicing** — connected components with adjustable merge gap, minimum size and padding. No grid required.
- **Grid slicing** — manual cell settings plus automatic gutter detection.
- **Manual editing** — draw, move and resize sprite rectangles with undo/redo.
- **Transparent preview** — checkerboard canvas, z-order overlay and pixel grid.
- **Numbered export** — transparent PNGs named `001.png`, `002.png`, … in row-major order.

All processing happens locally in a Web Worker. No uploads, no telemetry.

## Stack

- Electron + electron-vite
- React 19 + TypeScript
- Hand-written CSS (no UI framework, no icon library)
- Canvas / OffscreenCanvas image pipeline
- Vitest for algorithm tests

## Development

```bash
npm install
npm run dev
```

Other commands:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
npm run build:win
```

## Status

Under active development. The current roadmap targets a Windows installer and a portable build.

## License

MIT © Regestea
