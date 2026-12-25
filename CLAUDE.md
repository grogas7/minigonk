# Megabonk Clone

A browser-based 3D survivors-like (auto-attacking, wave-based) inspired by Megabonk.
Stack: Vite, TypeScript (strict), Three.js. No game engine or UI framework.

## Commands

- `npm run dev`: dev server at http://localhost:5173
- `npm run typecheck`: type check only
- `npm run build`: type check and production build into `dist/`
- `npm run preview`: serve the production build
- `npm run font`: build the pixel font in `public/fonts/` from `tools/glyphs.txt`

## Project rules

- All code, identifiers and comments are in English.
- `npm run build` must pass before work is considered done.
- Ask before adding a runtime dependency.
- Use original or properly licensed assets only; never copy assets from Megabonk.

## Folder structure

`src/main.ts` is the entry point and the only wiring point: it creates the objects and
registers them with `Game` through `addUpdater()`. Updaters run in registration order.
The flow is `ui/LoadingScreen` (while `AudioManager.preload()` and `AssetLoader.preload()` run), `ui/MetaShopScreen`,
`ui/CharacterSelect`, the run, then the shop again, without reloading the page. `Game`,
`MetaProgress`, `AudioManager`, `CameraSettings`, `AssetLoader` and the `UiEvents` bus are created once; everything else is
created per run in `startRun()` and must be cleaned up when the run ends: anything that adds
DOM elements, window listeners or GPU resources needs a `dispose()` called from there.
`PlayerStats` starts from the character's `baseStats` (HP and speed) and `startingWeapon` (everything
else), and the permanent upgrades from `data/metaUpgrades.ts` are applied on top.

Responsibilities of the `src/game/` folders:

| Folder | Responsibility | Must not |
| --- | --- | --- |
| `core/` | Game loop, slow motion, renderer, post-processing, camera, input, pointer lock, asset loading, audio, the shape of the terrain, game state, player stats, saved meta progress and camera settings | Contain gameplay rules |
| `entities/` | State and meshes of game objects: arena, player, enemies, projectiles, pickups, chests | Contain logic spanning several entities |
| `systems/` | Per-frame gameplay logic operating on entities | Touch the DOM |
| `ui/` | DOM overlay: HUD, menus, meta shop, settings panel, pause screen, character select, level-up screen | Change gameplay state directly |
| `data/` | Typed static config: characters, weapons, enemies, waves, tomes, upgrades, items, skills, arena, graphics, audio and camera settings | Contain logic or import Three.js |

`data` imports from no other game folder. `core` must not depend on specific systems or
UI screens, nor on entities; `main.ts` wires them together.

## Systems

One file per system in `src/game/systems/`. Update the status as they land.

