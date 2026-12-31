# HackByte 5.0 frame delivery

> **Known issue: visibility on mobile is very limited.** This performance pass left mobile visibility unchanged. It still needs a separate design review.

Compared with `25b191f3586040a97321a0e745652bc308b51999` on `feat/hackbyte-5-ghost-site`. Node 24.18.0, `npm ci`, `npm run build`, `npm start`, Next 16.5.3, Three r188. Chrome 159.0.8154.113 headless with GPU enabled, ANGLE Metal on an Apple M5 (8 GPU cores, 16 GB unified memory), 60 Hz rAF. One laptop; phone viewports and touch were emulated. No physical Android, iOS or discrete GPU measurements.

## Follow-up: mobile and transition costs

These tests compare the first pass below with the follow-up changes. The same Mac rendered every frame, including the touch viewports. This pass keeps the existing geometry detail, DPR, MSAA, shadow resolution, reflection sampling, bloom, CRT and timing.

**Transition GPU time, median ms/frame.** In a temporary production build, alternated rendering every row with rendering only the rows each transition can show (ABBA, 27 timed two-draw batches per mode after five warmups, asynchronous GPU queries). Both modes shared shadow storage. The camera and viewport stay fixed. `core/seam.ts` bounds the rows sampled by the existing shader, including the mirrored blend and filter neighbours. `core/renderer.ts` applies the scissor only to source shots. Shadows, reflections, the falling object and final passes still render at full extent.

| Transition | 390 × 844 touch, DPR 2 | 1440 × 900, DPR 1 | 1497 × 933, DPR 2 |
| --- | ---: | ---: | ---: |
| Hero → rain | 11.45 → 9.23 | 11.02 → 8.71 | 16.53 → 15.83 |
| Stats → keyboard | 5.81 → 3.00 | 6.16 → 3.89 | 16.30 → 10.02 |
| Keyboard → prizes | 7.41 → 6.12 | 10.93 → 7.64 | 24.75 → 21.41 |
| Prizes → laptop | 11.65 → 8.51 | 11.14 → 8.06 | 22.06 → 19.20 |
| Laptop → mentors | 5.52 → 4.39 | 11.89 → 7.98 | 20.17 → 17.46 |
| Mentors → questions | 5.33 → 3.40 | 11.14 → 7.58 | 22.90 → 18.77 |
| Questions → finale | 6.12 → 5.03 | 10.77 → 9.36 | 20.67 → 19.60 |

High DPI still strains the GPU: keyboard → prizes p95 was 26.18 ms after scissoring. These fixed stress samples measure GPU work, separate from rAF intervals. Scissoring saves shading work but keeps both full-size targets. On Chrome's separate-resolve path each source has four HDR color/depth samples plus a resolved color and depth attachment. Their combined nominal storage is ~78–85 MiB at 585 × 1266 and ~449–490 MiB at 2620 × 1633. A shared multisample buffer would need careful testing of resolves and reflected draws; the current code keeps Three's standard path.

- **Retained textures.** `kit/stage.ts` shares storage across sequential dynamic suns. Each sun redraws its own shadow; the cached desk shadow stays independent. A multi-page visit recorded 13 → 2 pairs of 2048² RGBA8 + DEPTH_COMPONENT24 allocations. Eleven fewer pairs save ~308–352 MiB of nominal texture storage assuming 3–4 bytes/depth pixel. Physical memory depends on the driver. Keep one shadow-casting sun per stage.
- **Shelf.** `kit/cartridge.ts` batches static board parts by material. First shelf view at both touch sizes: 59 → 16 full-frame draw calls, still 1,102 triangles. The shared mesh can submit extra offscreen triangles when partly clipped. `kit/stickers.ts` reuses printed textures between laptop and sponsor while preserving separate peel animations.
- **Visual check.** Compared the three rendering changes together at 720 × 450, 390 × 844 and 844 × 390 (64 paired canvas frames each, including forward/reverse seams, hover and shatter). 174/192 were RGB-identical. On transitions the largest channel difference was 1/255. On the cartridge it was 9/255 on hover, with 97 changed channels in that frame. No visible gaps or missing effects.
- **Cold shaders.** With Chrome's 4× CPU slowdown, rapid jumps exposed first-use shader waits on the cabinet and sponsor pin. `warmup.ts` now prepares a representative sticker and pin while the sponsor scene is offscreen; this can request one pin early (~38 KB). In three fresh shelf → GitHub visits per version, links after selection fell from seven to two; worst intervals still reached ~133 ms on both. Preparing prize bevels a chapter earlier gave inconsistent results and was removed. Jumps that outrun adjacent warmups can still block: an earlier stress run saw a 1,042 ms prize-entry task. The audio device also remains a cold startup cost.

