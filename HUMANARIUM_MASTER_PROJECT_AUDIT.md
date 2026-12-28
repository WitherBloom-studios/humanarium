# HUMANARIUM: MASTER PROJECT AUDIT

**Version:** 1.8
**Date:** December 27, 2026
**Source audited:** GitHub `WitherBloom-studios/humanarium`, commit `6671b5b` (Dec 26, 2026)
**Target:** Unreal Engine 5.8 with Blender, faithful 1:1 port, for **Steam (Windows), Google Play (Android) and Xbox**
**Implementation status:** APPROVED TO START by the owner, Dec 27, 2026, once the Unreal import test passes. Rule: **audit each part before building that part**
**Rule:** the original game files are read-only. This document is the only file added.

**How this was checked.** Items marked **[code]** were read or extracted from the source. Items marked **[run]** were confirmed by running the real game in a headless browser. Items marked **[handoff]** come from the earlier ChatGPT handoff and were not re-checked here.

> **Confirmed Dec 27, 2026:** GitHub Desktop shows `D:\Humanarium` on `main` with no changed game files. The only differences are four new text notes from the earlier audit (`save-field-*.txt`, `save-lifecycle-check.txt`).

---

## 1. Status register

| Task | Status | Notes |
|---|---|---|
| O-01 Save fields and lifecycle | **COMPLETE** | Section 3, Appendix A |
| O-02 Cross-system dependency map | **COMPLETE (static map)** | Section 4, Appendix B. Whole event chains belong to O-03 |
| O-03 Event-chain verification | PARTIAL | Endings, damage/repair, resume and Wall move are done. The rest is open |
| O-04 Visual comparison audit | NOT STARTED | The game runs headlessly, so reference screenshots can be captured automatically |
| O-05 `cover.jpg` and `icon.png` | **COMPLETE** | Section 6 |
| O-06 Browser replacement map | PARTIAL | Section 7 adds save, reload and session behavior |
| O-07 Unreal architecture | NOT FINALIZED | Constraints from O-01 and O-02 in section 8 |
| O-08 Asset inventory | PARTIAL | All model groups exported and measured (section 10). Particles, screen effects, UI art and other neighbors' looks still to list |
| O-09 Animation and pose inventory | PARTIAL | All 124 poses can be sampled; 3 baked and opened in Blender (section 10) |
| O-10 Sound and music inventory | MOSTLY DONE | Every song, effect, voice, ambience and sting recorded to files with original volumes. Trigger list still to finish |
| O-11 Controls | PARTIAL | |
| O-12 Progression map | PARTIAL | Ending gates done |
| O-13 Save migration and reconstruction | PARTIAL | Rules in 3.7 and 8 |
| O-14 Feature-to-Unreal mapping | NOT STARTED | |
| O-15 Final completeness review | NOT STARTED | |

---

## 2. Corrections to the handoff

| Handoff said | Actual | Evidence |
|---|---|---|
| 15 music themes | **16**. `peek.js:196` adds the Tri-Scope song at load time | [run] |
| 84 unique missions | 84 is only the base list in `data.js`. Other files add more at load time: **194** in the running game (14 each, but 13 for Kit and Finn) | [run] |
| Items as listed in `data.js` | 68 in `data.js`, **96** once every file has loaded | [run] |
| "Advances the day if the *saved time* is greater than 0.7" | `S.t` is the **time of day** (0 to 1). Saving in the evening means the next load starts the next morning (`t = .02`, `day + 1`) | [code] `game.js:608` |
| Offline time reduces needs with a floor of 38 | True, but the floor also **raises** needs: a meter saved at 5 comes back at 38 even with no time away | [code] `game.js:608` |
| Sleeping advances the clock 5x | Only when the first human is asleep (or is in another room) **and** it is properly night (`W.night > .6`) | [code] `game.js:611` |
| `told` is an uncertain save field | **Not saved.** It is a temporary flag on walk obstacles and pets | [code] `out.js:123`, `pets.js:72` |
| `S.wall.pets` is a pet-room selection | It is the last room entered, used as the fallback home for the main human and friend | [code] `wall.js:115`, `rooms.js:19` |
| Field list | **Missing:** `tday`, `themeS`, `trips`, `lastWay`, `peek`, and settings `dark`, `hud`, `peek`, `peekTip`, `peekC` | [code] |

**General lesson:** `data.js` is not the full data set. Many files add content when they load, so Unreal data tables must be exported from the **running game**, never copied from `data.js`.

---

## 3. O-01: normalized save schema

### 3.1 Where data is stored

| Key | Storage | Contents |
|---|---|---|
| `humanarium-save-1`, `humanarium-slot-2`, `humanarium-slot-3` | localStorage | The three save slots |
| the same + `-bak` | localStorage | Backup, written once at each in-game day rollover |
| `humanarium-photos`, `humanarium-photos-2`, `-3` | localStorage | Up to 24 photos per slot |
| `humanarium-set` | localStorage | Device settings, shared by all slots |
| `hum-go`, `hum-peek`, `hum-at` | sessionStorage | One-time notes passed across a page reload |

### 3.2 Fields created by `fresh()` (33)

| Field | Type | Meaning |
|---|---|---|
| `v` | 1 | Schema version. **Written but never read**; there is no version-based migration |
| `def`, `name` | id, text (max 12) | Main human |
| `friend` | null or `{def, name, trust}` | Second human |
| `coins`, `trust` | number, 0-100 | Zibs; the main human's trust |
| `solved`, `quirks`, `duos`, `uses` | id lists | Needs solved, habits seen, pair activities seen, furniture uses seen |
| `mystery` | null or `{id, clues, tried[]}` | Current mystery |
| `wait` | seconds | Delay before the next mystery |
| `rooms`, `tier` | 1-9, 0-3 | Normal habitat size |
| `items` | `{needId: {lv, x, z, supply, r, dish?, out?}}` | Need furniture. `r` = quarter turns, `out` = on the sale table |
| `decor` | `{itemId: {x, z, r, out?}}` | Decorations |
| `dmg` | `[{m, x, z, busy?}]` | Breakout damage. `busy` is temporary but can leak into the save; loading resets it |
| `meters` | `{needId: 0-100}` | The main human's needs |
| `t`, `day` | 0-1, integer | Time of day, day number |
| `stash` | 0-3 | Hidden food cubes |
| `ev`, `bo` | seconds | Timers: next event, next breakout |
| `sec`, `skill`, `foiled` | `{id: number}` | Security levels, escape skill (1-3), foils since the last skill rise |
| `ms` | `{0: {i, c}, 1: {i, c}}` | Mission index and count: 0 = main, 1 = friend |
| `ended` | bool | First ending seen (see 3.6) |
| `tips` | `{tipId: 1}` | One-time messages already shown |
| `know` | `{humanId: {foods, thing, habit, wear, color, pets}}` | What has been learned about each human |
| `wear` | `{humanId: {slot: itemId, slotC: colorIndex}}` | Outfits. Slots: top, legs, shoes, hat, face |
| `closet` | `["slot:itemId"]` | Clothes owned |
| `snd` | bool | **Legacy.** Only read once, to set the first mute setting |

