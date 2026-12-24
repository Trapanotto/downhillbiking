# Trapanotto Downhill Biking

**Play it in the browser: https://trapanotto.github.io/downhillbiking/** (about 52 MB to load, 20 MB on phones and simple computers; keyboard, gamepad or touch; a dedicated graphics card is recommended on a computer)

A first-person downhill mountain-bike run: one judged descent off a desert ridge (the event in the game is called Redline Ridge), about 65 seconds if you keep it upright, with three alternate lines.

## Play

To run it offline, build it once (see below), then double-click `Play Trapanotto Downhill Biking.cmd`. It serves the game to this computer only and opens your browser. It needs Node.js and a dedicated graphics card.

| | Ground | Air |
|---|---|---|
| W / S | pedal / brake | |
| A / D | steer | whip and line correction |
| Space | hold to preload, release at the lip to pop | |
| Arrow up / down | pedal / brake | front flip / backflip |
| Arrow left / right | steer | spin |
| J, K, L (or 1, 2, 3) | | no-hander, can-can, superman |
| R / Esc | back to the gate / pause and settings | |

Gamepad: left stick steers, triggers pedal and brake, A preloads, right stick flips and spins, X / Y / B are the tricks. A or Start begins a run, Start pauses, Back returns to the gate. The settings themselves need mouse or keyboard.

On a phone or tablet: the left thumb steers (and flips and spins in the air), Pop, Brake and Trick are buttons, pedalling is automatic. Phones, and computers without a dedicated graphics card, get a lighter version by themselves: smaller textures, fewer draw calls, simpler shading. On a computer it is the Light quality in the pause menu. The picture also adjusts while you play if the frame rate drops.

Quality and riding help are in the pause menu. Help backs up what you do: it steadies your speed only while you pedal or brake, and keeps the bike level in the air. It never steers for you. Popping off the lip gives you more help in the air.

## Work on it

    npm install
    npx vite --port 5173              # dev server
    node tools/bake-terrain.mjs       # after changing the course or terrain (about 30 s)
    node tools/bake-bodies.mjs        # after changing people, arms or gloves
    node tools/human.mjs 250          # 250 imperfect simulated riders: who crashes, and where
    node tools/ride.mjs               # clean run on every line
    node tools/noinput.mjs            # hands off must crash
    node tools/respawn.mjs            # restart point rules
    node tools/pad.mjs                # simulated gamepad on the built game
    node tools/tricks.mjs             # every trick off every jump
    node tools/pack-assets.mjs        # after changing textures or terrain: light versions and download sizes
    node tools/pack-bodies.mjs        # after bake-bodies: lighter people, then pack-assets.mjs sizes
    npx vite build                    # refresh what the launcher plays

`src/world/course.js` is the course itself: plan, slopes, jumps and alternate lines.

## Credits

Textures and scanned rocks and plants: [Poly Haven](https://polyhaven.com), CC0 (listed in `tools/fetch-assets.mjs`). Rendering: three.js, MIT. People, bike, sound, terrain and all brands in the game are original or made up.
