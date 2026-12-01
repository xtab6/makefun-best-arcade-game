# makefun-best-arcade-game

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/xtab6/makefun-best-arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/xtab6/makefun-best-arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

JUNK ORBIT — Salvage Run. An original 2D arcade game: pilot a salvage skiff through the debris belt of the ringed planet Vesta-9, riding its gravity well to bank drifting salvage shards while mines, hunter drones and comets try to end your run. Score at the top, lives in the corner, wave number on the left — and a game over that shows your final score.

## How it plays

- **Thrust** with WASD or the arrow keys; hold the mouse button to steer toward the cursor.
- **SPACE or click** fires the magnet pulse: it yanks nearby salvage toward you and fries hunter drones inside its ring (2.5 s cooldown).
- **Combo**: bank shards within 4 seconds of each other to raise the multiplier up to x5. A hit resets it.
- **Waves**: clear the salvage quota to bank a wave bonus and face a thicker belt — drones from wave 3, comets from wave 4.
- **Lives**: 3 hearts. A mine, a drone, a comet or the planet itself costs one; at zero the run ends and the final score is shown.
- **P** pauses, **M** mutes, **R** restarts after game over. All sound is synthesized live with WebAudio — no audio files.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network: the game is plain static files under `game/`.

## Shots

`shots.json` lists the four staged screenshots under `screenshots/`: the title screen, mid-wave play, a late wave thick with drones, and the game-over screen. Each is a real render of the game's own code at a fixed seed (`?shot=…&seed=1`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