### 3.3 Persistent fields created later

**People and relationships**

| Field | Shape | Meaning |
|---|---|---|
| `mates` | `[{def, name, trust, ms?}]` | Third and fourth humans, before the Wall. Emptied when the Wall is built |
| `need` | `{humanId: {needId: 0-100}}` | Need meters for everyone except the main human |
| `rel` | `{"a\|b": -100..100}` | Relationship score, ids in alphabetical order |
| `bond` | `{"a\|b1": 1, "a\|b2": 1}` | Milestones already rewarded: suffix 1 = friends, 2 = best friends |
| `today` | `{humanId: [[event, detail?]]}` | Today's diary events, max 9 each |
| `diary` | `{humanId: [{d, t[]}]}` | Written diary pages, last 12 each |
| `dread` | `{humanId: day}` | Day each diary was last read |
| `dfound` | `{humanId: 1}` | Diary has been found |
| `escN`, `lastPlot`, `lastWay` | map, id, id | Escape count per human, last plot type, last breakout method |

**Mysteries, events, visitors**

| Field | Shape | Meaning |
|---|---|---|
| `lonely` | mystery or null | Friend mystery parked while a required one runs |
| `lastEv` | id | Prevents the same event twice in a row |
| `endT` | seconds | Countdown to the first ending |
| `visT` | seconds | Countdown to the next visitor (starts at 200) |
| `visDay`, `pk`, `vis` | day, 0/1, number | Last visit day, alternates park and normal visits, total visits |
| `pals` | `{neighborId: 1-3}` | Best visit result per neighbor |
| `show` | `{d, th, done}` | Today's Pet Human Show and its theme |
| `showLv`, `ribbons` | 0-3, `{humanId: [1st, 2nd, 3rd]}` | Show rank, ribbons won |
| `rides` | `{rideId: 1}` | Park rides tried |
| `gd`, `gl` | day, number | Holiday tree: day of the count, presents left |
| `deal` | `{d, id, got?}` | Shop daily deal |

**Health, outings, collections**

| Field | Shape | Meaning |
|---|---|---|
| `sick` | null or `{who, ill, t, seen}` | Current illness. Heals by itself after 420 seconds |
| `illT`, `lastIll`, `cured` | seconds, id, number | Next illness timer (starts at 330), last illness, total cured |
| `cone` | null or `{id, d}` | Who wears the vet cone, and on which day |
| `tricks` | `{humanId: {trickId: 0-100}}` | Trick progress. 100 = learned |
| `tday` | `{d, n: {humanId: count}}` | Lessons today, resets daily |
| `walks` | number | Total walks. **This unlocks walk locations** |
| `wday` | `{d, w: [humanId]}` | Who has walked today, resets daily |
| `finds` | `{findId: count}` | Walk treasures |
| `trips`, `tripBest`, `tripDay` | `{tripId: count}`, `{tripId: best}`, day | Trips taken, best result, last trip day |
| `pets` | `{humanId: [{k, n, b}]}` | Pets: kind, name, pats |
| `shots` | `{shotId: 1}` | Photo challenges done (the pictures are stored separately) |
| `themes`, `themeS` | `{themeId: day}`, `{themeId: 1}` | Themes completed, theme reactions seen |
| `tro`, `cnt` | `{trophyId: day}`, `{foil, z}` | Trophies; running totals for foiled escapes and most zibs held |
| `hints` | `{hintId: 0-9}` | Hint show count. Above 2 = hidden, 9 = learned |
| `peek` | `{humanId: {k: 1}, m: {k: 1}}` | Tri-Scope discoveries. **Written directly into the stored save, bypassing the normal save function** |
| `fin` | day | Final ending seen (see 3.6) |

**Weather and season**

| Field | Shape | Meaning |
|---|---|---|
| `sea` | `''`, season or `'winter'` | Manual season |
| `sea0` | `{d, i}` | Start day and season for the automatic cycle |
| `wx` | `{k, t, in?, w?, f?}` | Weather kind, seconds left. `in` = poured from the cloud jar, `w` = jar waiting to be opened, `f` = play the first-time scene |
| `wxm`, `wxs` | `{kind: 1}`, `{reactionId: 1 or 2}` | Weather introduced, reactions seen (2 = through the cloud jar) |
| `jar`, `jarK` | `{kind: 1, n}`, kind | Cloud jar discoveries and use count, last kind |
| `xmas` | bool, or missing | Holiday override. Missing = use the PC's calendar (December and Jan 1-6) |
| `last` | timestamp | Last save time, for offline progress |

### 3.4 The Wall: `S.wall`

| Field | Meaning |
|---|---|
| `rooms[40]` | `{name, own, items, decor, dmg, st:{w,p,f,l}, type?, who?, said?}` |
| `order[40]` | Wall position to room index |
| `store` | `{itemId: count}`. Need items use id + level, such as `food2` |
| `cur`, `sel`, `pets` | Room open now, room highlighted, last room entered |
| `guests` | `[{def, name, trust, home, ms:{i,c,v}}]` |
| `base` | Housemates at the time of the move. Human limit = `base` + rooms opened beyond 3 |
| `at` | `{humanId: roomIndex}` |
| `open0` | Read at `bonds.js:16` but **never written**, so it is always 3 |

- `type` is one of 12 room types. `who` empty or missing means everyone is allowed. Bedrooms hold 2, others 14.
- **Shared data:** `S.items`, `S.decor` and `S.dmg` are the *same objects* as the open room's. In the save file they are written twice. On load the room's copy wins and the top-level copy is ignored. Unreal should store the room copy only.

### 3.5 Not in the save

- **Derived:** trophy progress, mission progress for some types, number of open rooms, storm and season tint, sick or bed status.
- **Runtime only:** `G0` (view, modal, watch, drag, camera...), `agents`, `guests`, `slots`, `BO` (breakout), `VIS` (visitor), `Rooms.tm` and `Rooms.trips`, all timers. **A breakout, visit, walk or trip in progress is lost on reload.**
- **Device settings (`SET`):** `mus`, `sfx`, `on`, `txt`, `gfx`, `vib`, `slot`, `dark`, `hud`, `peek`, `peekTip`, `peekC`.
- **Photos:** `{id, u (image), t (text), d (day), fav?}`. When there are more than 24, the oldest non-favorite is removed.

