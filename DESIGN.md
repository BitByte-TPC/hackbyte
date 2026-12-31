# HackByte 5.0 design guide

Read this before you change text, colours, images, 3D or sound. It explains the style, gives the exact values, and has a step by step recipe for every common change.

![Every screen of the site](docs/design/scenes.webp)

From the top left: the first screen, hero, last year, 36 hours, prizes, sponsors, mentors, ask the ghost, the end, the menu, all sponsors, one sponsor, schedule, team, photos, contact.

## Find what you need

| I want to                                      | Go to                                                                 |
| ---------------------------------------------- | --------------------------------------------------------------------- |
| Change words                                   | [Words](#2-words), then [Change text or dates](#change-text-or-dates) |
| Pick a colour                                  | [Colour](#3-colour)                                                   |
| Set a heading or a text size                   | [Type](#4-type)                                                       |
| Place something on a screen                    | [Layout](#5-layout)                                                   |
| Add a button or a link                         | [Buttons and links](#6-buttons-and-links)                             |
| Change a sponsor, prize, person, photo or page | [Recipes](#13-recipes)                                                |
| Change or add a 3D object                      | [3D](#8-3d), [The ghost](#9-the-ghost)                                |
| Change how something moves                     | [Motion](#10-motion)                                                  |
| Change or add a sound                          | [Sound](#11-sound)                                                    |
| Know which program to use                      | [Tools](#14-tools)                                                    |
| Open a pull request                            | [Checklist](#15-checklist-before-a-pull-request)                      |
| Run the site, or find a file                   | [README.md](README.md)                                                |

## The ten rules

If you read nothing else, read these.

1. **One idea per screen.** One heading, one or two short lines, one 3D object to play with. If it needs more, it is a page of its own.
2. **Use the simplest words that work.** Someone who has never been to a hackathon has to get it at once.
3. **Leave space.** Empty space is part of the design. Do not fill it.
4. **No small labels above headings**, no badges, no "01 / 02", no icons for decoration.
5. **Mint buttons mean "Sign up".** The only other one is "Turn on". Every other button is white or black.
6. **Headings in Jersey 10, in the listed sizes only.** Other sizes make the pixels blurry.
7. **Flat colour, no gradients.** Shading comes from light on 3D objects.
8. **The ghost is not decoration.** He is on screen only where he does something, and he never fades in or out.
9. **Everything you can click answers**, with a movement and a sound.
10. **Everything works without 3D, sound, a mouse or good internet.** The text is real HTML.

## 1. The idea

A soft ghost is stuck in a hard, old monitor. You turn it on, he knocks on the glass, and scrolling takes you through his world. At the end you break the glass and he gets out. Then you get in, by signing up.

Every screen is built from the same four layers:

| Layer     | What it is                                                     | Where it lives                      |
| --------- | -------------------------------------------------------------- | ----------------------------------- |
| 1. Room   | One flat colour, or a dark room with a wall of green LEDs      | `experience/scenes/`                |
| 2. Object | One thing you know from real life, that you can play with      | `experience/scenes/` and `kit/`     |
| 3. Glass  | The curved, grainy screen of an old monitor over all of the 3D | `experience/core/postprocessing.ts` |
| 4. Text   | A few sharp words on top                                       | `components/`                       |

The objects are always real things that people know: a keyboard, a claw machine, a laptop lid with stickers, name badges, a spirit board, a phone, game cartridges. **The object explains the content.** Prizes are in a claw machine because you try to win them. Sponsors are game cartridges on a shelf because the best ones have the best shelf.

Ask this about any new idea: _which real object would people use for this?_ If the answer is "a card with a border", keep thinking.

## 2. Words

The site talks like a friend who keeps it short. Simple is the goal, not clever.

| Do                              | Do not                                        | Why                           |
| ------------------------------- | --------------------------------------------- | ----------------------------- |
| Start building                  | Hacking period commences                      | Say what people do            |
| Stuck at 3 am? Ask one of them. | Get guidance from our expert industry mentors | A real moment, no big words   |
| They pay. You eat.              | We are grateful to our esteemed sponsors      | Short beats polite            |
| How much is it? FREE. Food too. | Registration fee: Nil. Meals inclusive.       | Answer first, then one detail |
| Slow internet. Still loading.   | Oops! Something went wrong :(                 | Say what is happening         |
| Get help                        | Mentoring session round 2                     | Name it by what you get       |
| See them all                    | Explore our partners →                        | A button says what it does    |

**Rules**

- A heading has one to four words. A line under it has up to about ten. Two lines at most.
- One sentence says one thing. Use "you" and "we".
- Write in sentence case. The pixel font turns headings into capitals by itself, so never type capitals.
- Exceptions are words drawn inside the 3D: `key`, `screen` and `answer` in `content/site.ts` are typed in capitals.
- A button is a verb or a place: Sign up, Drop, Again, See them all, Visit site.
- No exclamation marks, emojis, arrows in text, or long dashes. Use a full stop.
- Jokes are fine if the line still works for someone who does not get the joke.
- Times look like `7:00 pm`. Dates look like `2 April`. Money looks like `₹25,000`.
- Read it out loud. If you would not say it to a friend, change it.

## 3. Colour

![The palette](docs/design/palette.webp)

### What each colour means

| Name   | Hex       | Use it for                                                                       |
| ------ | --------- | -------------------------------------------------------------------------------- |
| Ink    | `#0b0b10` | Text on light screens, black buttons. This is the black of the site, not `#000`. |
| White  | `#fcfcfc` | Text on dark screens, white buttons                                              |
| Mint   | `#5eea85` | The main colour: LED walls, "Sign up", focus outline, title sponsor              |
| Red    | `#d83000` | Prizes, food sponsors, the deadline. It means "look here", so keep it rare.      |
| Blue   | `#2732e5` | Mentors and the team, platform sponsors                                          |
| Violet | `#8341f9` | Stickers and keys                                                                |
| Acid   | `#f2ff59` | Contact, stickers, badge straps                                                  |
| Peach  | `#fec3b5` | Stickers and keys                                                                |
| Gold   | `#ffc62e` | Gold sponsors only                                                               |
| Silver | `#dfe5ef` | Silver sponsors only                                                             |

Pure black `#000` is only for the frame around the glass. Ink, mint and white are CSS variables in `app/styles/base.css`: write `var(--ink)`, not the hex. In 3D use `COLORS` from `experience/kit/materials.ts`.

**Grey text on dark screens** gets lighter as it matters more: `#a9b1bc` for places and times in a list, `#aeb5c0` for questions nobody has picked yet, `#cfd4dc` and `#d6dae1` for lines you should read. There is no grey text on light screens. Use ink.

**The five hours** each have their own hue, set by `hue` in `STOPS`: green `#5eea85`, yellow `#ffc414`, blue `#3d9dff`, violet `#b06bff`, red `#ff4a1c`. The key he stands on, the wall and the light all follow it.

### Which text colour on which background

Contrast ratios, measured. Body text needs 4.5. Text of 24 px and up needs 3.

| Background | Ink text | White text | Use                       |
| ---------- | -------- | ---------- | ------------------------- |
| Mint       | 12.7     | 1.5        | Ink                       |
| Red        | 4.1      | 4.7        | White                     |
| Blue       | 2.5      | 7.7        | White                     |
| Violet     | 3.8      | 5.0        | White                     |
| Acid       | 18.0     | 1.1        | Ink                       |
| Peach      | 12.8     | 1.5        | Ink                       |
| Gold       | 12.5     | 1.5        | Ink                       |
| Silver     | 15.5     | 1.2        | Ink                       |
| Ink        |          | 19.1       | White, or mint for a word |

Mint text is for dark backgrounds only. Red text on ink is 4.1, so use it for large headings only. The small red word on the schedule is the lighter `#ff6a3d` for that reason.

### Tone: let the section pick the text colour

Every screen has a tone. It sets the text colour, the header and the focus outline, so you never set text to black or white by hand.

| Tone    | Text  | Used by                                       |
| ------- | ----- | --------------------------------------------- |
| `dark`  | White | Dark rooms, and strong colours like red, blue |
| `light` | Ink   | White, acid                                   |
| `mint`  | Ink   | Mint                                          |

It is set in three places that have to agree: `tone` on the `<Panel>`, `tone` in `experience/story.ts` for a chapter, and `PAGES` in `experience/navigation.ts` for a page. The page of a sponsor picks its tone from the sticker colour.

### One colour per screen

The background is one flat colour. Everything on it is that colour, black, white, and one or two small accents. Two screens next to each other never have the same background, so each chapter feels like a new place: green, mint, dark, red, white, blue, dark, green.

## 4. Type

| Role     | Font       | Used for                                             |
| -------- | ---------- | ---------------------------------------------------- |
| Headings | Jersey 10  | Headings, buttons, everything printed on a 3D object |
| Text     | Figtree    | Sentences, lists, names under headings               |
| Mono     | Geist Mono | Times in the schedule and in 36 hours. Nothing else. |

The brand kit asks for **PP Pangram Sans** as the text font. It needs a paid licence and this repository is public, so Figtree stands in for it. With a licence, change the `text` font in `app/layout.tsx` and nothing else.

### The pixel grid

Jersey 10 is drawn with square pixels. A capital letter is 10 of them high. At 18.667 px, one of those is exactly one pixel on screen, so **heading sizes are steps of 18.667 px**. In between, the edges turn blurry and uneven.

| Variable      | Size      | Glyph pixel | Used for                                |
| ------------- | --------- | ----------- | --------------------------------------- |
| `--display-6` | 112 px    | 6 px        | Headings                                |
| `--display-4` | 74.667 px | 4 px        | Large button, headings on a phone       |
| `--display-3` | 56 px     | 3 px        | Name that pops up, large button (phone) |
| `--display-2` | 37.333 px | 2 px        | Buttons, small headings, tabs           |
| (none)        | 28 px     | 1.5 px      | Small buttons, Back                     |

The variables change by themselves with the window. `--display-6` is 130.667 px above 1700 px, 93.333 px below 1100 px, 74.667 px on a phone and 56 px on a phone held sideways.

**Rules for headings**

- Write `font: 400 var(--display-6) / 0.72 var(--font-display)`. An `h2` has this already.
- Line height is 0.72. The font has a lot of air above its letters, so this looks right.
- Never set `font-weight` to bold, and never add letter spacing.
- Move large headings 4 px to the left with `margin-left: -4px`. The letters have space on their left side, and this lines them up with the text below.
- `text-wrap: balance` is on, so you do not need a `<br>`.
- Jersey 10 has no rupee sign. Use `<RupeeSign />` in HTML. It is drawn on the same grid.

**Sizes for text**

| Where                       | Desktop    | Phone | Above 1700 px |
| --------------------------- | ---------- | ----- | ------------- |
| Line under a heading        | 20 px      | 18 px | 24 px         |
| Page of a sponsor, one line | 26 px      | 22 px | 26 px         |
| Lists, steps                | 18 px      | 18 px | 18 px         |
| Places, footer              | 16 px      | 16 px | 16 px         |
| Times (Geist Mono)          | 15 - 16 px | same  | same          |

The weight is 500, and 600 for `<b>`. Line height is 1.5. Text blocks are 250 to 560 px wide, so a line stays short.

**Text on 3D objects** is drawn on a canvas with the helpers in `experience/kit/canvasText.ts`. Use `drawCentredLines` and `fitScale`, which keep it on the pixel grid and shrink long names. Never use a 3D text geometry or a picture of text.

## 5. Layout

- **One screen is one chapter.** Text on the left, object on the right. On a phone the object is on top and the text is at the bottom, near the thumb.
- **Margins** are `var(--margin)`: 4.6% of the width, between 28 and 76 px. It is 24 px on a phone. Nothing except the 3D goes past it, because the glass is curved at the edges.
- **Nothing covers a heading.** Not the ghost, not a button, not the object. An object may stand in front of the giant words on an LED wall, but every word must stay readable.
- **Left aligned.** Only the first screen, the numbers of last year and the tabs of the team are centred.
- **Space between things**, from a heading down: about 34 px to the text, 34 px to the button. On a phone 16 and 20 px. More space is fine. Less is not.
- **No boxes.** No cards, borders, dividers or shadows around text.

### Window sizes

These four are the same in every CSS file. Do not add others.

| Name            | Media query                                       | What changes                      |
| --------------- | ------------------------------------------------- | --------------------------------- |
| Desktop         | (default)                                         |                                   |
| Portrait        | `(max-width: 760px), (max-aspect-ratio: 1/1)`     | Object on top, text at the bottom |
| Wide            | `(min-width: 1700px)`                             | Larger type                       |
| Phone, sideways | `(max-height: 520px) and (min-aspect-ratio: 1/1)` | Small type, extras hidden         |

In 3D, ask `isPortrait()` from `experience/core/viewport.ts`, and place things again in the scene's `resize()`.

Check at 1440 x 900, at an odd size like 1497 x 933, at 390 x 844 and at 844 x 390. The odd one finds the most mistakes.

### Layers

| `z-index` | What                                        |
| --------- | ------------------------------------------- |
| 0         | 3D canvas                                   |
| 2         | Text of a chapter or a page                 |
| 3         | The person next to a badge                  |
| 5         | Name labels and pop-up names                |
| 6         | Header                                      |
| 7         | Loading bar                                 |
| 30 - 60   | Camera flash, skip link, message without 3D |

## 6. Buttons and links

![A button at rest, on hover and pressed](docs/design/keys.webp)

### Key

`components/Key.tsx` is the one button of the site. It is a flat label with one pixel cut out of each corner. On hover it stands up as a 3D key of a keyboard, and a click pushes it down. Never make a second kind of button.

```tsx
<Key href={ROUTES.crew} tone="white">Meet the team</Key>
<Key data-action="drop" tone="white">Drop</Key>
<SignUpKey />
```

| `tone`  | Use                                                                   |
| ------- | --------------------------------------------------------------------- |
| `mint`  | Sign up and Turn on. Always use `<SignUpKey />` for signing up.       |
| `white` | The main action of a dark screen, or the second action of a light one |
| `ink`   | The main action of a light or mint screen, and the menu               |

| `size`   | Use                                             |
| -------- | ----------------------------------------------- |
| `small`  | Header, and quiet actions such as "All times"   |
| `medium` | Everything else                                 |
| `large`  | "Sign up" on the last screen. Once on the site. |

- One or two keys per screen, next to each other in a `<div className="key-row">`.
- **A key needs a visible face.** No ink key on an ink background, no white key on white.
- Only one mint key at a time. When a screen has its own, the one in the header turns white or black. `app/styles/header.css` does that.
- The label is one to three words, so it never wraps.

### Back

`components/BackKey.tsx` is a small pixel arrow with "Back". It is quiet text at 66% and turns to 100% on hover. **It is never a filled button**, because it is never the main thing to do. It sits at the top left of the text, above the heading.

### Links

- Links in text are underlined, 4 to 5 px below the letters.
- Use `ROUTES` and `LINKS` from `content/site.ts`. Do not type an address into a component.
- Links to other sites get `target="_blank" rel="noopener"`.

### Icons

There are almost none. Those that exist (play, sound, menu, back) are drawn with square pixels in CSS or SVG. Do not add an icon library, and do not use emojis as icons.

## 7. The glass

![The glass, close up](docs/design/glass.webp)

One shader, `crtPass` in `experience/core/postprocessing.ts`, puts all of the 3D behind an old screen. You get it for free in every scene. The HTML text sits on top of it and stays sharp.

| Part         | Value                                          | What it does                                 |
| ------------ | ---------------------------------------------- | -------------------------------------------- |
| Curve        | `0.035`                                        | Bends the picture like a tube                |
| Corners      | radius 4.5% of the short side                  | Rounded black frame                          |
| Dots         | 3 px each, 26% darker in the gaps              | The grid you see up close                    |
| Colour split | `0.0004` of the width                          | Red and blue are slightly apart at the edges |
| Glow         | from brightness `0.42`, near 42%, far 50%      | Light parts spill over                       |
| Grain        | 2 px blocks, plus or minus 2.5%, 24 per second | Noise that never stands still                |
| Dark edges   | up to 42%, starting at 55% from the middle     | Pulls the eye to the middle                  |
| Rolling bar  | 5%                                             | A slow, light stripe that moves down         |
| Cut          | 0.32 seconds                                   | The signal tears between pages               |

**Rules**

- Do not change these for one scene. All scenes share one screen.
- Do not add CRT effects in CSS: no scanlines, noise images or glows on text. There would be two screens.
- The glow lifts everything brighter than 42%. **White areas get washed out**, so paper and labels in 3D use a light grey such as `#c4c6cb`. Pure white is for things that should shine.
- Thin lines and small 3D text get lost in the dots. A glyph pixel on an object should be at least 3 px on screen.
- `glass.knock(x, y)` sends ripples through the glass, `glass.cut(1)` tears the signal and `glass.flash(1)` is a camera flash. Use them for a real event, not for decoration.

Between two chapters the edge melts into LED dots while something falls from one screen into the next (`seamPass` and `scenes/handover.ts`). Pages cut. Nothing cross-fades.

## 8. 3D

The 3D is plain three.js. The scenes are written in code, and only the ghost is a model from Blender. This keeps the download small and lets text, colour and size follow the content.

### The look

Think of **a good toy photographed in a dark studio**: smooth, heavy, a little glossy, soft at the edges.

- Every edge is rounded or bevelled. A sharp edge catches no light and looks cheap.
- Things are thick and a little too big, like toys.
- One main light from the top left at the front, one coloured light from behind on the right.
- Real shadows on the floor or wall behind. Nothing floats without a reason.
  Use one shadow-casting sun per scene. Dynamic suns share a 2048 × 2048 target, redrawn before each scene. A cached shadow like the monitor's needs its own target.
- No textures of dirt, wood or scratches. Pictures are only used for photos, logos and printed pins.

### Materials

Pick one of these from `experience/kit/materials.ts` before you make a new one.

| Material                  | Looks like          | Values                                               | Used for                |
| ------------------------- | ------------------- | ---------------------------------------------------- | ----------------------- |
| `vinyl`                   | Soft toy plastic    | `#eceef2`, roughness 0.36, clearcoat 0.4, sheen 0.25 | The ghost               |
| `plastic`                 | Dark satin case     | `#1b1c22`, roughness 0.42, clearcoat 0.5             | Monitors, phone         |
| `gloss`                   | Black piano lacquer | ink, roughness 0.2, clearcoat 1                      | Handset, pins           |
| `chrome`                  | Polished metal      | `#c3cad9`, metalness 1, roughness 0.14               | Edges of pins, the claw |
| `red`                     | Painted metal       | `#d83000`, roughness 0.32, clearcoat 0.8             | Claw machine            |
| `createEnamel(colour)`    | Thick glossy paint  | roughness 0.38, clearcoat 1                          | Pins, cartridges        |
| `createKeycap(text)`      | Key of a keyboard   | roughness 0.42, clearcoat 0.5, can glow              | Hours, contact, falling |
| `createLedWall(...)`      | Wall of green lamps | text `#78ea98`, wall `#3fa868`                       | Hero, hours, prizes     |
| Paper (in `cartridge.ts`) | Matt label          | `#c4c6cb`, roughness 1                               | Labels with a logo      |

Metal needs something to reflect. `createStage()` gives every scene the same dark studio with strip lights. If gold looks brown, lower `metalness` to about 0.6. It is not a colour problem.

### Start a scene like this

```ts
const scene = createStage("#0d0e13", 0.8); // background, strength of the reflections
const camera = createCamera(30, [0, 0, 13], [0, 0, 0]); // angle of view, position, target
addSun(scene, { color: "#ffffff", intensity: 2.5, from: [-5, 7, 11], shadowArea: 9 });
```

| Setting           | Usual value                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------ |
| Angle of view     | 30 degrees. Wider bends things, and only the photos use 38.                                |
| Camera            | Straight on, 13 units away. Tilted only for the keyboard, the board and the crowd of keys. |
| Main light        | White, 2.4 to 2.7, from the top left. In dark rooms 1.1 to 1.7.                            |
| Light at the back | Mint, 0.8 to 2.6, from the right                                                           |
| Reflections       | 0.5 to 0.8 on light screens, 0.2 to 0.5 in dark rooms                                      |

### Backgrounds in use

| Screen                  | Background            | Screen        | Background              |
| ----------------------- | --------------------- | ------------- | ----------------------- |
| Hero, schedule, the end | LED wall on `#050607` | Mentors, team | `#2732e5`               |
| Last year               | Mint LEDs, `#2f9a58`  | Ask, menu     | `#030304`               |
| 36 hours                | LED wall on `#040506` | Contact       | `#f2ff59`               |
| Prizes                  | Red LEDs on `#120302` | All sponsors  | `#0d0e13`               |
| Sponsors                | `#e6e9ec`             | One sponsor   | Colour of their sticker |

### Rules for every scene

- **It answers the mouse.** It leans a little with `pointer.swayX`, and what you point at moves towards you.
- **It works by touch.** Nothing important needs a hover.
- **Everything clickable also exists as an HTML link or button**, hidden with `visually-hidden`. The keyboard and screen readers use that one. See `data-sticker` in `components/Chapters.tsx`.
- **Text comes from `content/`.** Never type words into a scene. The exceptions are signs that belong to the object, such as "HIT ENTER".
- **It is repeatable.** Use `seededRandom`, not `Math.random()`, to lay things out.
- **Reuse shapes and materials** between copies. Many equal things are one `InstancedMesh`.
- **It keeps 60 frames a second.** The site draws fewer pixels when a computer is slow, but do not count on that.

## 9. The ghost

He is made of white vinyl, with cat ears, rectangle eyes with a small highlight, short arms and a wavy hem. He is curious, a bit scared, and wants out.

| Clip     | When                               |
| -------- | ---------------------------------- |
| `idle`   | Always, between two others         |
| `wave`   | Says hello                         |
| `hop`    | Goes somewhere                     |
| `cheer`  | It worked                          |
| `scared` | A deadline, or a poke              |
| `knock`  | On the glass. Two knocks per loop. |
| `fall`   | Between two chapters               |

```ts
const ghost = createGhost();
ghost.play("cheer", { then: "idle" }); // once, then back to normal
ghost.look(0.3, -0.1); // turns his head
ghost.update(dt); // every frame
```

**Rules**

- **He is not everywhere.** He is in the hero, in 36 hours, and again from "Ask the ghost" to the end. He also stands next to the schedule. He is not in last year, prizes, sponsors or mentors. Leave it like that.
- **He never pops in, fades or vanishes.** He stays behind when you scroll on, or he falls into the next screen.
- **There is one of him.** Never two on a screen. A picture of him on a sticker or pin is fine.
- He stays completely inside the frame, and never covers a heading or a button.
- He has weight. He bends before a jump and squashes when he lands. No sliding.
- Do not recolour him, give him a mouth, or draw a new version with an image generator.

To change his shape or a clip, use Blender: [blender/README.md](blender/README.md). Move his arms only a little beyond the existing clips. The website uses simpler skinning than Blender, and creases show up at the shoulders.

**The logo** is `public/brand/logo.svg`. Do not redraw, recolour, stretch or animate it, and keep it at 92 px wide or more.

## 10. Motion

Things move like objects with weight, and only when something happened.

| What                         | Time          | Curve                                           |
| ---------------------------- | ------------- | ----------------------------------------------- |
| Step to the next chapter     | 1.5 s         | `easeInOutCubic`                                |
| Step inside a chapter        | 0.95 - 1.05 s | `easeInOutCubic`                                |
| Button stands up             | 0.55 s        | `--spring`, goes a little too far, then settles |
| Button pressed               | 0.08 s        | `--spring`                                      |
| Text or colour on hover      | 0.15 s        | `ease`                                          |
| Cartridge lands on the shelf | 0.55 s        | Falls faster and faster, then stops             |
| Sticker flies to its page    | 1.05 s        | Up, and flat onto the screen                    |
| Object follows the mouse     | speed 7 - 10  | `damp(current, target, speed, dt)`              |
| Page changes                 | 0.32 s        | Signal tears                                    |

- Use `damp()` for things that follow something. It looks the same at 60 and 120 frames a second. Do not write `x += (target - x) * 0.1`.
- Use `easeOutBack` or `--spring` when something lands. Not on text.
- **Do not fade or slide text in on scroll.** The text of a chapter moves with its scene, as if printed on the same film. One exception exists: the text on the page of a sponsor waits until the sticker has landed.
- One thing moves at a time. The rest waits.
- The ghost and the beat: `beat.value` is 1 on every beat of the music and falls to 0. He breathes with it. Use it for small things only.

**Scrolling.** On the home page one scroll is one step, and the page always stops where a screen is complete. On every other page scrolling is free. Do not trap scrolling anywhere else.

**Play.** The Play button walks through the story. When it feels slow, shorten the rests in `REST_SECONDS` in `experience/autoplay.ts`. Do not make the movement faster.

**Less motion.** The system setting and the switch in the menu both set `motion.isReduced`. Check it in everything that moves by itself. Then the thing is simply in its last place. In CSS, use `body[data-motion="less"]`.

## 11. Sound

There is one track, and a short sound for everything you touch. `experience/core/sound.ts` holds all of it.

```ts
sound.play("clunk", { volume: 0.4, pitch: 1.2, pan: x * 0.2 });
```

| Sounds                               | What they are for                                         |
| ------------------------------------ | --------------------------------------------------------- |
| `tube`, `dive`                       | The monitor turns on, and you go in                       |
| `press`, `tick`                      | A button is pressed. A small choice, or the mouse passes. |
| `slide`                              | Something is pulled out or pushed along                   |
| `clunk`                              | Something heavy lands                                     |
| `key`                                | A key goes down                                           |
| `peel`, `slap`                       | A sticker comes off, and goes on                          |
| `knock`, `crack`, `shatter`, `boom`  | The glass                                                 |
| `boop`                               | You poke the ghost                                        |
| `ping`                               | You click an LED wall, or a keycap in last year           |
| `whirr`, `win`                       | The claw machine                                          |
| `cut`, `fall`                        | A new page. Something falls into the next chapter.        |
| `power`, `alarm`, `swarm`, `shutter` | Menu, deadline, crowd of keys, photos                     |

**Rules**

- **One contact, one sound.** Two knocks on screen are two sounds, on the frame of the contact. Count them.
- A file holds one sound. If it has a second click inside, it will not match the picture.
- Sounds that repeat need three to five takes, or they turn into a machine gun. Quick repeats need a **soft** sound: a hard hit played fast sounds like a shot.
- It should sound like the material: plastic, glass, paper, metal. No beeps, sci-fi or cartoon noises.
- Small things are quiet. Set the general level with `gain` in `EFFECTS`, and one moment with `volume`.
- Move the sound to the side where it happens: `pan: x * 0.2`.
- Try a sound you have before you add one. A `pitch` of 0.8 or 1.3 can be enough.

**Files.** `public/sfx/<name>-<take>.mp3`, mono, 48 kHz, 96 kbps, a few KB each. All of them together are about 300 KB.

**The music** is "Enter the Party" by Kevin MacLeod, at 120 beats per minute. Each scene hears it through its own filter, set in `MOODS`: muffled behind the glass, thin on the phone, open once he is out. The licence asks for a visible credit, so the link in the footer has to stay.

**Licences.** Use sounds you made, or CC0 and CC BY. Never NC (not commercial), SA or ND, and never something from a video or a game. Add every sound and its author to [CREDITS.md](CREDITS.md).

## 12. Pictures

| What          | Where                                   | Format                               | Made with                                |
| ------------- | --------------------------------------- | ------------------------------------ | ---------------------------------------- |
| Event photo   | `public/photos/01.webp`, `02.webp`, ... | 1000 x 562 px, about 40 KB           | `cwebp`, then `npm run build-previews`   |
| Person        | `public/people/<group>.webp`            | One picture per group, 288 px each   | `npm run set-photo`                      |
| Sponsor logo  | `public/sponsor-logos/<slug>.webp`      | Up to 480 x 300 px, 1 to 17 KB       | `npm run set-logo`                       |
| Sponsor photo | `public/sponsor-photos/<slug>/`         | 4:3, about 800 px wide, WebP         | `cwebp`                                  |
| Pin           | `public/pins/<name>.webp`               | About 640 px, see-through background | Brand kit, then `npm run build-previews` |
| Link preview  | `app/share-image.jpg`                   | 1200 x 630 px                        | A screenshot of the hero                 |

- **Photos are real photos of HackByte.** Dark rooms, screens and people at work fit best. No stock photos and no generated people.
- Do not add filters, tints, frames or round corners. The glass gives every picture the same look.
- **Logos keep their own colours.** Ask the sponsor for a PNG or SVG that is at least 500 px wide.
- Turn a photo into WebP like this: `cwebp -q 80 -resize 1000 0 photo.jpg -o public/photos/20.webp`

## 13. Recipes

Run `npm run dev` first, and open <http://localhost:3000>. Most content is in `content/site.ts`. The page and the 3D both read it from there.

### Change text or dates

- Schedule, prizes, questions, team, menu and links are in `content/site.ts`.
- The lines on each screen are in `components/Chapters.tsx` (home) and `components/Pages.tsx` (other pages).
- **The dates are in several places.** When they change, edit all of these: `SITE` and `SCHEDULE` in `content/site.ts`, `Hero` in `components/Chapters.tsx`, and `components/Fallback.tsx`. To find the rest: `grep -rn "April\|2027" app components content`
- The "5 lakh" on the prizes screen is in `Prizes` in `components/Chapters.tsx`.

### Add a sponsor

1. Add them to `SPONSORS` in `content/sponsors.ts`, next to the others of their tier.

   ```ts
   {
     name: "Acme",
     tier: "silver",
     slug: "acme", // their page will be /sponsors/acme
     size: 1.6, // sticker: title 3, gold 2.3, silver 1.5 - 1.7, others 1.2 - 1.5
     tone: "violet",
     shape: "notch",
     at: [2.5, -1.3, 0.07], // place on the laptop, and a small tilt
     about: "What they do, in one short line.",
     site: "https://acme.com/",
   },
   ```

2. Prepare the logo: `npm run set-logo -- acme logo.png`. It cuts off the empty space and saves the file. When it tells you to add `logoPaper`, do so: that logo needs a dark label.
3. Look at the laptop on the home page. `at` goes from about -3.2 to 3.2 across and from -2.2 to 2.4 up. Stickers may overlap a little, but every name must be readable. Tilt them up to 0.16. Do not put two of the same `tone` side by side.
4. If they give a prize, put it in `PRIZES`. Its `sponsor` must be spelled exactly like their `name`, and it then shows up on their page. `steps` say how to win it.

You get the sticker, the cartridge, the page, the link in the site map and the keyboard version without more work.

### Change a tier

![The five kinds of cartridge](docs/design/cartridges.webp)

`TIERS` in `content/sponsors.ts` holds the names, the lines and the order. For a new tier, add its name to `TierId`, a colour to `TIER_COLORS` and a material to `shells`, both in `experience/kit/cartridge.ts`. Set its columns in `app/styles/shelf.css`: bigger sponsors get fewer columns, so their cartridges are larger. The boxes in that file decide where the 3D goes, so change the CSS and not the scene.

### Add or change a person

1. Change the name in `CREW` in `content/site.ts`, and their links and job in `content/people.ts`.
2. Put their photo in by their number in the list: `npm run set-photo -- mentors 3 photo.jpg`. This works for `mentors`, `organisers` and `speakers`.
3. When the tool says the picture has a new row, raise `rows` in `PHOTO_SHEETS`.

The badges make room by themselves. Long names shrink to fit.

### Add a photo

1. Save it as the next number: `public/photos/20.webp`.
2. Raise `PHOTO_COUNT` in `content/site.ts`.
3. Run `npm run build-previews`. Slow connections see that small version first.

### Change a prize

Edit `PRIZES`. **The claw machine holds ten prizes**, so replace one. An eleventh would sit inside another. `pin` is the toy in the claw machine. These five are free: `36H-timer`, `coffee-mug`, `rubber-duck`, `sudo-keycap`, `winner-trophy`. The coffee mug and the duck also stand next to the monitor on the first screen.

### Change the five hours

Edit `STOPS`. Keep five: with more, people get tired of scrolling here. `key` is printed on a keycap, so use four letters at most. Everything else belongs in `SCHEDULE`.

### Add a question

Add it to `QUESTIONS`. `answer` is spelled out on the board letter by letter, so use one short word in capitals with letters and digits only. `YES` and `NO` have their own spot. Put the rest in `detail`, in up to five words. Eight questions fill the screen, so replace one instead of adding a ninth.

### Change last year's numbers

Edit `STATS`. It has to be three numbers. The first one is drawn with exactly that many keycaps, so stay below about 10,000, with one comma at most.

### Add something to the menu

Add it to `CHANNELS`. `screen` is what the little monitor shows, in one or two short words. There are 12 monitors in a grid of 4 by 3, so replace one if you can.

### Add a page

First ask whether it can be a line in "Ask the ghost". If it has to be a page, copy how `contact` does it:

1. `content/site.ts`: add it to `PAGE_TITLES` and `ROUTES`.
2. `experience/types.ts`: add it to `PageId`, and its scene to `SceneId`.
3. `components/Pages.tsx`: write the text. Then put it in `app/layout.tsx` with the others.
4. `app/<name>/page.tsx`: the title and description for search engines.
5. `experience/scenes/<name>.ts`: the scene. Add it to `scenes/index.ts`. If the menu leads there, check `likelyScenes` in `experience/warmup.ts`.
6. `experience/navigation.ts`: add its scene and tone to `PAGES`.
7. `experience/layout.ts` for its height, and `PAGE_SPEED` in `experience/autoplay.ts`.
8. `app/styles/`: styles for the four window sizes, and for `body:not(.ready)`, when the 3D is not there yet.
9. `CHANNELS`, so people can find it.

Run `npm run typecheck` after step 2. It lists most of the files that still need the new page. It does not notice when you forget the text, the styles, the warmup or the menu.

### Add a sound

1. Make or find it, and cut it so it starts at once.
2. Save each take: `ffmpeg -i in.wav -ac 1 -ar 48000 -b:a 96k public/sfx/thud-1.mp3`
3. Add it to `EFFECTS` in `experience/core/sound.ts` with the number of takes and a `gain`. Start at 0.8.
4. Play it in the scene, at the moment of the contact.
5. Add it to `CREDITS.md`.

### Move a link of the old site

Short links such as `/prospectus` are in `redirects` in `next.config.ts`.

## 14. Tools

| For                     | Use                                                                                             | Notes                                                       |
| ----------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Text and data           | Any editor                                                                                      | Start in `content/`                                         |
| Styles                  | Plain CSS in `app/styles/`                                                                      | One file per part. No Tailwind, no CSS in components        |
| 3D scenes               | [three.js](https://threejs.org/docs/)                                                           | No React Three Fiber. Shared parts are in `experience/kit/` |
| The ghost               | [Blender 5](https://www.blender.org)                                                            | `blender/ghost.blend`. Then `npm run optimise-models`       |
| Scrolling               | [Lenis](https://lenis.darkroom.engineering)                                                     | Set up in `experience/scroll.ts`                            |
| Photos to WebP          | [cwebp](https://developers.google.com/speed/webp/docs/cwebp)                                    | Quality 80                                                  |
| Photos on badges, logos | `npm run set-photo`, `npm run set-logo`                                                         |                                                             |
| Cutting sound           | [ffmpeg](https://ffmpeg.org), [Audacity](https://www.audacityteam.org)                          | Listen on phone speakers too                                |
| Finding or making sound | [Freesound](https://freesound.org) (CC0, CC BY), [earshot](https://github.com/Leonxlnx/earshot) | The current effects were made with earshot                  |
| Contrast                | [WebAIM checker](https://webaim.org/resources/contrastchecker/)                                 | 4.5 for text, 3 for large text                              |
| Bad internet            | `npm run slow -- 3g`                                                                            | Also `2g`, `flaky` and `outage`. See the README             |
| Looking at one moment   | `experience.showMoment("hours", 0.5)` in the browser console                                    | Only with `npm run dev`                                     |
| The brand kit           | [hackbyte-5-brand-kit.vercel.app](https://hackbyte-5-brand-kit.vercel.app)                      | Posts, pins, stickers and the logo                          |

### Using an AI assistant

Give it this file and the recipe you need. Ask for a small change, and tell it to reuse `Key`, `Panel`, the CSS variables and the parts in `experience/kit/`. Then look for the usual mistakes: gradients, rounded cards, a small label above each heading, text that fades in, long words, and a second kind of button.

## 15. Checklist before a pull request

**Look at it**

- [ ] In the browser at 1440 x 900, 390 x 844 and 844 x 390
- [ ] Nothing covers a heading, and nothing touches the edge
- [ ] There is still a lot of empty space
- [ ] Only one mint button is on screen
- [ ] Text is readable on its background

**Use it**

- [ ] With the mouse, by touch, and with only the keyboard (Tab, Enter, Escape)
- [ ] The focus outline is easy to see
- [ ] With "Less motion" on in the menu
- [ ] With sound: every contact is heard once
- [ ] Back returns to where you were

**Read it**

- [ ] Every line is short and simple
- [ ] Names, dates and prizes are right

**Run it**

```bash
npm run format
npm run lint
npm run typecheck
npm run build
npm start                # and in a second terminal:
npm run slow -- 3g       # after changes to pictures, sounds, models or loading
```

- [ ] No errors in the browser console
- [ ] New pictures and sounds are small, and are in `CREDITS.md` if someone else made them

## 16. How heavy it may get

Many people open this on hostel Wi-Fi or on one bar of signal.

| What              | Now         | Try to stay below |
| ----------------- | ----------- | ----------------- |
| Ghost             | 136 KB      | 150 KB            |
| All sounds        | 300 KB      | 400 KB            |
| Music, comes last | 1.5 MB      | 1.5 MB            |
| One event photo   | about 40 KB | 100 KB            |
| One logo          | 1 - 17 KB   | 20 KB             |

Load files with `download()` or `loadTexture()`, never with a plain `fetch`. They try again when the connection breaks, and the important files go first. A file for one page is only loaded on that page. The logos on the shelf work like that.

## 17. Not finished

- **Text font.** Figtree stands in for PP Pangram Sans until there is a licence.
- **Sponsor photos.** The sponsor pages can show them, but there are none yet.
- **New pins.** A pin needs its outline in `experience/kit/outlines.json`. The outlines were traced from the brand kit, and the repository has no tool for that. Use one of the 15 that exist.
- **Alumni photos.** `npm run set-photo` does not know that group yet.
- **Rovo and InsForge logos** are small pictures and look a little soft. Ask them for larger ones.
