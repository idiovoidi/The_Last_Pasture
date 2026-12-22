# The Last Pasture

The herd is gone. One remains, and she has not stopped growing.

A Souls-like boss battle in the browser against Moorwen, the Unherded, a cow the size of a chapel.

**[Play it here](https://idiovoidi.github.io/The_Last_Pasture/)**. It needs a desktop browser with WebGL 2, and a keyboard and mouse or a gamepad.

![Moorwen stands over the Drover at dusk](pictures/first-half.jpg)

## Controls

| Action | Keyboard and mouse | Gamepad |
| --- | --- | --- |
| Move, look | WASD, mouse | Left stick, right stick |
| Roll | Space | B / Circle, tap |
| Sprint | Shift | B / Circle, hold |
| Light attack | Left click | RB / R1 |
| Heavy attack, hold to charge | Right click | RT / R2 |
| Heal | E | X / Square |
| Lock on | Q | Right stick click |
| Pause | Esc | Start |

If it runs slowly, choose a lower Detail on the title screen.

## Run it yourself

Needs Node 20 or newer.

```sh
npm install
npm start
```

Then open http://localhost:8080. `npm run build` writes the site to `dist/`. `npm run build:single` makes one HTML file with everything inside.

Every push to `main` builds the game and deploys it to GitHub Pages. The repository's Pages source has to be set to **GitHub Actions**, under Settings > Pages.

## Where things are

| File | What it holds |
| --- | --- |
| `src/main.js` | Game loop, the rules that join player and cow, screens |
| `src/player.js` | The Drover, and every sword move in `ATTACKS` |
| `src/cow.js` | Moorwen's behaviour, and every attack in `MOVES` |
| `src/cowbody.js` | Her sculpted body, skeleton, fur, horns and bell |
| `src/world.js` | The arena, sky, grass and standing stones |
| `src/fx.js` | Particles, shockwaves, thrown hazards, lightning |
| `src/audio.js` | All sound and music, made in code |
| `src/camera.js`, `src/input.js`, `src/post.js` | Camera, controls, final picture |
| `src/index.html` | The page, health bars and menus |
| `test/bots.js` | Scripted players for checking attacks and balance |

To change how hard she is, edit `maxHp` and the `dmg` values in `src/cow.js`.

To use the scripted players, open the game, paste `test/bots.js` into the browser console, then run `B.dodge(['sweep'])` or `B.fight(1, 1)`. Reload afterwards.

## Credits

Built with [three.js](https://threejs.org) (MIT). Lettering is Grenze Gotisch and Alegreya Sans, both under the SIL Open Font License; the licences are in `public/fonts`.