**Final production replay.** At 1440 × 900, three cold and three warm runs on the LAN address all won a prize and shattered the glass. Median/p95 16.7/16.8 ms, 60 of 11,933 intervals >33.3 ms, 24 >50 ms, 264 estimated misses and 30 long tasks. Every post-startup interaction p95 was ≤16.8 ms, but startup p95 was 50.1 ms. The emulated phone replay had five intervals >33.3 ms, all during startup; none in 705 intervals covering swipes, rotation and the first hop. Menu cancellation, visibility, direct links, delayed ghost, reduced motion and resized shatter passed.

**Same-session control.** The later runs had more stalls than the first series below. To check this, alternated the first pass and follow-up (ABBAAB; one cold and warm visit per launch) on a shorter route: power → shelf → schedule → finale → shatter. Both builds now showed startup p95 of 66.7 ms and overall p95 of 16.8 ms. Median cold time to the runner's Enter was 1,020 → 1,082 ms, Enter duration 72 ms both. Intervals >50 ms fell 36 → 28, estimated misses 284 → 267, long tasks 39 → 35. Shelf entry still reached 167 ms and finale entry 133 ms. The GPU gains are clearer than the change in frame delivery. Compare like-for-like runs; the first series used loopback on a different occasion.

## First pass: production interactions

Three fresh Chrome launches per build, each followed by a same-context warm navigation. OS, driver and shader caches can persist. Scripted Enter, arrows and Space; history navigation to mentors, shelf, schedule and finale; mouse hover and wheel; three Enters. The runner checked scroll destinations and the win and shatter states. A preliminary baseline run lost a step and missed the prize; the table uses the repeated, landing-checked series on both builds.

**1440 × 900, DPR 1.** Every interaction met the 20 ms p95 target before and after. After the first press, the worst interval fell from 150.1 to 50.0 ms, with more short hitches entering the shelf and finale. Including startup, estimated missed refreshes rose from 40 to 51. Quality stayed at 1 throughout.

Before → after, pooled by interaction. Every row had a **16.7 ms median**. Counts are strict rAF interval thresholds, estimated missed 60 Hz slots (`round(ms × .06) − 1`, minimum 0), and PerformanceObserver long tasks (LT). Key = median keydown Event Timing duration, quantized, entries ≥16 ms only. Move = median mark to first sampled ≥1 CSS px of movement, including automation and easing. Neither measures light reaching the eye.

| Interaction | p95 ms | >33.3 | >50 | Missed | LT | Key ms | Move ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Cold (3) | 16.7→16.8 | 9→8 | 4→3 | 36 | 5→4 | 40→24 | — |
| Warm (3) | 16.8→16.7 | 0→7 | 0 | 4→15 | 0→1 | 40→32 | — |
| All (11,960→11,958 frames) | 16.8→16.7 | 9→15 | 4→3 | 40→51 | 5 | 40→32 | — |
| Startup | 33.3→16.8 | 2→3 | 0→3 | 6→23 | 2→3 | — | — |
| Power and dive | 16.8→16.7 | 3→2 | 3→0 | 23→2 | 3→0 | 40→32 | — |
| Hero walk | 16.7 | 0 | 0 | 0 | 0 | 40→24 | 74.8→72.1 |
| Rain | 16.8→16.7 | 0 | 0 | 1→0 | 0 | 40→24 | 86.1 |
| 450 | 16.8 | 0 | 0 | 0 | 0 | 48→24 | 93.8→88.4 |
| 90 (including repeat) | 16.7 | 1→0 | 0 | 2→0 | 0 | 40→24 | 91.4→89.7 |
| Reverse | 16.8→16.7 | 0 | 0 | 0 | 0 | 40→32 | 92.2→93.9 |
| To keys | 16.7 | 0 | 0 | 0 | 0 | 40→24 | 89.5→87.0 |
| Four hops | 16.8→16.7 | 0 | 0 | 0 | 0 | 40→32 | 75.2→74.3 |
| To prizes | 16.8 | 1→0 | 1→0 | 2→0 | 0 | 48→32 | 92.5→89.3 |
| Prize drop | 16.7 | 0 | 0 | 0 | 0 | 40→24 | — |
| Mentors entry | 16.7→16.8 | 0 | 0 | 1 | 0 | — | — |
| Badge hover | 16.8→16.7 | 1→0 | 0 | 2 | 0 | — | — |
| Shelf entry + scroll | 16.7→16.8 | 1→4 | 0 | 3→10 | 0 | — | — |
| Schedule + scroll | 16.7 | 0 | 0 | 0 | 0 | — | — |
| Finale entry + two hits | 16.7→16.8 | 0→6 | 0 | 0→13 | 0→2 | 32→24 | — |
| Third hit + shatter | 16.8→16.7 | 0 | 0 | 0 | 0 | 40 | — |

