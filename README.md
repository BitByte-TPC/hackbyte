# HackByte 5.0

The site of HackByte 5.0, the hackathon of IIITDM Jabalpur. A ghost is stuck in an old monitor, and scrolling lets him out.

It is a Next.js app. The text is server rendered HTML. The 3D behind it is plain three.js and starts after the page is on screen.

## Run it

You need Node 24.

```bash
npm install
npm run dev
```

| Command             | What it does     |
| ------------------- | ---------------- |
| `npm run build`     | production build |
| `npm run lint`      | ESLint           |
| `npm run typecheck` | TypeScript       |
| `npm run format`    | Prettier         |

## Change the content

Everything people read or click is in [`content/site.ts`](content/site.ts): dates, schedule, prizes, sponsors, questions, team, links. The page and the 3D both read from it.

- **A new photo**: add `public/photos/20.webp` and raise `PHOTO_COUNT`.
- **A new prize**: add it to `PRIZES`. Its `pin` is one of the names in `experience/kit/badges.ts`.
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
  core/           renderer, CRT effect, sound, access to the HTML
  kit/            shared parts: ghost, monitor, keycap, LED wall, pins
  scenes/         one file per scene
blender/      the source of the 3D ghost
public/       models, sounds, photos
```

React renders the HTML once and then leaves it alone. From there `experience/core/hud.ts` is the only file that changes the page. That keeps React out of the frame loop.

The layout holds the text of every page. Moving between pages swaps the scene and the address without loading a document, so the sound and the picture never stop.

## Work on a scene

In development, `window.experience` helps in the console:

```js
experience.showMoment("hours", 0.5); // jump to the middle of a chapter
experience.getScene("claw").pick(2); // play the claw machine
```

The mascot has his own notes in [`blender/README.md`](blender/README.md). Music and font licences are in [`CREDITS.md`](CREDITS.md).