| System | Responsibility | Status |
| --- | --- | --- |
| `MovementSystem` | Player movement, jumping, gravity, terrain contact | Landed (relative to the camera's yaw; also dash and hover; stands on the hills, platforms and ramps of `core/Terrain`; no fall damage) |
| `EnemyAISystem` | Enemy steering toward the player and separation | Landed (separates in a second pass, once everyone has moved; ranged enemies keep their `attackRange`, back off when the player comes closer, and shoot; the others circle the platform of a player out of reach; begins the attacks of all of them `ENEMY_ATTACK_DURATION / 2` before they land) |
| `SpawnSystem` | Wave timing, spawn positions, enemy cap | Landed (endless waves, timed enemy mixes and growing bosses from `data/waves.ts`, one boss at a time; every regular spawn can be an elite, `MAX_ELITES` at a time; brings enemies left behind back to the player) |
| `EnrageSystem` | Makes a boss that lives too long faster and stronger | Landed (values in `BOSS_ENRAGE`; steps add up on the original values, without a limit) |
| `EnemyProjectileSystem` | Motion and drawing of the enemies' projectiles | Landed (one `InstancedMesh`, capped by `MAX_ENEMY_PROJECTILES`; `CollisionSystem` and `BoundarySystem` end them) |
| `EnemyRenderSystem` | Draws the enemies: the closest visible ones animated, the rest as instances; lets the animated ones fall when they die | Landed (runs after the camera; limits in `data/models.ts`) |
| `SpatialHash` | Finds enemies, props and platforms near a point | Landed (a data structure, not an updater; see Spatial hash) |
| `BoundarySystem` | Keeps the player and the enemies inside the arena and outside of props, landmarks, platforms and ramps, and the enemies on the hilly ground | Landed (runs after all movement; clamps to `ARENA_SIZE`, the cliffs are only decoration; ignores height for props and the edge, so nobody can jump over them; enemies walk around props, platforms and ramps, projectiles ignore all of them; also ends enemy projectiles at the edge and where they hit a hill) |
| `OcclusionSystem` | Fades platforms between the camera and the player, cuts tall props and landmarks open, and the cliffs while the camera is outside the arena | Landed (runs after the camera) |
| `LodSystem` | Detail of the props by their distance from the camera, and the area with shadows | Landed (runs after the camera; distances in `PROP_LOD` and `SHADOW_DISTANCE` in `data/graphics.ts`) |
| `WeaponSystem` | Cooldowns, targeting, automatic firing | Landed (one weapon at a time, `weapon` read from `PlayerStats`; pellets fan out over `spread`; makes an aura pulse instead of firing; also evolves the weapon on level-ups) |
| `AuraSystem` | Damage and visible field of an aura | Landed (`WeaponSystem` calls `pulse()`; updated after `BoundarySystem`, so that the field does not trail the player; applies damage until `CombatSystem` lands) |
| `ProjectileSystem` | Projectile motion and lifetime | Landed (shots follow the hills, because the player does not aim; also handles piercing, explosions and boomerangs, detects enemy hits and applies damage until `CombatSystem` lands) |
| `CollisionSystem` | Hit and overlap detection; reports hits, does not apply damage | Landed (enemies and their projectiles against the player; enemies also hit a jumping player, but not one on a platform; emits `enemy:contacted`, and `enemy:spent` for those used up by their hit; applies damage until `CombatSystem` lands) |
| `CombatSystem` | Damage, knockback, death | Planned |
| `ParticleSystem` | Cosmetic bursts on enemy deaths, player contact, weapon impacts, evolutions, chests and skills, and the trails of dashes and weapons | Landed (one `InstancedMesh`, capped by `MAX_PARTICLES` in `data/effects.ts`) |
| `ImpactSystem` | Flashes and shockwaves of weapon impacts | Landed (cosmetic; two `InstancedMesh`, each capped by `MAX_IMPACT_LIGHTS`; shockwaves lie on the slope of the ground) |
| `FireflySystem` | Glowing specks that drift around the player | Landed (cosmetic; one `InstancedMesh` of `FIREFLIES.count` in `data/effects.ts`; those left behind come back on the other side) |
| `LifestealSystem` | Gives the player a share of the HP that hits take from enemies | Landed (once per frame, from `hpLost` of `damage:dealt`, so overkill heals nothing; includes skills) |
| `PickupSystem` | XP and item drops, magnet, collection | Landed (XP orbs only) |
| `ItemSystem` | Opens the chests near the player and applies the item or skill inside | Landed (chests from `CHESTS`, and those that elites leave for lucky players; owns them and counts the items) |
| `SkillSystem` | The active skill: rewards, key press, cooldown, timed effects | Landed (one skill at a time; runs before `EnemyAISystem`, whose `speedMultiplier` it sets; implements the `SkillContext` of `data/skills.ts`) |
| `StatsSystem` | Run statistics: survival time, kills, kill streak, level, coins; banks the coins on every kill | Landed (values of the streak in `data/streaks.ts`; emits `streak:reached`; `spendCoins()` pays with the coins of the run) |
| `ProgressionSystem` | XP, levels, upgrade choices | Landed for the upgrade choices (see Level-up offers; not an updater); XP and levels still live in `Player.gainXp` |

## Spatial hash

- `systems/SpatialHash` sorts items into square cells of `SPATIAL_CELL_SIZE`. `query()` returns
  everything in the cells around a point, so the caller still has to check the distance.
- It is never rebuilt. Whoever moves an enemy calls `SpawnSystem.enemyHash.place()` afterwards, which
  is almost free within the same cell. `SpawnSystem` adds and removes the enemies.
- `BoundarySystem` has hashes of its own for the obstacles and the platforms, which never move, and
  `placeProps` uses one to find free spots.
- With 500 enemies, `BoundarySystem` takes 0.3 ms per frame for 1361 obstacles. Without the hash it
  was 1.5 ms for a quarter of them. `EnemyAISystem` takes 0.3 ms including the separation.

## Enemies

- While the enemy cap is reached, every due spawn moves the farthest enemy beyond
  `LEFT_BEHIND_DISTANCE` next to the player instead, with the HP it has left. Without that, a player
  who keeps running has almost nobody around. A boss comes back the same way once the next one is due.
- `ENEMY_SEPARATION` keeps enemies from standing inside each other. Keep its `speed` below 1, or a
  crowd could hold someone back for good.
- `data/enemies.ts` defines the types. `ranged` turns one into a shooter, and `eliteOf()` makes the
  elite variant of any regular type.
- To add a regular type, add it to `REGULAR_ENEMIES` and to every mix in `data/waves.ts`.
- Use `enemy.speed` and `enemy.damage`, not those of the definition: they include the enrage, and
  the speed also what slows the enemies down.
- `Enemy.glowColor` and `glowIntensity` set the emissive glow of elites and enraged bosses. All
  instances of an `EnemyBatch` share one glow, so elites have batches of their own.

## Weapons

- `data/weapons.ts` has two kinds. A `projectile` weapon fires at the nearest enemy in `range`. An
  `aura` hits everyone within `range` with every pulse, `fireRate` times per second, without aiming.
- `attack` is what the player does with the weapon: `strike`, `cast`, `throw` or `shoot`. The clips
  are in `attackClips` in `data/models.ts`, for all characters, because they can hold any weapon.
  `WeaponSystem` calls `Player.attack()` once per shot, and for an aura once per pulse that hits.
- Every character starts with a weapon of their own: Aura, Firestaff or Shuriken. No upgrade leads
  back to these. They have no evolutions yet, and neither has the Bananarang.
- A projectile with an `explosion` ends at the first enemy and deals no damage of its own: everyone
  within the radius, including that enemy, takes the weapon's damage times `damageMultiplier`.
- A projectile with a `returnFlight` is a boomerang, such as the Bananarang. It slows down until it
  stops at the end of its range, comes back to wherever the player is by then, and can hit everyone
  once on each way. It gets faster without a limit, so nobody can outrun it.
- Auras and explosions ignore the height, like the bomb skill. All of them use
  `forEachEnemyWithin()` in `systems/weaponHits.ts`.
- To add a weapon, give it a `model` to hold, an `impact` (`ImpactEffect` in `data/effects.ts`),
  an `impactSound` and, for projectiles, a `fireSound` of its own. `weapon:impact` triggers both the
  effect and the sound, once per enemy hit, but only once per explosion. The flashes of pellets that
  hit together add up.
- `PlayerStats` combines the weapon with the tomes: read `range`, `projectileCount` and `hitDamage`
  from there, not from the definition. The range of an aura includes `areaSize`.
- `Projectile.scale` is the `areaSize` at the shot. It also scales the explosion, and through
  `scale` of `weapon:impact` and `weapon:trail` what is seen of them.
- Additional projectiles keep the angle between the pellets, so the fan gets wider. Of a weapon that
  fires only one by itself, one always flies straight at the target.
- `entities/AuraField` lays the field on the ground and on the player's platform, vertex by vertex.

## Tomes

- `data/tomes.ts` has the ten tomes that level-ups offer, next to the weapons in `data/upgrades.ts`.
  `UpgradeDefinition` is a union over `kind`: `tome`, `weapon` and `bonus`.
- `PlayerStats.tomeLevel()` counts them. At `maxLevel` a tome is no longer offered.
- Set `needsProjectiles` for tomes that do nothing for an aura; they are then not offered.
- The offers compare the stats with a `PlayerStats.copy()` that has taken the upgrade, so the values
  are always the real ones. `shownStats` names them; `ui/statLines.ts` has their labels and formats.
- `armor` adds up and applies on top of the `damageTaken` of the items: use `damageReduction`.
- `luck` is the chance of an elite to leave a chest, and makes rare and epic items more likely.
- To add a tome, extend `TomeId` and `TOMES`. A new kind of effect needs a field in `UpgradableStats`
  and `PlayerStats`, the system that reads it, and a `StatId` with its line.

## Level-up offers

- `systems/ProgressionSystem` picks the offers, and `ui/UpgradeScreen` only shows its `OfferStatus`
  and calls it back. The values are in `data/upgrades.ts`.
- Every choice, skip and evolution uses up one level. With several levels at once, the next offers
  follow.
- A reroll costs coins of the current run, and more with every further one. It brings other offers
  than those on screen, as long as there are enough. `StatsSystem.spendCoins()` takes the coins back
  from the bank as well, but never what earlier runs have saved.
- After a click on "YOK ET", the next offer that is clicked is removed for the rest of the run, and
  another one takes its place. The player can do that `BANISH_COUNT` times.
- Once nothing is left, `LAST_RESORT` is offered. It can be neither removed nor rerolled.

## Weapon evolutions

- `data/weaponEvolutions.ts` lists which weapon evolves into which, and the tome and its level
  that this takes. The evolved weapons are in `data/weapons.ts`, but have no unlock upgrade.
- On `player:levelup`, `WeaponSystem` evolves the weapon if it can and `Player` emits
  `player:evolve`. `ui/UpgradeScreen` then shows the evolution instead of that level's offers.
- Upgrades carry over to the evolved weapon, as they do for every weapon change.
- Every evolution happens once per run, and its base weapon is not offered again afterwards.

## Chests, items and skills

- `CHESTS` in `data/arena.ts` places the chests, once per run. Keep them on platforms: `placeProps`
  leaves no space for them on the ground. `entities/Chest` builds them from primitive shapes.
- A chest opens within `CHEST_OPEN_DISTANCE`, measured with the height. It holds a skill with
  `CHEST_SKILL_CHANCE`, or else an item whose rarity follows the chances in `RARITIES`.
- Items last for the run, and finding one again adds its effect again. To add one, extend `ITEMS`.
  A new kind of effect needs a field in `UpgradableStats` and `PlayerStats`, and the system that
  reads it.
- Every hit by the weapon can be critical (`critChance`, `CRIT_MULTIPLIER`) and gets `fireDamage`,
  but not those by skills.
  `Player.takeDamage` applies `damageTaken` and the shield.
- The player has one skill, which a new one replaces, ready at once. Besides the chests, every level
  that is a multiple of `SKILL_LEVEL_INTERVAL` grants one at random, never the one at hand.
- To add a skill, extend `SKILLS` with an `activate` that only uses `SkillContext`; extend that and
  `SkillSystem` for a new kind of effect.
- `Hud.update()` advances the messages (`ui/Toasts`) and the cooldown (`ui/SkillIndicator`) with the
  time of the game, so that nothing runs out behind the level-up screen.

## Hit-stop and kill streaks

- `Game.slowmo(factor, duration)` slows the game down for a moment of real time. `core/TimeController`
  keeps the strongest slow motion and queues nothing. `connectHitStops()` in `main.ts` maps the events
  to the values in `data/effects.ts`.
- Hits on a boss have a `cooldown`, or fast weapons would keep the game slow: aim for an average of at
  least 85% speed with a Plasma Beam. All hit-stops with a cooldown share it; the others ignore it.
- `Game.finish()` ends a run: the game stays paused, and only the updaters in `deathScene` in
  `main.ts` go on for `PLAYER_DEATH_DURATION`, until the game over screen. Leave out whatever could
  hurt the player, pick something up or open a screen. The others check `Player.isDead`.
- The time of the slow motion stands still during a pause, so the slow motion of an evolution follows its screen.
- Updaters get the slowed `dt` and do not notice. The second argument, `realDt`, is for what must not
  slow down: the FPS counter and the turning of the camera.
- `ui/ComboPopup` announces the `STREAK_MILESTONES`. `streakPitch()` raises the sound of every kill.
- While `MAX_DAMAGE_NUMBERS` are visible, further hits on enemies get none. Each number costs a layer
  of the page: they are what slows down a weapon with a lot of hits, not its projectiles.
- One pulse or number animation restarts another by switching between two identical `@keyframes`.
  Switch at most once per frame, or the animation does not restart.

## Look of the UI

- The interface looks like an old role-playing game: dark panels in double frames with studs in their
  corners, hard shadows, pixel icons and a pixel font. No round corners, blur, `backdrop-filter`, soft
  gradients or emojis.
- Every length is a multiple of `--px`, one pixel of the frames: 2 CSS pixels at 1080p, 1.5 in small
  windows and 3 in very large ones. Text has one of the `--size-*`: in between, its pixels blur.
- Plain CSS next to the screens: `ui/theme.css` has the colors, screens, windows, buttons, cards and
  lists that all of them share, and `main.ts` imports it first, because the others build on it.
  `upgradeScreen.css`, `menus.css` and `hud.css` are imported by the files that use them.
- Every screen is a `createWindow()`: a title, the content and buttons, whose frames share a line.
- `ui/installFrames.ts` has the drawings of the frames, buttons, brackets and the wall, one character
  per pixel, and hands them to `theme.css` as variables for `border-image`.
- `data/icons.ts` has the icons in the same way. Definitions name them by their `IconId`, and
  `createIcon()` adds the outline. A tome is the common book with an emblem and a color of its own; to
  reuse any other shape, replace its colors.
- The font only has the characters of `tools/glyphs.txt`: the Turkish and English letters, digits,
  punctuation and arrows. Draw what is missing there and run `npm run font`, or the browser takes
  another font for it. The bold font follows from the regular one.
- Write titles and buttons in capitals. `text-transform` would make "TEKLIF" out of "Teklif", because
  the page is marked as English.
- Animate and transition only `transform` and `opacity`, and in `steps()`. Bars move their fill with
  `translateX`, not with a width.
- An entrance uses `animation-fill-mode: backwards`: `both` would override the `transform` of a hover.
- `.card` takes `--accent` and `--tint` for its colors and `--index` for its turn to come in: tomes are
  green, weapons blue, evolutions gold, and everything is red while an offer is about to be removed.
- `ui/animations.ts` has the animations that something waits for. `playPick()` runs before a screen
  goes on, but a choice takes effect at once. Guard against a second click, as `hasChosen` does.
- Build elements with `createElement()` and `createButton()`, and hide them with `hidden`.

## Graphics

- `core/PostProcessing` renders every frame: `RenderPass`, `UnrealBloomPass`, `OutputPass`. `Game`
  owns it and passes on every resize. The settings are in `data/graphics.ts`.
- Colors are linear and unlimited (half floats) until `OutputPass`, which applies the renderer's
  ACES tone mapping, exposure and sRGB. Everything brighter than `BLOOM.threshold` glows, so keep
  lit colors at or below 1 and go beyond only for what should glow, such as projectiles.
- The antialiasing of the canvas does not apply to the composer: `MSAA_SAMPLES` does.
- There is no SSAO: three.js 0.188 only has it for `WebGPURenderer`.
- `entities/ArenaLights` has the lights. Only the sun casts shadows; do not add shadows to others.
  Its shadow camera follows the player in whole pixels of the shadow map, or the edges would
  flicker. Nothing farther away than `SHADOW_DISTANCE` receives shadows; a larger one makes them
  coarser, which `SHADOW_MAP_SIZE` has to make up for.
- The sun is weak (`SUN_INTENSITY` 1.2), so the hemisphere light, blue from above and orange from
  below, gives most of the light. Raise that one if the arena is too dark; a stronger sun makes the
  shadows harder.
- `PCFShadowMap` is the soft one: three.js has removed `PCFSoftShadowMap`.
- New meshes need `castShadow` and, except for toon models, `receiveShadow`. `AssetLoader`,
  `EnemyBatch` and `createPropInstances` set them already.
- 500 walking enemies and 1800 large props take 10 to 11 ms per frame at 1080p (GTX 1660 Ti, waiting
  for the GPU). The bloom is about 1 ms of it, the shadow pass half a millisecond.

## Toon shading

- Only the player, their weapons and the enemies have it, through `isToon` in `data/models.ts`, and
  bananas in flight. The arena keeps its smooth light. The settings are `TOON` and `OUTLINE` in
  `data/graphics.ts`.
- `core/ToonMaterial` is a `MeshToonMaterial` whose `gradientMap` has one pixel per step. It
  replaces the hemisphere light by an even one, whose gradient would blur the steps, and makes the
  sun stronger and whiter. With white at more than about 0.9 in total, bones glow in the bloom.
- Toon models cast shadows but receive none: their own, soft and coarse, would smudge the steps.
- `core/inkOutline` draws the outline as an inverted hull: a second mesh with the same geometry and
  skeleton, inflated in the shader, of which only the inside shows. It grows along `outlineNormal`,
  which all vertices at a point share, or it would tear open at hard edges.
- Vertex colors beyond white glow. `core/mergeParts` uses that for glowing materials, such as eyes.
- A strong glow hides the steps. Keep `ELITE_GLOW` and the `maxGlow` of the enrage near 0.2.

## Level of detail

- `entities/LodInstances` draws each type of prop with two `InstancedMesh`: the full model near the
  camera, and a coarse copy from `simplifyShape` beyond. `PROP_LOD` has the distances. Between
  `fullDistance` and `simpleDistance` a prop stays as it is, so it cannot switch back and forth.
- Beyond `hiddenDistance` nothing is drawn. The fog covers only 81% there, so `dissolveInDistance`
  dissolves the props before that. Keep `FOG_DENSITY` and `PROP_LOD` matched: with a thinner fog, the
  ground behind the last props looks bare.
- Only the instances that change their mesh are copied, and only then the buffers are uploaded.
- Landmarks, platforms and cliffs are always drawn. As silhouettes in the fog they show the way.
- `dissolveInDistance` wraps the `onBeforeCompile` of the material, so call it after `Cutaway`.

## Models

| Part | Responsibility | Status |
| --- | --- | --- |
| `core/AssetLoader` | Loads the glTF models once per page, scales them and hands out copies | Landed |
| `core/mergeParts` | Turns a toon model with its attachments and textures into a single mesh | Landed |
| `core/cutClips` | Cuts attacks, deaths and flinches out of the clips, once per clip | Landed |
| `core/createOrnament` | Shapes without a file: the crown of the boss, the ring of the wand, the banana | Landed |
| `core/thinOut` | Removes triangles from the models that are drawn as a crowd | Landed |
| `entities/AnimatedModel` | One entity's copy: own materials, animations per state, attacks, flinches | Landed |
| `entities/HitFlash` | Hit flash on the materials of a model or a fallback shape | Landed |
| `core/bakePose` | Freezes a model into one geometry without bones, for instancing | Landed |
| `entities/EnemyView` | An `AnimatedModel` lent to one enemy after another | Landed |
| `entities/EnemyBatch` | `InstancedMesh` for all motionless enemies of one type | Landed |

- Files, sizes, clip names, attachments and grips are in `data/models.ts`. To add a model, extend
  `ModelId` and `MODELS` and put the file in `public/models/`. Without a `file`, it is made of its
  attachments, like the banana in the hand.
- The characters, enemies and most weapons are from KayKit, in `public/models/kaykit/`. All its
  characters share one skeleton, so any clip of `kaykit-anims` fits any of them, and its
  weapons fit into the sockets of the hands as they are. Others need a `grip`.
- Without a `fitAxis`, `size` is a factor on the file. Use that for KayKit, or a hat would shrink
  the character below it.
- Match `walkClipSpeed` to the speed on the ground; `data/models.ts` says how fast every clip walks.
- An attack replaces the animation of the upper body, while the legs go on. The mixer averages by
  weight, so `AnimatedModel` gives it a huge one. The turn of the hips moves into the spine
  (`core/cutClips`), or the arms would aim past the target. A flinch is added on top of everything.
- `isHeld` keeps the pose between quick shots. Use it for weapons that are aimed.
- A `grip` has to fit the attack of the weapon: turn it so that it points ahead while they shoot.
- After changing what the boss carries, compare its reach with the `setback` of the cliffs.
- `AssetLoader.get()` returns `null` for a missing model and a primitive
  shape must then be shown: a missing file must never break the game.
- Copies share geometries and textures, which belong to `AssetLoader`. Materials and skeletons
  belong to the copy and are released by `AnimatedModel.dispose()`.
- `isToon` models become one mesh, because a KayKit character has 7 to 10 parts, each with a draw
  call. The texture is read at the vertices only, which is enough for atlases of gradients.
- The motionless enemies have `CROWD_DETAIL` of the triangles. With all of them, the outlines and
  shadows made 500 enemies 1.3 ms slower per frame; now they take as long as the models before.
- `Enemy` is state only and never touches the scene. `EnemyRenderSystem` animates at most
  `MAX_ANIMATED_ENEMIES` visible enemies within `ANIMATED_ENEMY_DISTANCE` of the camera, and draws
  the others in the model's idle pose with two draw calls per type, one for the outlines. This took 500 enemies from
  43 FPS to the 144 FPS cap of the test display (GTX 1660 Ti, 1080p).
- An enemy is gone for all systems as soon as it dies, so nothing can touch it. Only its view stays:
  `EnemyRenderSystem` takes it over on `enemy:died` and `enemy:spent` and lets it fall for the
  `duration` of its `deathClip`. At most `MAX_DYING_ENEMIES` fall at a time, and those without a
  view, far away, just vanish. 20 deaths per second cost 1 ms per frame, for the additional models.
- `Enemy.attackCount` and `hitCount` only go up. `EnemyView` compares them with what it has shown,
  because an enemy can get or lose its view at any time.
- Views are pooled per model; enemies themselves share one pool.
- Instances flash through their instance color, which only multiplies: a color channel of exactly
  0 in a model would stay dark. `ToonMaterial` turns what exceeds white into a glow, or the bloom
  would blind the player.
- Projectiles are primitive shapes, chosen by `projectileShape` in `data/weapons.ts`. `LOOKS` in
  `entities/Projectile` has their geometries and halos.
- Record the source and license of every model in `public/CREDITS.txt`; CC0 only so far.

## Arena

- `entities/Arena` wires the parts of the level: `ArenaGround`, `ArenaCliffs`, `ArenaPlatforms`,
  `ArenaLandmarks`, `ArenaProps`, `ArenaLights` and `ArenaSky`, which owns `scene.background` and
  `scene.fog` during a run. Sizes, colors, fog, cliffs, landmarks and props are in `data/arena.ts`.
- The ground is a heightmap of fractal noise, up to `TERRAIN_HEIGHT` up and down; its parameters are
  in `TERRAIN_NOISE`. `LANDFORMS` adds the large hills and valleys. `Terrain.getHeightAt()` returns its height, on exactly the triangles that are
  drawn, so never evaluate the noise anywhere else. It is level around platforms and within
  `TERRAIN_SPAWN_RADIUS` of the player's start.
- `TERRAIN_SEGMENTS` does not follow `ARENA_SIZE` either: a square of the ground is 1.7 units wide.
- Slopes reach 41 degrees. Steeper ones, from a smaller `hillSize`, a higher `TERRAIN_HEIGHT` or a
  narrower landform, can exceed what `MovementSystem` walks down without leaving the ground
  (`STEP_HEIGHT`).
- Nothing may assume that the ground is at `GROUND_HEIGHT`. Wide things on a slope stand at
  `Terrain.getLowestHeightAround()`, or their lower side would float.
- `OrbitCamera` rises where a hill would hide the camera or the player.
- `ARENA_GROUND` picks one of `GROUNDS`, whose textures are in `public/textures/`. Vertex
  colors turn hollows into grass and hills into dirt, with random patches that hide the repetition.
- The cliffs stand behind the edge: `ArenaCliffs` places every rock so that none of its vertices is
  closer than the row's `setback`. Keep that wider than the boss's limbs reach beyond its hit area.
- `entities/Cutaway` opens a hole around the player in what hides them, per pixel in the shader,
  because instances cannot fade one by one: in props with `isTall`, in landmarks, and in the cliffs
  while the camera is outside the arena. Sizes: `PROP_CUTAWAY`, `LANDMARK_CUTAWAY` and
  `CLIFF_CUTAWAY`.
- `PROPS` says how each prop looks and `PROP_GROUPS` where it stands: 60 islands of 8 to 15 trees,
  smaller groves between them, groups of 3 to 6 rocks, and single ones as groups of 1. `entities/placeProps` spreads them at
  random but from `PROP_SEED`, so the arena is always the same. No trees grow above
  `HIGHLAND_HEIGHT`, where rocks take their place.
- A group with `beside` grows at the foot of the props it names, like the flowers under the trees.
  Put it at the end of `PROP_GROUPS`: everything after a changed entry moves to other places.
- To add a prop, add its model to `data/models.ts` and to `PropId`, an entry to `PROPS`, and a group.
  Set `baseRadius` if the foot of a model is wider than its `collisionRadius`, or it floats on
  slopes, and `isFlat` for low ones, or a slope buries them while they still block the way.
- Keep `PROP_GAP` wider than the widest enemy, an elite tank with 2.52 units, or it cannot pass. It
  is the free space between everything that blocks the way, also between the parts of a landmark.
- Only the ground cover (`isGroundCover`) grows within `PROP_SPAWN_CLEARANCE` of the start and
  `LANDMARK_CLEARANCE` of a landmark.
- `PROP_GROUPS`, `PLATFORMS`, `LANDFORMS` and `LANDMARKS` do not follow `ARENA_SIZE`: adapt them to
  it. Groups that find no place are left out silently, so count them after every change.
- Cliffs and the rocks of landmarks are drawn through `createPropInstances`, with one draw call per
  model, and props through `LodInstances`.
- The fog has `HORIZON_COLOR`, which the sky has at the horizon, so the ground has no visible
  edge. It would swallow the two `MOUNTAIN_RANGES`, which ignore it and have their haze in their
  colors: dark in front, pale behind. They must stand behind the corners of the arena, and they and
  `GROUND_RADIUS` within the camera's far plane. Additive materials need `fog: false`.

## Landmarks

- `LANDMARKS` places them, at least 25 units from the player's start, and `LANDMARK_SIZES` says how
  much space they take. `Terrain` levels the ground below them within `levelRadius`, at the height
  that the hills have there. On a steep hill keep that small, or its edge becomes a wall.
- They are 50 to 80 units apart, so that the next one shows up in the fog on the way from the last.
- `entities/ArenaLandmarks` builds them: walls from the stones of `entities/Masonry`, which needs no
  model files, and the crags from the models of the cliffs. To add a kind, extend `LandmarkKind`,
  `LANDMARK_SIZES` and `BUILDERS`.
- They block the way through the same circles as the props (`Site.block`). The player can walk
  through the arches and between the columns. Projectiles ignore them, like the props.

## Platforms

- `PLATFORMS` in `data/arena.ts` lists them; `ramp` names the side with a ramp. Without one, a
  platform must be within reach of a jump (1.6 units) from the ground or a neighbor. Each one levels
  the hills around it, so put new ones where the ground is low, or the hills disappear.
- `core/Terrain` is their shape, for all height queries; `entities/ArenaPlatforms` draws them
  as rocky outcrops with the arena's ground on top, which does not change where anyone can stand.
  Their walls stick out by up to `PLATFORM_BULGE`; keep that small, or the player sinks into them.
- `entities/Facets` collects the flat-shaded triangles that they are made of.
- `MovementSystem` sets `groundLevel` and `platform` on `Player`, and `BoundarySystem` sets
  `groundLevel` on `Enemy`. Use them instead of `GROUND_HEIGHT` for everything that depends on
  where someone stands.
- Enemies never leave the ground, and walk around platforms and ramps. `core/Outline` finds the
  shorter way around a platform together with its ramp: two separate ways would catch enemies in the
  corner between them. A step closer than `PROP_GAP` to its platform counts as part of it for
  enemies too wide for the gap.
- Keep `PROP_GAP` free between a platform and the landmarks, or enemies get stuck there.
- XP orbs rise through the rock to a player on top.
- Projectiles of both sides hit within `PROJECTILE_HIT_HEIGHT` above or below a body.

## Audio

- `core/AudioManager.ts` plays everything through the Web Audio API. Systems, entities and UI
  screens never call `play`: they emit events, and `main.ts` maps those to sounds. The one
  exception is `ui/SettingsPanel`, which sets the volumes directly.
- `play(id, pitch, volume)`: both factors are optional.
- Run events live in `entities/GameEvents.ts` (one bus per run), menu events (`ui:click`,
  `ui:purchase`, `ui:banish`, `ui:mutechanged`) in `ui/UiEvents.ts` (one bus for the page).
- Files, per-sound volume, throttling and default volumes are in `data/settings.ts`. To add a
  sound, extend `SoundId` and `SOUNDS`, put the file in `public/sounds/` and map its event.
- Music loops during a run, stops on game over and restarts with the next run.
- A hidden tab pauses the game and all audio (`visibilitychange` in `main.ts`).
- Missing or undecodable files must stay silent, never break the game.
- Record the source and license of every audio file in `public/CREDITS.txt`; CC0 only so far.
- Volumes and mute are saved in `localStorage` under `megabonk.audio`.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrow keys | Move relative to the camera; W is away from it |
| Space | Jump |
| Space in the air | Hover, once per jump |
| Shift | Dash while held, in the direction of movement or else where the player faces |
| Q | Use the skill |
| Mouse | Turn the camera around the player |
| Mouse wheel | Zoom the camera |
| Esc | Release the mouse and pause; a click continues |
| M | Toggle mute, also in the menus |

- `core/Input` owns the keyboard and mouse listeners of a run; `MovementSystem`, `SkillSystem` and
  `core/OrbitCamera` poll it. Jump, dash and skill presses only count while the pointer is locked.
- Jump, dash and hover values are in `data/player.ts`. `MovementSystem` sets `velocityY`,
  `isGrounded`, `isDashing` and `isHovering` on `Player`, which picks the pose from them. A hover
  first stops the rise or fall, and the dash cooldown starts when the dash ends.
- `ui/ControlsHint` lists the controls in the first run only, remembered in `localStorage` under
  `megabonk.controlsHint`.
- `core/PointerLock` holds the mouse during a run. Every screen that opens during a run must
  `unlock()` it and `lock()` it again when closing. If the browser ends or refuses the lock,
  the game pauses behind `ui/PauseScreen`, whose click locks again.
- Pitch and distance limits, speeds, the wider view during a dash and the look up during a jump
  are in `data/camera.ts`.
- The mouse sensitivity is set in `ui/SettingsPanel`, saved in `localStorage` under
  `megabonk.camera` and applied at once.

## Code style

- 2-space indent, single quotes, semicolons, trailing commas.
- `PascalCase` for classes and types (and files that export a class), `camelCase` for
  functions and variables, `UPPER_SNAKE_CASE` for constants.
- Named exports only, except where a tool requires a default export (`vite.config.ts`).
- Use `import type` for type-only imports.
- No `any` and no non-null assertions (`!`); narrow types explicitly.
- Comments explain why, not what.
- Put balance values in `data/`, not inline in systems.

## Runtime conventions

- Units: 1 world unit = 1 meter, +Y is up, time is in seconds, angles in radians.
- Systems expose `update(dt: number): void`. Scale all movement by `dt`. `Game` passes
  the whole frame time, only scaled by the slow motion, so clamp `dt` in each system to avoid
  a huge step after a background tab.
- `Game.pause(reason)` counts reasons: `'user'` (level-up, game over; the default),
  `'tab'` (hidden tab) and `'pointer'` (pointer lock lost). `resume(reason)` withdraws only its own.
- Avoid allocations in per-frame code; reuse vectors and temporary objects.
- Pool enemies, projectiles and pickups. Use `InstancedMesh` for large crowds.
- Dispose geometries, materials and textures when they are permanently removed.
