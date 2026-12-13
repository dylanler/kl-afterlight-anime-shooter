# KL AFTERLIGHT — BUKIT BINTANG ZERO

Play as ARYA-07 on a rooftop in Kuala Lumpur. Survive five waves of drones and cyber-sentinels, including a fight with Harimau Zero in the final wave. Glowing cores take double damage. Incoming red plasma can be evaded or cleared with Keris Plasma Arc.

## Run and build

Use Node 22.12+ and a browser with WebGL 2.

```sh
npm install
npm run dev
```

`npm run build` runs the TypeScript checker and bundles a static site into `dist/`. Use `npm run preview` to serve that build locally. Vercel can use its Vite preset with the repository root as the project directory and `dist` as the output directory.

## Controls

| Input | Action |
| --- | --- |
| WASD | Move relative to the camera |
| Mouse | Aim with pointer lock. When capture is unavailable, hold the left button and drag to aim. |
| Left button | Fire, or hold for continuous fire |
| Shift | Blink in the movement direction. Two rechargeable charges. |
| Space | Jump twice and hold after the second jump to hover |
| Q | Teh Tarik Overdrive slows enemies and speeds up fire for 4.8 seconds |
| E | Keris Plasma Arc hits nearby hostiles and cancels nearby plasma |
| Esc or P | Pause |
| M | Toggle sound |
| F | Toggle fullscreen where supported |

On touchscreens, use the left stick to move and swipe to aim. Hold the crosshair to fire while aiming. The chevrons trigger dash, the up arrows jump, and the cup and bolt activate the two abilities.

## Project notes

- Three.js renders the procedural models, ink outlines, toon lighting and animated rooftop. Canvas draws hit numbers, screen effects and enemy indicators.
- Web Audio synthesizes the effects and music. Audio starts on user interaction. Settings and the best score stay in browser storage.
- The title illustration and two skyline panoramas were generated with Gemini using the supplied `gen_image.py` script. The HUD portrait is a crop of the title art. The shipped WebP files are in [public/art](public/art/). Prompts are stored in [art-direction](art-direction/).
- Fonts, audio code and artwork ship with the site. The game needs no runtime API keys.