### 3.6 `S.ended` versus `S.fin`: resolved

They are two different endings. Neither depends on the other.

| | `S.ended` | `S.fin` |
|---|---|---|
| Value | true / false | The day number it was seen |
| Ending | "We can understand you too" sign | "The last page": the lamp and credits |
| Requires | A friend, all 15 needs solved, daytime, nothing else going on | All 40 Wall rooms open |
| Starts | By itself after a countdown (`endT`) | Offered on the Wall, or from the Guide |
| Reward | 200 zibs, +20 trust | 500 zibs, +100 trust for everyone |
| Replay | Never | Yes, with no second reward |

`ended` is set when the scene *starts*, so any save from then on records it. Quitting before the last card can lose both the scene and its reward.

### 3.7 Lifecycle and migration

- **Autosave:** every 6 seconds in play, every 8 on the Wall, on many actions, and when the page is hidden or closed.
- **New day:** diary pages are written, then the backup is made, then sleep is set to 100 for everyone.
- **Resume skipping to morning** does *not* run the new-day steps: no diary page and no backup.
- **Loading** merges only the top level over `fresh()`. Missing nested values are repaired where they are used.
- **Old-save repairs to preserve:** ownerless snail becomes a pet named Gerald or 50 zibs (`pets.js:55`); housemate missions get `v: 2` (`game.js:481`); hints are marked learned for experienced players (`intro.js:46`); a missing friend becomes "Pal" (`game.js:608`); missing Wall damage lists and room styles are filled in (`wall.js:168`).
- **Import** strips `<` and `>`, caps text at 400 characters and lists at 5,000 entries, and rejects unknown humans.

### 3.8 Bug found in the original: repaired damage returns on the Wall

**Confirmed by running the game [run].** In a Wall room, fixing damage replaces the active damage list instead of editing it (`game.js:474`), so the room keeps its old list. After leaving and re-entering, or reloading:

- repaired damage **comes back**, although the player paid 8 zibs for it;
- new damage made after a repair, during the same stay, **disappears**.

The normal house is not affected. The browser fix is one line, but it has **not** been applied because the source is read-only.

**Decision needed (D-1):** copy this bug into Unreal, or fix it? Recommendation: fix it.

---

## 4. O-02: cross-system dependency map

### 4.1 Shape of the code

- 40 game scripts share one global space. There are no modules and no name collisions.
- Load order is safe: **no file needs a later file while it is loading** [code].
- While running, the files are heavily circular. `game.js` uses 37 other files, and 34 files use `game.js`. Porting file by file will not work; port by layer.

| Layer | Files | Unreal direction |
|---|---|---|
| 1. Data | `data`, `peekdata`, plus data added by about 15 others | Data Tables / Data Assets |
| 2. Device | `set`, `audio`, `music`, `pad` | GameInstance subsystems, MetaSounds, Enhanced Input |
| 3. Building blocks | `models`, `human`, `world`, `alien` | Meshes, materials, human and alien actors |
| 4. Simulation | `game`, `needs`, `bonds`, `rooms`, `wall`, `duet`, `beds`, `pets`, `life`, `weather` | World subsystems and AI |
| 5. Activities | `fun`, `vet`, `out`, `park`, `trip`, `stage`, `photo`, `theme`, `trophy`, `jar`, `turn` | Self-contained activity classes |
| 6. Presentation | `ui`, `guide`, `shop`, `tips`, `title`, `intro`, `ending`, `moments`, `peek` | UMG, Level Sequences |

**Most depended on:** `game` (34 files), `world` (33), `data` (32), `audio` (31), `human` (29), `models` (28), `fun` (21), `bonds` (19), `wall` (17), `life` (15).

### 4.2 Who owns shared runtime state

| State | Declared in | Changed by |
|---|---|---|
| `S` (save) | `game` | Nearly every file. Swapped temporarily by `title` and replaced by a copy in `peek` |
| `agents` | `game` | `game` |
| `guests` | `game` | `game`, `wall`, `fun`, `rooms` |
| `BO` (breakout) | `game` | `game`, `duet` |
| `VIS` (visitor) | `fun` | `fun` |
| `G0.mode` | `game` | 9 files: `game`, `set`, `life`, `fun`, `vet`, `out`, `intro`, `stage`, `peek` |
| `G0.view` (`''`, `wall`, `in`, `table`) | `game` | `wall` only |
| `G0.focus` (camera target) | `game` | 7 files |
| `G0.mini` | `game` | `game`, `duet`, `jar` |

`G0.mode` having nine writers is the biggest structural risk. In Unreal it should become one game-state machine that activities *ask* for a change.

### 4.3 Frame order (must be preserved)

`loop()` in `game.js`, with frame time capped at 0.05 seconds:

1. Turn, Crowd, Pets
2. `funTick`: Diary, Bonds, Winter, then Visitors and Vet
3. Clock, delayed actions (`after`), per-frame actions (`ticks`)
4. **On the Wall:** Wall tick, Wall input, autosave
5. **In play:** breakouts, then (if no window is open) life and day, Needs, Rooms, mysteries, events, ending, watching, input, missions, hints, autosave
6. Every human updates
7. Alien, hands, furniture motion
8. Title, lighting, Weather, Theme, trophy shelf, last page, shopkeeper, dark menus, voice, party, effects, camera
9. Screen labels, draw, music (every 0.1 seconds)

An open window (`G0.modal`) stops the simulation in step 5, but breakouts and humans continue unless `G0.modal` is 2.

### 4.4 Code that rewrites other systems

These are easy to miss in a port because the original function does not show them:

- **`Human.prototype.garb`, `.hats`:** built up in layers by `life`, `fun`, `vet` and `out`.
- **`peek.js`** wraps 9 systems and replaces `tickCam`, `overlay`, `think`, `card`, `newDay` and `Agent.say`. It turns **saving off** while active and runs on a throwaway copy of the home, then reloads the page.
- **Data added at load:** dishes, clothes, illnesses, tricks, places, themes, trophies, trips, rides, room types, weather and more. Full list in Appendix B.

---

## 5. Verified content counts [run]