**Startup tradeoff.** Opening the audio device during boot and suspending until power moved a synchronous stall earlier. Median cold navigation to the runner's first Enter rose 185→398 ms; cold Enter duration fell 176→24 ms. Warm: 202→196 ms and 40→48 ms. Across story steps, median/p95 movement onset was 85.7/97.9→84.5/96.4 ms. The site can still accept a click before the runner waits for full readiness. In a separate alternating cold check the monitor became live at 128→229 ms. A slower preliminary series hit a 567 ms startup interval. Results vary with host load.

**DevTools Performance**, separate cold traces: 53→15 `DroppedFrame` events, including 33→0 during power and 0→3 near the first glass hit. These events are separate from estimated rAF misses. Badge layouts 55→3, shelf layouts 62→4, shelf style recalculation 451→80 ms. Median time from scheduled wheel dispatch to movement, including script overhead, rose from ~64 to ~85 ms on the shelf and ~60 to ~62 ms on the schedule. An intermediate trace spent 64 ms building prizes in one idle slot; the final trace split them into ten callbacks of 1.2–6 ms each. A full scene build or first upload can still overrun an idle slot, especially jumping past the adjacent scenes.

**Additional samples.** One cold and warm pair per build at 1497 × 933 DPR 2, quality 1: overall 16.7/16.8 ms both; power p95 33.3→16.8 and keys-to-prizes 33.4→16.8. >33.3 ms 44→15, >50 ms 10→2, missed 147→40, LT 11→3. Startup p95 **83.3→33.4 ms** missed the target. One emulated touch run per build (portrait stats, reverse, rotate, landscape stats, keyboard and hop): 16.7/16.8→16.7/16.7 ms, no >33.3 ms intervals, misses or LT. First landscape swipe to movement 135→178 ms. These smaller samples are directional.

## Fixed-resolution checks

Separate, temporary production builds: seed reset per scene, pointer centred, 50 ms simulation steps, fixed scroll and camera paths, 640 × 360 DPR 1. Three `info.autoReset=false`, reset before `director.draw` including the shadow, reflection, join, falling object, post and overlay draws. The stats-to-keyboard sample is six updates into a parked midpoint; camera-dependent culling differs slightly from the prior audit.

| Moment | Triangles before → after | Calls before → after |
| --- | ---: | ---: |
| Monitor at rest | 33,754 → 17,794 | 52 → 32 |
| Hero | 60,564 → 60,564 | 39 → 39 |
| Signups | 759,488 → 759,488 | 9 → 9 |
| Accepted | 759,488 → 54,008 | 9 → 9 |
| Projects | 759,488 → 10,808 | 9 → 9 |
| Keyboard | 988,238 → 279,438 | 40 → 40 |
| Prizes | 523,092 → 248,532 | 122 → 122 |
| Stats to keyboard | 1,745,787 → 288,307 | 40 → 40 |
| Keyboard to prizes | 1,510,039 → 526,679 | 156 → 156 |
| Mentors | 25,264 → 25,264 | 119 → 119 |
| Shards, 100 ms | 57,507 → 57,507 | 62 → 62 |
| Shards, glow zero | 87,339 → 87,334 | 88 → 83 |

Both cap and disc counts returned to 450 on the first reverse update and to 6,329 below stat 1. Touch starts at 2,600. Aspect ratios over 2 keep the full set. Five labelled keys and all 260 balls remain.

[Matched crops, original left, optimized right](performance.webp): flight, two wave frames, falling key, cabinet and reflection, third hit. At 1440 × 900 the stats and hero were pixel-identical. The key rims catch slightly narrower highlights. Three dish rings reduced mean absolute RGB error from 2.81 to 2.44/255 at midpoint versus two rings. Prizes differed by 0.05/255, the 100 ms shatter by at most one channel level. The falling key can show a rougher edge at low DPR. Later screenshots include the independently timed CSS text reveal.

