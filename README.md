# My Arcade

Phone games, live at https://yunuhkei.github.io/last-nut-standing-up/. Every push to `main` goes live by itself.

- `dale/`: Dale Will Be Fine, a ragdoll stunt show. `show.js` has Dale and all twelve stunts, `index.html` draws it and runs the show.
- `doug/`: Sorry About Your City, a giant monster game. `city.js` builds the city, `index.html` has Doug and everyone trying to stop him.
- `catapult/`: Big Dumb Catapult, 3D castle smashing. `phys.js` is the physics, `levels.js` has every castle, `gl.js` draws it.
- `jar/`: a tiny world in a jar. `sim.js` is the falling stuff, `folk.js` is the people, `index.html` is the jar and the shelf.
- `bail/`: an arcade getaway game. Settings to tweak are at the top of the script in `index.html`.
- `aisle13/`: a short first-person horror game. `gl.js` draws it, `story.js` holds the writing (spoilers), `index.html` is the game.
- `lodestar/`: a survival and building game across three planets, made for mouse and keyboard (touch works too). `world.js` holds blocks, textures, planets, light and meshes, `gl.js` draws it, `index.html` is the game.
- `leapjack/`: a 3D stunt game. `engine.js` is the small WebGL2 engine, `index.html` is the game, with the settings to tweak at the top of its script.
- `stompy/`: a tiny dino eats a city.
- `last-nut/`: a top-down battle royale.

Each game has its own `VERSION`. Raise it with every update so open copies refresh. `sw.js` makes the games work offline and always prefers the newest files.