| Content | Count | Content | Count |
|---|---|---|---|
| Humans | 14 | Dishes | 23 |
| Needs | 15 (6 with meters) | Tricks | 10 |
| Items | 96 | Walk places / treasures | 4 / 24 |
| Normal rooms / tiers | 9 / 4 | Trips | 3 |
| Quirks | 17 | Park rides | 5 |
| Pair activities | 6 | Pets | 12 |
| Missions | 194 | Illnesses / cures | 7 / 7 |
| Favor types | 4 | Photo challenges / filters | 17 / 5 |
| Breakouts / security | 6 / 5 | Trophies | 28 |
| Neighbors | 4 | Themes | 4 |
| Room types | 12 | Weather types / jars | 7 / 5 |
| Clothes: top, legs, shoes, hat, face | 26, 6, 5, 22, 7 | Songs | 16 |
| Poses / faces | 124 / 24 | Model builders (`G`) | 196 |
| Paint: walls, floors, patterns, lights | 16, 14, 10, 5 | Hints | 9 |

**Songs:** day, summer, rain, snow, night, escape, visit, park, walk, show, beach, camp, end, wall, intro, peek.

---

## 6. O-05: images

- **`cover.jpg`** (1200 x 675): in-game scene. The alien, lilac with three eyes, freckles, pink cheeks, floppy ears, a green knitted sweater and cream cuffs, leans over a six-area dollhouse on a wooden table. A window with hills is behind. The logo is cream block capitals with a brown outline, and the "I" is a yellow human figure.
- **`icon.png`** (512 x 512): Juniper, with red pigtails and green overalls, waving in the open cardboard box, framed by the alien's hands. The box has a barcode, "this way up" arrows and a paper label.
- **Style to match in Unreal:** flat, matte, rounded shapes, warm muted colors, soft single-direction shadows, no visible texture detail.

---

## 7. O-06 additions: browser behavior to replace

| Browser behavior | Why it matters | Unreal direction |
|---|---|---|
| Switching slot, erasing, leaving and Tri-Scope all **reload the page** | The game relies on this to clear leftovers | Reload the level, or a tested full reset |
| `sessionStorage` notes across reloads | Return from the Tri-Scope to the same time and day | GameInstance variables |
| Save on hide or close | Prevents loss | Save on focus loss and on exit |
| Photos stored as text images | Size limits, 24 maximum | PNG files beside the save |
| Holiday uses the PC calendar | Changes what players see | System date, same rule |
| Automatic quality reduction | Drops resolution and shadows when slow | Scalability settings |
| Outlined icons in `index.html` and `style.css` | All UI art is code | Export as SVG or textures |

---

## 8. Constraints for the Unreal architecture (O-07, O-13)

1. Save plain data and stable ids only. Rebuild actors from it.
2. Store each Wall room once. Do not copy the double storage.
3. Use a real version number with migrations. The original never reads its own.
4. Keep separate files for saves, backup, photos and device settings.
5. Tri-Scope must run on a copy and only write its discoveries.
6. Export all data from the running game.
7. Use one owner for game mode.

## 9. Open decisions

| # | Question | Recommendation |
|---|---|---|
| D-1 | Copy the Wall repair bug, or fix it? | **DECIDED by the owner, Dec 28, 2026:** fix |
| D-2 | First ending lost if the player quits midway: copy or fix? | **DECIDED by the owner, Dec 28, 2026:** fix, save when it finishes. Everything else must match the original exactly |
| D-5 | Test after each part, or port everything first? | **DECIDED by the owner, Dec 28, 2026:** port everything, then one full test |
| D-4 | Wait for the whole audit, or build in audited parts? | **DECIDED by the owner, Dec 27, 2026:** build in audited parts (section 12). O-15 must still be complete before any release |
| D-3 | Release route | **DECIDED by the owner, Dec 27, 2026:** Unreal and Blender, released on Steam, Google Play and Xbox |

## 10. Asset pipeline test: models do not need rebuilding by hand

Tested Dec 27, 2026 with throwaway exports. No assets were added to the project.

| Test | Result |
|---|---|
| Item models (`G`) exported from the running game to GLB | 196 of 196 |
| Humans exported | 14 of 14 |
| glTF validator | 0 errors, 0 warnings across 210 files |
| Opened in Blender 5.3.1 | 210 of 210. Colors arrive; 81 files also carry baked shading as vertex color |
| Poses run for 2 seconds each and sampled | 124 of 124 without errors |
| Poses baked to keyframes and opened in Blender | 3 tried (walk, wave, dance), 3 worked |

**Sizes:** items have a median of about 1,100 triangles (largest 9,028). Humans have 15,000 to 20,600 triangles in 41 to 53 separate parts with 17 joints.

**Work still needed on each kind of asset**
- **Humans:** join the separate parts into one skinned mesh with a 17-bone skeleton, and make lighter versions for Android. Up to 14 can share a Wall room.
- **Toon look:** the original uses a stepped light ramp that does not export. It must be recreated once as an Unreal master material.
- **Poses that react to the world** (walking speed, holding, looking, sitting) need Unreal animation logic as well as baked clips.
- **Not tested yet:** particles and glow sprites (they do not export as models and need Niagara), pictures drawn in code, and trip minigame pieces that appear during play.

### Second test: everything else

| Group | Exported | Triangles |
|---|---|---|
| Alien | yes | 30,024 in 26 parts |
| Habitat, tiers 0 to 3 at full size | 4 of 4 | 7,580 / 12,039 / 19,059 / 23,966 |
| Living room around the habitat (`deskG`) | yes | 57,120 (includes weather effects) |
| View outside the window | yes | 30,092 |
| Wall, bedroom, one Wall room | yes | 37,180 / 28,414 / 6,864 |
| Security at top level | yes | 11,500 |
| Breakout damage | 4 of 4 | up to 2,084. `boost` and `bounce` have no damage art in the original |
| Clothes, each worn by Juniper | 66 of 66 | up to 22,712 for the whole human |
| Pets | 12 of 12 | up to 3,588 |
| Food dishes | 23 of 23 | up to 312 |
| Neighbor visit, park | 2 of 2 | 17,674 / 50,130 |
| Walks: kitchen, garden, couch, attic | 4 of 4 | 20,420 / 27,136 / 13,760 / 11,522 |
| Trips: beach, picnic, camp | 3 of 3 | 37,596 / 19,312 / 10,398 |

All 138 files opened in Blender. The validator reported only an instancing extension that it does not check (Blender reads it).

**Android budget:** a busy Wall room with 14 humans is roughly 240,000 triangles of humans alone, in over 600 separate parts. Joining parts and making lighter humans matters more than anything else for phones.

**Pipeline:** running game -> GLB -> Blender (join, rig, light versions) -> Unreal 5.8.

### Third test: import into Unreal 5.8.4

Done Dec 28, 2026 in the throwaway project `HumanariumTest`.