**GPU experiments.** Asynchronous `EXT_disjoint_timer_query_webgl2`, upper median ms/frame in batches of four draws at a fixed pose, 36 samples after six warmups. At 1440 × 900, baseline → final: stats-to-keys 10.41 → 5.56, keyboard 7.46 → 4.83, keys-to-prizes 15.64 → 11.93. Single-scene timings varied: 6,329 caps 4.56 → 5.62, 450 caps 3.67 → 4.96, 90 caps 3.51 → 3.88, prizes 3.87 → 4.63. These stress measurements include driver variability. They don't predict presentation latency.

On the two-ring geometry build, keys-to-prizes measured 13.31 ms; changing just joined MSAA to zero gave 9.95, omitting depth resolves 11.41, and also removing glow depth 11.64. The latter saves attachments. Both scenes still animate at 4× MSAA and the falling object retains depth. Zero-glow finale 5.70 → 2.86 ms in isolation. Kept 768² reflections, 2048² dynamic shadows and the original ripple/tear/shake math: 512/384, 1024 and branching gave mixed results. Only the stationary desk shadow is reused, refreshing through the last frame of each knock. No whole-scene cache; animation and texture changes remain live.

## Adaptive quality

At DPR 2, capping the two-ring build's scene targets from 2520 × 1575 to 1833 × 1146 cut GPU time from 49.92 to 26.27 ms for keys-to-prizes, still over budget. The output stays at the existing DPR cap (1.75 fine, 1.5 coarse). Only under sustained load, cap internal pixels at 2.1M before scaling. Two consecutive 500 ms windows above 20% slow frames (>22 ms) lower quality; 8.5 stable seconds restore a step, with a 1.5 s cooldown. Simulation still caps at 50 ms.

With alternate rAF callbacks withheld at 1497 × 933, DPR 2, internal width stepped 2620 → 1468 → 1175 → 918 (quality 1/.8/.64/.5). After a simulated visibility change it returned through those steps once, about 10 s apart. Canvas stayed 2619 × 1632 and scroll stayed at 4012 px. Fixed-pose captures also covered 390 × 844 and 844 × 390 DPR 2 coarse (585 × 1266 and 1266 × 585), and 1920 × 800 DPR 1.

## Review and rollback

- Browser checks included direct links, sponsor back/scroll restoration, nested scrolling, rotation, queued/reversed gestures, Home/End, Escape, reduced motion, autoplay takeover, resizing during shatter, missing parallel compilation/idle API and no WebGL. Under `npm run slow -- 3g`, the final monitor became live at 8.7 s, accepted power before the ghost loaded and reached the hero at 12.5 s.
- Compared 188 paired frames (1152 × 720, scripted scroll, 60 Hz simulation sampled at 20 fps) through all four hops, the falling key and prize drop. Scroll, section and canvas width matched throughout. Full autoplay scheduled tube, dive, three keys, alarm, win, two cracks, shatter and boom (482 ms later). Verified Web Audio calls with Chrome muted; speaker latency and audible sync remain unverified.
- Geometry: `experience/kit/loft.ts`, `scenes/{swarm,swarmCount,hours,claw}.ts`.
- Startup and GPU: `index.ts`, `warmup.ts`, `director.ts`, `kit/badges.ts`, `core/{renderer,postprocessing,sound}.ts`, `scenes/boot.ts`. Each idle callback prepares one pin, builds, compiles or draws into a 32 × 32 HDR target. The route determines priority. New input, scrolling, the dive and chapter transitions defer pending stages. In-flight JS, image decoding and driver work can still delay a frame.
- Timing, layout and controls: `loop.ts`, `layout.ts`, `core/{quality,hud,gesture}.ts`, `scroll.ts`, `navigation.ts`, `controls.ts`. Step durations are unchanged. A fresh gesture in the final 220 ms or cooldown can queue once; stale gestures expire.
- Checks: `node --test tests/experience.test.mjs` (8 passing), `npm run build`, `npm run typecheck`, `npm run lint`, `git diff --check`. `DESIGN.md` documents the warmup list and shadow constraint.
- To roll back, revert the performance commit, rebuild and restart. The Next.js guidance in `AGENTS.md` is independent of the runtime changes.

References: [Three renderer](https://threejs.org/docs/pages/WebGLRenderer.html), [render targets](https://threejs.org/docs/pages/RenderTarget.html), [MDN WebGL practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices), [high DPI](https://web.dev/articles/canvas-hidipi), [DevTools frames](https://developer.chrome.com/docs/devtools/performance/reference), [WebGL timing discussion](https://stackoverflow.com/questions/52910921/measuring-webgl-frame-latency). Checked r188 `WebGLRenderer`, `WebGLTextures`, `WebGLShadowMap` and `Reflector`: the reflector already suppresses repeated shadow updates, and `compileAsync` includes the non-parallel fallback.
