# Stormi’s little burrow

A Three.js + Vite miniature life simulator inspired by the supplied photograph of Stormi: black floppy ears, a white muzzle and blaze, little pink bows, a checked harness, and a flower collar.

## Run locally

Install Node.js 22.13 or newer, then open a terminal in this folder:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Source changes appear through hot reload.

```sh
npm run build
npm start
```

The production files are written to `dist/`. `npm start` previews that build.

## Controls

- Drag to rotate; scroll or pinch to zoom.
- Tap Stormi to pet her.
- Click furniture or use the activity buttons: Cook, Snack, Read, Nap, Tidy.
- ◎ follows Stormi around up close. ⌂ returns to the whole burrow.
- The おまかせ switch enables random routines. Switch it off to keep the selected activity.
- Pause freezes movement and animation. The camera remains available.
- Keyboard: Space pauses, + and − zoom, F follows, R resets the view. All buttons support normal keyboard navigation.
- Reduced-motion preferences start the world paused; press play or pick an activity to begin.

## Extend the world

- `src/stormi.js`: Stormi's sculpted model, plus the skeleton and inverse kinematics that pose her.
- `src/fur.js`: sculpting helpers and the layered fur shader.
- `src/poses.js`: every pose as plain numbers (trot, sit, hop, and one per activity).
- `src/actions.js`: activity names, places and durations, plus the director that moves her around.
- `src/path.js`: furniture footprints and pathfinding.
- `src/furniture.js`: room construction and the `furnitureBuilders` registry.
- `src/effects.js`: hearts, steam, dust, crumbs and Zs.
- `src/main.js`: renderer, camera, UI, input, props and secondary motion.

Run `npm test` to check the routines, paths and poses.

To add an activity, register the same ID in `actions` and `furnitureBuilders`, add its footprint to `obstacles`, then add its pose in `poses.js` and any prop in `main.js`. Targets use world X/Z coordinates. The dog faces local +Z; `face` is rotation around Y in radians.

The scene is made from procedural 3D geometry and a generated plank texture. The profile badge is a small crop of the original photo, which remains in `public/stormi-reference.png`. No external model downloads or API keys are required. Google Fonts is optional; local font fallbacks keep the interface usable offline after dependencies are installed.

This is a browser simulation: activities are cosmetic and no state is sent to a server. WebGL is required. There is no saved game, or audio.