| Juniper check | Result |
|---|---|
| Skeletal mesh, 18 bones, 18,344 triangles, 6 materials, 179.2 units tall | Pass |
| Walk, wave, dance, 2 seconds each | Pass, all play |
| Colors | White at first. The owner confirmed she shows color after a new material was applied |

**Rules learned for every import**
1. Unreal's automatic glTF material did not show vertex colors. Use our own material: vertex color x base color, metallic 0, fully matte.
2. The exporter writes metallic 0.5. The original is matte, so always set 0.
3. Turn Nanite off on imported props. It was on by default and its fallback meshes lose detail.
4. The sofa and three box pieces give "degenerate tangent" warnings. Check their shading.

**Tools on the PC:** Visual Studio 2026 with C++ game tools and the Windows SDK are installed; the compiler version still needs a test build. Android Studio, SDK, NDK, Unreal's Android support and command-line Git were not found. None of these stop the Windows version from starting.

### Asset packs made (Dec 28, 2026)

Two packs, checked with the glTF validator (0 errors) and by eye in Blender. Not yet imported into Unreal.

- **Humanarium_Characters:** 14 humans on one shared 32-bone skeleton, each matching the original's body to within rounding in three test poses. 21 facial expressions plus blink, talk and dirt as morph targets. 124 looping animations (92 repeat exactly, 32 blended at the end). 19 hand props. `animations.json` holds lengths, face timing, props and walking speeds.
- **Humanarium_World:** items, treasures, dishes, pets, every home size, Wall, living room, outside view, walks, trips, visits and the alien.

**Correction:** the first test Juniper lacked the original's `body` joint, which drives lying down, jumping, spinning and squash. The new pack has it and replaces that test file.

- **Humanarium_Extras:** 16 looping songs, effects, ambience, 22 voice clips for each of 14 humans, 38 icons, 210 menu pictures, every data table from the running game, and every line of text with its source line.

**In Unreal:** on Dec 28, 2026 the owner confirmed Juniper walking in the box in the real project. Next: the rest of 12.2.

- **Humanarium_Outfits:** every clothing item as mix-and-match pieces with the original's recoloring, 14 bodies, and the alien with named parts, 12 expressions and hands. 560 random outfits rebuilt from the pieces all matched the original.

**Port status, Dec 28, 2026 (reported by the PC session, not checked here):** all systems ported and self-played to the first ending. Missing: dress-up menu, alien movement, Android and Xbox builds, vibration, Big Bed for Two, visible security upgrades. Sound, touch and gamepad untested by a person.

**Written before the outfit pack, now exported:** the 66 clothing items as separate pieces, food held while eating, moving parts of rides and toys, the alien's animation. Still to make in Unreal: weather, particles, glow, hair sway, looking at things, lighter phone versions.

## 11. Target platforms

| | Steam (Windows) | Google Play (Android) | Xbox |
|---|---|---|---|
| Account | Steamworks | Play Console | Xbox developer program (ID@Xbox), needs approval |
| Fee | $100 per game, recoupable after $1,000 revenue | $25 once | None |
| Waiting | Public "coming soon" page for at least 2 weeks | Personal accounts made after Nov 13, 2023: 12 testers for 14 days in a row | Concept approval, then certification |
| Unreal 5.8 | Standard | Android 8 or newer, 64-bit Arm; SDK target 35, NDK r27c | Microsoft GDK plug-ins ship with 5.8. Console packaging requirements still to be confirmed |
| Input | Mouse, keyboard, gamepad | Touch | Gamepad |

Unreal royalty: 5%, only on lifetime revenue above $1 million per product.

**What this means for the design**
1. **Android sets the performance budget.** Build with the mobile renderer in mind from day one, without relying on Lumen or Nanite.
2. **Three input methods from the start.** The original already supports mouse, touch and gamepad, so O-11 must cover all three.
3. **Two screen shapes.** The original has separate portrait and landscape cameras and layouts. Both must be kept for phones.
4. **Saves need a platform layer:** Steam Cloud, Android storage and Xbox accounts. Backup files and photo sharing differ on each.
5. **Release order:** Windows first, then Android, then Xbox. Recommended because Windows is the quickest to test.

**Still to confirm:** Google Play's current target API rule, Xbox certification requirements, and age ratings.

