# Bot no Baile

A browser platformer set in Rio de Janeiro. You play Bot, a velociraptor AI assistant with bleached feather hair, ruby-red eyes, a flat-brim cap under a black hoodie, and a pink skateboard. Ride from the beach, over the rooftops of the favela, and up to the baile funk before time runs out.

It is plain HTML, CSS and JavaScript. All art is drawn with canvas and CSS, all sound is made with WebAudio, and there is no build step, dependency or external asset.

## Play

Open `index.html` in any modern browser. Double-clicking the file works; no server is needed.

To host it on GitHub Pages, go to **Settings → Pages**, choose **Deploy from a branch**, and pick `main` and `/ (root)`.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Ride left / right | `←` `→` or `A` `D` | Arrow buttons, bottom left |
| Jump (hold to go higher) | `Space`, `↑` or `W` | Round button, bottom right |
| Kickflip (second jump) | Jump again in the air | Tap jump again in the air |
| Drop through an awning or cable car | `↓` or `S` | – |
| Pause | `P` or `Esc` | Pause button |
| Mute | `M` | Speaker button |

Touch buttons appear automatically on touch devices. Your best score and mute setting are saved in the browser.

## How to play

You have 3 lives and 120 seconds to reach the wall of speakers at the end of the level.

**Collect**

- **Music notes**: 100 points.
- **Skate wheels**: 250 points. Every 4 wheels is an extra life.
- **Açaí bowls**: 500 points and 6 seconds of turbo. You go faster and smash through obstacles.

Keep collecting without a pause to build a multiplier, up to x5. Time and lives left at the end are worth bonus points.

**Watch out for**

- **Crabs and kites**: these hurt, but you can stomp on them from above.
- **Traffic cones and mototaxis**: jump over them.
- **Gaps**: falling costs a life and sends you back to the last flag.

Subwoofers launch you into the air, and you can still kickflip after a launch.

## Code

| File | Contents |
| --- | --- |
| `index.html` | Page, HUD, menus and touch buttons |
| `css/style.css` | Layout and responsive styles |
| `js/sim.js` | Level layout, physics and rules (no DOM access) |
| `js/audio.js` | Music loop and sound effects |
| `js/art.js` | Bot, backgrounds, platforms, items and obstacles |
| `js/game.js` | Game loop, camera, input and screens |

When you change a CSS or JS file, also change the `?v=` value on every link in `index.html`. Otherwise phones may keep using the old copy for a while.

To change the level, edit the `blocks`, `hazards` and `items` lists at the top of `js/sim.js`.
