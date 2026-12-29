# HackByte 5.0

The site of HackByte 5.0, the hackathon of IIITDM Jabalpur. A ghost is stuck in an old monitor, and scrolling lets him out.

**Changing text, colours, pictures, 3D or sound?** Read [`DESIGN.md`](DESIGN.md) first. It has the rules of the style and a recipe for every common change.

It is a Next.js app. The text is server rendered HTML. The 3D behind it is plain three.js and starts after the page is on screen.

## Run it

You need Node 24.

```bash
npm install
npm run dev
```

| Command                  | What it does                                    |
| ------------------------ | ----------------------------------------------- |
| `npm run build`          | production build                                |
| `npm run lint`           | ESLint                                          |
| `npm run typecheck`      | TypeScript                                      |
| `npm run format`         | Prettier                                        |
| `npm run slow -- 3g`     | the built site on bad internet, see below       |
| `npm run build-previews` | small stand-ins, after a photo or a pin changes |
| `npm run set-photo`      | the photo on a name badge, see below            |
| `npm run set-logo`       | the logo on a sponsor's cartridge, see below    |

## Change the content

Almost everything people read or click is in [`content/site.ts`](content/site.ts): dates, schedule, prizes, questions, team, links. The page and the 3D both read from it.

- **A new photo**: add `public/photos/20.webp`, raise `PHOTO_COUNT` and run `npm run build-previews`.
- **A person with a name badge**: change the name in `CREW`, and the links and job title in [`content/people.ts`](content/people.ts), then set the photo by its number in the list: `npm run set-photo -- mentors 3 photo.jpg`. When a picture gets a new row, raise `rows` in `PHOTO_SHEETS`.
- **A sponsor**: [`content/sponsors.ts`](content/sponsors.ts) holds the sticker, the cartridge on `/sponsors` and the page. Prepare the logo with `npm run set-logo -- <slug> logo.png`. Their prize comes from `PRIZES`. Photos go in `public/sponsor-photos/<slug>/`, with the file names in `photos`.
- **A new prize**: change one in `PRIZES`. The claw machine holds ten. Its `pin` is one of the names in `experience/kit/badges.ts`.
- **A short link** such as `/prospectus`: `next.config.ts`.

## Where things are

```
app/          routes, metadata, styles
components/   the HTML of every section
content/      all text and data
experience/   the 3D
  index.ts        loads the models, then starts everything
  story.ts        the chapters and where scrolling comes to rest
  scroll.ts       one gesture is one step
  autoplay.ts     the Play button, with the seconds of rest at each stop
  navigation.ts   pages, menu and address bar
  controls.ts     mouse, touch and keyboard
  director.ts     picks the scenes on screen and draws them
  core/           renderer, CRT effect, sound, downloads, access to the HTML
  kit/            shared parts: ghost, monitor, keycap, LED wall, pins
  scenes/         one file per scene
blender/      the source of the 3D ghost
docs/         pictures for DESIGN.md
public/       models, sounds, photos
```

React renders the HTML once and then leaves it alone. From there `experience/core/hud.ts` is the only file that changes the page. That keeps React out of the frame loop.

The layout holds the text of every page. Moving between pages swaps the scene and the address without loading a document, so the sound and the picture never stop.

## Bad internet

The site has to work on hostel Wi-Fi and on a phone with one bar, so it loads in this order:

1. The page with its styles, and a still picture of the monitor.
2. The 3D code. From here the monitor is real and can be turned on. It shows static if the ghost is late.
3. The ghost, then photos and pins, then sound effects, then music.

`experience/core/download.ts` tries again when a file breaks or goes quiet, and goes on from where it stopped. `components/EarlyScript.tsx` does the same for the page's own scripts. Pins and photos have a small preview, so nothing is ever blank.

To see it, run `npm run build && npm start`, and in a second terminal `npm run slow -- 3g`. Open the address it prints. The networks are `fast`, `4g`, `3g`, `2g`, `flaky` (files break or freeze) and `outage` (the signal comes and goes).

## Work on a scene

In development, `window.experience` helps in the console:

```js
experience.showMoment("hours", 0.5); // jump to the middle of a chapter
experience.getScene("claw").pick(2); // play the claw machine
```

The mascot has his own notes in [`blender/README.md`](blender/README.md). Music and font licences are in [`CREDITS.md`](CREDITS.md).