Sources: [Steam Direct](https://partner.steamgames.com/steamdirect), [Steam app fee](https://partner.steamgames.com/doc/gettingstarted/appfee), [Google Play testing rule](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en), [Unreal Android requirements](https://dev.epicgames.com/documentation/en-us/unreal-engine/android-development-requirements-for-unreal-engine), [Xbox GDK plug-ins for Unreal](https://developer.microsoft.com/en-us/games/articles/2026/06/building-xbox-games-with-unreal-engines-new-gdk-plug-ins/), [Unreal license](https://www.unrealengine.com/license).

## 12. Build order and first playable piece

### 12.1 Build order

| # | Part | Audit needed first |
|---|---|---|
| 1 | Real Unreal project for Windows, Android and Xbox | Import test |
| 2 | Toon material, 14 rigged humans, furniture import | Import test |
| 3 | Game data tables and save system | Done (section 3) |
| 4 | **First playable piece** (12.2) | Done, below |
| 5 | Everything else, one system at a time | Each system's event chain (O-03) |

### 12.2 First playable piece: one human in The Box

Scope: Juniper, one room, day and night, walking, Watch, petting, and the first three mysteries (food, water, warm) with refilling and saving. Left out on purpose until later: shop, second room, sleep, friends, escapes, events, visitors, weather, signature habits.

**Room:** 1 cell. Navigation grid is 70 x 30 cells of 0.5 units (the original's units; 1 unit = 100 Unreal units, which makes Juniper 179 tall). Path search is breadth-first, 8 directions, no corner cutting.

**Clock:** a day is 300 seconds. `t` starts at 0.06. Night fades in from 0.66 to 0.76, is full until 0.94, and fades out by 1.0.

**Movement:** top speed 1.55, sneaking 1.15. Wanted speed = min(top, 0.45 + distance left x 1.7), quartered when turned more than 1.1 radians away. Speed eases by dt x 7, turning by 1 - e^(-9 dt).

**What the human does next** (after resting 0.5 to 1.6 seconds), first match wins:

1. **Night** (above 0.6): 80% lie down on the floor and sleep until morning.
2. **Need below 45** for something it owns, 90% chance: use it. If it is empty, beg for 7 seconds.
3. **Mystery active**, 68% chance (always the first time): act it out for 11 seconds.
4. Roll: under 0.42, use owned furniture, unseen uses first (if there is none, continue). Under 0.8, do a quirk for 9 seconds; 70% chance to prefer an unseen one.
5. Otherwise stand for 2 to 4 seconds.

(The full game also checks friends, pair activities, and signature habits between 3 and 4.)

**Needs in this piece**

| Need | Loss per second | Item | Holds | Use time | Pose | Effect |
|---|---|---|---|---|---|---|
| Food | 0.4 | Bottle Cap of Cubes | 3 | 6 s | `eat` | +65, uses 1 |
| Water | 0.333 | Thimble of Wet | 3 | 4 s | `drink` | +65, uses 1 |
| Warm | no meter | One Sock | n/a | 9 s | `sockSit` | none |

Loss is multiplied by the human's own rate (Juniper: fun x 1.35 only) and by 0.3 while asleep. At 1 or below, trust drops 0.02 per second.

**Mystery chain**

1. A 5 second delay (`wait`), counted only by day, picks the next unsolved need: food, then water, then warm.
2. Each Watch of the act gives the next clue, up to 3. At least 1 clue is needed before giving.
3. Give shows 4 choices: the right one and 3 wrong ones. Food: battery, button, comb. Water: sponge, pepper, button. Warm: ice cube, comb, magnet.
4. **Wrong:** trust -0.5, that item is crossed out, the mystery continues.
5. **Right:** zibs = max(10, 24 + (3 - clues) x 8 - wrong tries x 5), trust +5, next delay 14 seconds, the new meter starts at 38, the item appears, the human uses it at once, and the guide page card opens.

**Watch:** takes 3 seconds and stops if the human changes activity. Each activity can be watched once.

| Watched | Zibs |
|---|---|
| Mystery clue | 10 (8 once all 3 are found) |
| New quirk / seen quirk | 20 / 8 |
| New furniture use / seen use | 18 / 8 |
| Begging, standing | 2 |

Zibs are multiplied by a home bonus: 1 + 0.07 per item up to 16, + 0.012 per item after. Trust +0.25, except for clues.

**Petting:** 9 second cooldown. Below trust 18 there is a 55% chance it flinches (trust +0.5), otherwise trust +1.2. All trust gains are multiplied by the human's own trust rate.

**Trust levels:** one every 12.01 points: Terrified, Suspicious, Wary, Curious, Tolerates you, Likes you, Fond of you, Adores you, Best friends.

**Quirks available:** wave, wallstare, pushup, yoga, dance, sneeze, handstand, argue, flex, and heart (needs trust 60).

**Tests before moving on**
- [ ] Clue, give and refill work with mouse, touch and gamepad
- [ ] First food solve with 1 clue and no mistakes pays 40 zibs; with 3 clues and 1 mistake, 19
- [ ] Meters fall at the rates above over a timed minute
- [ ] Quit and reopen: same zibs, trust, items, supply, clues and time of day; needs follow the offline rule
- [ ] A side-by-side screenshot with the browser game looks right
- [ ] Runs on Windows and on one Android phone

## 13. Change log

- **1.8, Dec 28, 2026:** Outfits and alien parts packed. Port status recorded.
- **1.7, Dec 28, 2026:** Owner approved both bug fixes and chose to port everything before the full test.
- **1.6, Dec 28, 2026:** Audio, UI art, data and text packed. Juniper walks in the real project.
- **1.5, Dec 28, 2026:** All humans, expressions, animations and world models packed for Unreal.
- **1.4, Dec 28, 2026:** Unreal import test passed. Import rules and PC tool check added.
- **1.3, Dec 27, 2026:** Owner approved building in audited parts (D-4). Build order and first playable piece added (section 12).
- **1.2, Dec 27, 2026:** PC copy confirmed to match. Export test extended to all remaining model groups.
- **1.1, Dec 27, 2026:** Platforms decided (D-3). Asset export tested through Blender. Sections 10 and 11 added.
- **1.0, Dec 27, 2026:** Document created from the ChatGPT handoff and a new check of the source. O-01, O-02 (static map) and O-05 completed. Handoff corrected (section 2). Wall repair bug found and confirmed.

---

## Appendix A: every direct save-field write

Generated from the parsed source. "Readers" lists files that read the field. Writes made through another variable (nested data, imports, `peek`) are described in section 3.

| Field | Written at | Readers |
|---|---|---|
| `bo` | fun:103, duet:68, game:430, game:500 | fun, game |
| `bond` | bonds:26 | bonds, trophy |
| `closet` | life:199, fun:47, fun:96, out:136 | life, fun, out |
| `cnt` | trophy:3, trophy:37, game:421 | trophy |
| `coins` | wall:143, wall:176, life:115, life:123, life:210, fun:146, vet:55, out:51, out:136, beds:24, bonds:26, photo:29, pets:57, pets:90, trip:27, trip:51, theme:75, trophy:38, ending:40, game:257, game:300, game:442, game:476 | wall, life, vet, beds, pets, rooms, intro, trophy, shop, guide, game |
| `cone` | vet:26, vet:55 | vet |
| `cured` | vet:55 | vet, trophy |
| `day` | game:608, game:612, peek:209 | world, fun, vet, out, bonds, photo, turn, weather, intro, stage, trip, theme, trophy, ending, shop, guide, game, peek |
| `deal` | shop:26, shop:27 | shop |
| `decor` | wall:111, wall:114, wall:161, beds:24, beds:27, game:87, game:109, game:500 | wall, fun, beds, pets, theme, shop, guide, game |
| `def` | game:607 | wall, bonds, needs, guide, game, peek |
| `dfound` | bonds:80 | bonds |
| `diary` | bonds:71 | bonds |
| `dmg` | wall:114, wall:161, game:378, game:470, game:474 | wall, guide, game |
| `dread` | bonds:82 | bonds |
| `duos` | game:320 | guide, game |
| `endT` | game:500, game:502 | game |
| `ended` | game:502 | game |
| `escN` | duet:61, duet:68 | duet |
| `ev` | game:388, game:395 | game |
| `fin` | ending:40 | trophy, ending, guide |
| `finds` | out:75, out:110 | fun, out, trophy, guide |
| `foiled` | game:421 | trophy, game |
| `friend` | stage:61, game:254, game:500, game:608 | wall, fun, vet, beds, bonds, stage, shop, guide, game, peek |
| `gd` | fun:43 | fun |
| `gl` | fun:43, fun:47 | fun |
| `hints` | set:24, intro:46, intro:47, intro:50 | intro |
| `illT` | vet:27, vet:28, vet:55 | vet |
| `items` | wall:111, wall:114, wall:161, life:123, beds:27, game:85, game:109, game:560 | wall, life, needs, intro, shop, game, peek |
| `jar` | weather:56, jar:38, jar:44, jar:82 | weather, jar |
| `jarK` | jar:55 | jar |
| `know` | life:50 | life |
| `last` | game:10 | game |
| `lastEv` | game:389 | game |
| `lastIll` | vet:28 | vet |
| `lastPlot` | duet:67 | duet |
| `lastWay` | game:415 | game |
| `lonely` | game:373, game:500 | game |
| `mates` | wall:161, bonds:4 | wall, bonds |
| `meters` | game:368 | wall, needs, game |
| `ms` | game:481, game:500 | game |
| `mystery` | game:368, game:373, game:374, game:500 | fun, vet, intro, guide, game |
| `name` | game:607 | set, wall, fun, beds, bonds, needs, trip, guide, game, peek |
| `need` | needs:5 | wall, needs, game |
| `pals` | fun:96 | fun |
| `peek` | (indirect) | peek |
| `pets` | pets:56, pets:57, pets:88, pets:90 | pets, trophy, ending |
| `pk` | fun:75 | fun |
| `quirks` | game:319 | trophy, ending, guide, game |
| `rel` | bonds:21, bonds:26 | bonds |
| `ribbons` | fun:146 | life, fun, game |
| `rides` | game:321 | game |
| `rooms` | game:379 | wall, bonds, intro, trophy, guide, ui, game, peek |
| `sea` | set:24 | set, weather |
| `sea0` | weather:45 | weather |
| `sec` | guide:60 | wall, theme, guide, game |
| `shots` | photo:29 | photo, trophy |
| `show` | fun:121 | fun |
| `showLv` | fun:146 | fun, trophy |
| `sick` | vet:27, vet:28, vet:55, game:325 | life, fun, vet, turn, trip, game |
| `skill` | game:421 | trophy, game |
| `solved` | game:368 | world, fun, vet, weather, intro, trip, shop, guide, game |
| `stash` | wall:111, wall:114, wall:160, beds:27, game:109, game:393, game:400, game:401 | game |
| `t` | game:608, game:611, game:612, peek:105, peek:209 | music, fun, ui, game, peek |
| `tday` | out:28, out:36 | out |
| `themeS` | theme:90 | theme |
| `themes` | theme:75 | theme, trophy |
| `tier` | game:382 | wall, intro, guide, game |
| `tips` | wall:124, wall:125, wall:128, wall:154, fun:44, beds:22, bonds:78, photo:9, turn:18, needs:19, rooms:49, game:246, game:318, game:393, game:443, game:541, game:558, game:560, game:561, pad:13, peek:199 | wall, fun, beds, bonds, photo, turn, needs, rooms, game, pad, peek |
| `today` | bonds:68, bonds:73 | bonds |
| `tricks` | out:26 | out, trophy |
| `tripBest` | trip:27 | trip, trophy |
| `tripDay` | trip:18 | trip |
| `trips` | trip:27 | trip |
| `tro` | trophy:37, trophy:38 | trophy |
| `trust` | needs:18, stage:61, game:254 | bonds, duet, needs, stage, game |
| `uses` | game:332, game:333 | game |
| `vis` | fun:96 | fun |
| `visDay` | fun:75 | fun |
| `visT` | fun:73, fun:109 | fun |
| `wait` | game:368, game:373, game:379, game:382, game:500 | game |
| `walks` | out:136 | out |
| `wall` | wall:112, wall:125, wall:148, wall:150, wall:161, wall:176, beds:24, bonds:4, bonds:16, rooms:37, rooms:44, rooms:47, rooms:52, rooms:57, rooms:69, shop:37 | wall, life, fun, vet, beds, bonds, pets, needs, rooms, weather, theme, trophy, ending, shop, guide, ui, jar, game, peek |
| `wday` | out:73 | out |
| `wear` | life:199 | world, life, fun, photo, game |
| `wx` | set:24, weather:48, weather:52, weather:56, jar:39, jar:40, jar:80, jar:81 | weather, jar |
| `wxm` | weather:52 | weather |
| `wxs` | weather:91, weather:94 | weather, trophy, guide |
| `xmas` | set:24 | fun |

## Appendix B: file dependencies

Number = references. `*` = needed while loading.

| File | Uses |
|---|---|
| `data` | (nothing) |
| `set` | game 71, audio 14, weather 7, world 4, data 4, fun 2, ui 1, intro 1 |
| `audio` | set 3, music 1 |
| `music` | audio 33, game 24, fun 6, world 5, stage 4, weather 4, intro 1, set 1 |
| `models` | (nothing) |
| `human` | models 425, life 3 |
| `world` | models* 749, human 130, game 8, park 3, data 3, wall 1, life 1 |
| `wall` | models 355, game 285, world* 137, human 32, rooms 17, audio 11, fun 4, moments 3, data 2, weather 1, turn 1, bonds 1, needs 1 |
| `life` | models* 763, human* 316, game 179, data* 65, world 55, audio 12, bonds 4, out 4, vet 3, wall 3, turn 2, fun 2, needs 1, pets 1 |
| `fun` | models* 365, game 295, human* 111, world 65, data* 34, park 34, audio 18, duet 14, life* 11, out 7, bonds 6, vet 4, wall 3, trip 3, turn 2, moments 2, weather 1 |
| `vet` | game 131, models 93, human* 36, world 27, data* 11, audio 7, life 5, bonds 5, fun 3, wall 3, rooms 2, moments 2, duet 1 |
| `out` | models* 598, game 160, human* 150, world 90, data* 49, audio 18, life* 16, fun* 8, vet 6, wall 4, moments 4, bonds 3, needs 1 |
| `beds` | game 94, models* 78, turn 6, data* 5, human 5, world 2, shop 2, audio 1, bonds 1 |
| `bonds` | game 169, models 31, world 23, data* 15, duet 12, audio 5, human 5, fun 3, moments 2, wall 1, vet 1, out 1, turn 1 |
| `photo` | game 96, world 28, human 13, data* 6, audio 5, set 2, models 1 |
| `turn` | game 70, world 18, human* 15, data* 5, audio 1, pets 1 |
| `alien` | human 33, game 31, world* 27, fun 14, title 2, audio 1 |
| `pets` | models 203, game 120, human 37, world 32, data* 25, bonds* 10, turn 6, audio 5, life 2, needs 1, shop 1 |
| `tips` | game 9, world 3, needs 2, ui 2, data* 1, intro 1, pad 1, set 1 |
| `park` | models 278, world 107, human* 90, game 70, fun 11, data* 9, audio 7, wall 6, bonds* 4, pets 2, needs 2, turn 1 |
| `duet` | game 175, human* 49, models* 42, world 37, audio 8, data* 3, fun 3, vet 1, park 1, bonds 1, wall 1 |
| `needs` | game 55, data 5, bonds 4, wall 3, beds 3, rooms 2, duet 2, turn 1, world 1 |
| `rooms` | game 118, wall 34, world 27, bonds 14, data* 11, audio 9, models 5, fun 4, human 3, needs 2, vet 1, life 1 |
| `weather` | game 134, world 51, models 42, human 8, jar 7, data* 4, out 4, moments 2, audio 2, music 2, turn 2, duet 2, title 1, fun 1, bonds 1 |
| `moments` | game 41, world 17, turn 2, models 2, weather 1, music 1, human 1, data 1 |
| `intro` | game 70, world 30, models 15, audio 12, pad 9, data 2, needs 2, human 1, fun 1, set 1 |
| `stage` | world 60, game 53, human 9, models 4, moments 4, audio 4, wall 3, photo 3, music 2, vet 2, fun 1, weather 1, data 1, life 1, ui 1, bonds 1 |
| `trip` | models 275, game 116, human 69, world 66, stage 22, audio 18, life 13, data* 7, bonds 6, weather 5, needs 1, fun 1 |
| `theme` | models* 433, human* 114, game 85, world* 27, life 24, wall* 17, data* 16, audio 7, weather 5, shop 2, moments 1, turn 1, fun 1 |
| `trophy` | models 242, game 76, human 19, world 9, life 8, stage 6, data* 5, bonds 4, wall 3, moments 3, fun 2, weather 1, ending 1, audio 1 |
| `ending` | game 58, models 26, world 22, human 9, stage 8, wall 5, audio 5, trophy 5, data 4, moments 3, bonds 2, music 1, set 1, photo 1 |
| `shop` | game 114, models 42, data 20, human 16, world 6, audio 5, music 2, fun 1, beds 1, pets 1, theme 1 |
| `guide` | game 178, models* 75, world 25, data 25, trophy* 19, wall 13, bonds 10, audio 8, human 5, rooms 5, trip 4, jar 4, ending 3, life 3, weather 3, fun 3, photo 2, stage 1, theme 1, shop 1 |
| `ui` | game 28, set 4, tips 2, stage 2, audio 1, title 1 |
| `jar` | game 115, world 88, models* 74, human* 58, audio 10, weather 5, life* 4, stage 4, moments 3, fun 2, tips 2, turn 1, data* 1 |
| `title` | game 38, world 30, models 19, human 17, audio 5, moments 4, stage 3, data 1, life 1, alien 1 |
| `game` | world 453, human 121, audio 78, data 71, models* 50, park 36, turn 30, wall 29, life 25, fun 22, bonds 16, duet 15, set 14, title 14, beds 13, intro 13, photo 13, needs 12, moments 9, weather 8, pets 8, out 8, stage 6, music 5, jar 5, rooms 4, theme 4, ui 4, vet 4, trophy 4, pad 3, tips 3, guide 2, shop 2, alien 2, peek 1, ending 1 |
| `pad` | game 153, world 22, audio 5, intro 4, weather 4, photo 3, turn 2, stage 2, out 2, park 2, set 1 |
| `peekdata` | data* 3 |
| `peek` | game* 243, world* 159, models 122, human 44, set* 27, audio 26, data 26, needs 8, guide* 7, music* 6, moments 3, peekdata 2, bonds* 2, pad* 2, wall 1, ui 1 |

### Content and functions changed from another file at load time

Missions are also added by `life.js:47`, `fun.js:151` and `out.js:143` and by other `push` calls, which this list does not include.

- **wall:** `W.buildBig` (37), `W.bedroom` (61), `W.wallSet` (81)
- **life:** `D.dishes` (5), `D.about` (30), `D.items.paint.wall` (46), `D.items.tv.wall` (46), `D.habitUse` (48), `faces.yuck` (87), `faces.innocent` (87), `Human.prototype.live` (89), `Human.prototype.menu` (102), `D.wear` (127), `Human.prototype.tuck` (146), `Human.prototype.garb` (150), `Human.prototype.lower` (168), `Human.prototype.hats` (178), `D.items.closet` (230), `G.closet` (231)
- **fun:** `D.useNotes.xtree` (11), `D.useNotes.sled` (11), `G.xtree` (12), `G.snowman` (13), `G.sled` (14), `G.canes` (15), `Human.prototype.garb` (26), `Human.prototype.hats` (32)
- **vet:** `D.ills` (3), `D.cures` (12), `Human.prototype.hats` (21)
- **out:** `D.tricks` (4), `D.talent` (10), `D.mixups` (11), `faces.dead` (24), `faces.cross` (24), `PROPS.tNose` (25), `D.finds` (56), `G['find:' + k]` (62), `D.places` (63), `Human.prototype.hats` (65)
- **beds:** `D.items.matchbox.bed` (4), `G.fbed` (12), `G.fbed2` (13), `G.dbl` (14)
- **bonds:** `D.fix` (20), `D.voice` (62)
- **photo:** `D.shots` (4)
- **pets:** `D.pets` (6), `D.petLike` (20), `EVT.newpet` (24), `EVT.petplay` (25)
- **tips:** `D.needTip` (3)
- **park:** `poses.ride` (3), `poses.rideHold` (4), `poses.rideEek` (5), `D.rides` (71), `EVT.ridden` (160)
- **duet:** `D.fights` (18), `D.acts` (58)
- **rooms:** `D.rtypes` (3)
- **weather:** `D.wx` (11)
- **trip:** `D.trips` (3)
- **theme:** `D.themes` (3), `pattern` (43), `floorInto` (48)
- **trophy:** `D.trophies` (5)
- **jar:** `G['ui:jar']` (12), `PROPS.brolly` (112), `poses.brolly` (113)
- **peekdata:** `D.peek` (4), `D.peekM` (105), `D.peekPal` (116)
- **peek:** `WRAP store, 'set'` (194), `WRAP Slots, 'keep'` (194), `WRAP AL, 'update'` (195), `WRAP W, 'light'` (195), `WRAP W, 'resize'` (195), `WRAP Music, 'want'` (196), `SONGS.peek` (196), `Agent.prototype.say` (197), `tickCam` (198), `overlay` (198), `think` (198), `card` (198), `newDay` (199), `WRAP Pad, 'top'` (200), `WRAP Pad, 'back'` (200), `WRAP Book, 'pages'` (203), `S.t` (209), `S.day` (209)
