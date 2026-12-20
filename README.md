# emberwing-arena

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/baron347/emberwing-arena/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/baron347/emberwing-arena/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**Emberwing Arena** — a dogfight flight game over a sunset mountain valley. Six escalating waves of AI hostiles (scouts, aces, and armoured bombers) hunt you over Ember Valley; you answer with twin cannon, boost, air brake and barrel rolls, thread glowing supply rings to restore fuel, hull and ammo, and touch-and-go on Runway 36 when the fight has chewed you up. Chase view with a lit HUD — altitude and speed tapes, compass heading, radar, hull/fuel/cannon bars — over snow-capped ridges, patchwork fields, a river and the home strip. All art is drawn in code and all sound is synthesised live with WebAudio; no assets, no network, no libraries.

Entered in the make.fun bounty: https://make.fun/bounty/best-flight-game-20261220-1200

## Play

Open `game/index.html` in desktop Chrome (any static file server works too), then press **Enter**.

| Input | Action |
| --- | --- |
| Mouse | steer (bank & climb) |
| A / D or ← / → | roll |
| W / S or ↑ / ↓ | climb / dive |
| Shift | boost (burns fuel) |
| Ctrl or C | air brake |
| Space or Click | fire cannon |
| Q / E | barrel roll (evade — brief invulnerability) |
| P | pause |
| R | restart sortie |
| M | mute |

Clear all six waves to win the arena. Watch fuel and hull: supply rings and the runway touch-and-go are how a sortie survives.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in: copies game/ + screenshots/, writes dossier.json
```

## Layout

- `game/index.html` + `game/src/` — the game: `config.js` tuning, `world.js` simulation (flight, enemy AI, waves, rings), `render.js` valley/HUD renderer, `input.js` keyboard+mouse, `audio.js` WebAudio synth, `shots.js` screenshot scenes, `main.js` loop.
- `screenshots/` — four real renders of the game (`?shot=cover|dogfight|ring|wave`).
- `main.ts` — Node 22 hand-in program; `vendor/makefun-game.ts` — the kit library, unchanged.
- `LICENSE` — MIT.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
