// First, because the style sheets of the screens build on it.
import './game/ui/theme.css';
import { AssetLoader } from './game/core/AssetLoader';
import { AudioManager } from './game/core/AudioManager';
import { CameraSettings } from './game/core/CameraSettings';
import { createLayout } from './game/core/createLayout';
import { EventBus } from './game/core/EventBus';
import { Game } from './game/core/Game';
import { Input } from './game/core/Input';
import { MetaProgress } from './game/core/MetaProgress';
import { OrbitCamera } from './game/core/OrbitCamera';
import { PlayerStats } from './game/core/PlayerStats';
import { PointerLock } from './game/core/PointerLock';
import { BIOMES, stagesOf, TIERS } from './game/data/biomes';
import type { Stages } from './game/data/biomes';
import type { BossAttack } from './game/data/bosses';
import { CHARACTERS } from './game/data/characters';
import type { CharacterDefinition } from './game/data/characters';
import {
  BOSS_DEATH_HIT_STOP,
  BOSS_HIT_STOP,
  CRIT_HIT_STOP,
  EVOLUTION_HIT_STOP,
} from './game/data/effects';
import type { HitStop } from './game/data/effects';
import { META_UPGRADES, metaUpgradeCost } from './game/data/metaUpgrades';
import { PLAYER_DEATH_DURATION, VICTORY_DURATION } from './game/data/player';
import type { SoundId } from './game/data/settings';
import { streakPitch } from './game/data/streaks';
import { Arena } from './game/entities/Arena';
import type { GameEvents } from './game/entities/GameEvents';
import { Player } from './game/entities/Player';
import { AuraSystem } from './game/systems/AuraSystem';
import { BossSystem } from './game/systems/BossSystem';
import { BoundarySystem } from './game/systems/BoundarySystem';
import { BuffSystem } from './game/systems/BuffSystem';
import { CollisionSystem } from './game/systems/CollisionSystem';
import { CombatSystem } from './game/systems/CombatSystem';
import { EnemyAISystem } from './game/systems/EnemyAISystem';
import { EnemyProjectileSystem } from './game/systems/EnemyProjectileSystem';
import { EnemyRenderSystem } from './game/systems/EnemyRenderSystem';
import { EnrageSystem } from './game/systems/EnrageSystem';
import { FireflySystem } from './game/systems/FireflySystem';
import { HazardSystem } from './game/systems/HazardSystem';
import { ImpactSystem } from './game/systems/ImpactSystem';
import { ItemSystem } from './game/systems/ItemSystem';
import { LifestealSystem } from './game/systems/LifestealSystem';
import { LightningSystem } from './game/systems/LightningSystem';
import { LodSystem } from './game/systems/LodSystem';
import { MineSystem } from './game/systems/MineSystem';
import { MovementSystem } from './game/systems/MovementSystem';
import { OcclusionSystem } from './game/systems/OcclusionSystem';
import { OrbitSystem } from './game/systems/OrbitSystem';
import { ParticleSystem } from './game/systems/ParticleSystem';
import { PickupSystem } from './game/systems/PickupSystem';
import { ProgressionSystem } from './game/systems/ProgressionSystem';
import { ProjectileSystem } from './game/systems/ProjectileSystem';
import { QuestSystem } from './game/systems/QuestSystem';
import { RepairSystem } from './game/systems/RepairSystem';
import { SkillSystem } from './game/systems/SkillSystem';
import { SpawnSystem } from './game/systems/SpawnSystem';
import { StageSystem } from './game/systems/StageSystem';
import { StandstillSystem } from './game/systems/StandstillSystem';
import { StatsSystem } from './game/systems/StatsSystem';
import { StatusSystem } from './game/systems/StatusSystem';
import { StructureSystem } from './game/systems/StructureSystem';
import { WeaponSystem } from './game/systems/WeaponSystem';
import { WeatherSystem } from './game/systems/WeatherSystem';
import { ZoneSystem } from './game/systems/ZoneSystem';
import { BiomeSelect } from './game/ui/BiomeSelect';
import { CharacterSelect } from './game/ui/CharacterSelect';
import { ChoiceScreen } from './game/ui/ChoiceScreen';
import { ControlsHint } from './game/ui/ControlsHint';
import { DamageNumbers } from './game/ui/DamageNumbers';
import { FpsCounter } from './game/ui/FpsCounter';
import { GameOverScreen } from './game/ui/GameOverScreen';
import { Hud } from './game/ui/Hud';
import { installFrames } from './game/ui/installFrames';
import { LoadingScreen } from './game/ui/LoadingScreen';
import { MetaShopScreen } from './game/ui/MetaShopScreen';
import { PauseScreen } from './game/ui/PauseScreen';
import { describeUnlock, QuestPanel } from './game/ui/QuestPanel';
import { SettingsPanel } from './game/ui/SettingsPanel';
import { StageTransition } from './game/ui/StageTransition';
import type { UiEvents } from './game/ui/UiEvents';
import { UpgradeScreen } from './game/ui/UpgradeScreen';

const canvas = document.querySelector<HTMLCanvasElement>('#game');
if (!canvas) {
  throw new Error('Canvas element "#game" not found');
}

// Shared by every run, unlike everything created in `startRun`.
const game = new Game(canvas);
const meta = new MetaProgress();
const audio = new AudioManager();
const cameraSettings = new CameraSettings();
const assets = new AssetLoader();
const uiEvents = new EventBus<UiEvents>();
uiEvents.on('ui:click', () => audio.play('ui_click'));
uiEvents.on('ui:purchase', () => audio.play('ui_purchase'));
uiEvents.on('ui:banish', () => audio.play('ui_banish'));

const toggleMute = (): void => {
  audio.toggleMute();
  uiEvents.emit('ui:mutechanged', undefined);
};
// Not part of `Input`, which only exists during a run: muting also works in the menus.
window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyM' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) {
    toggleMute();
  }
});

// The browser stops the frames of a hidden tab, but not its audio.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    game.pause('tab');
    audio.pause();
  } else {
    game.resume('tab');
    audio.resume();
  }
});

/** Heard with the warning. The blows themselves have sounds of their own. */
const BOSS_ATTACK_SOUNDS: Readonly<Record<BossAttack['kind'], SoundId>> = {
  slam: 'boss_windup',
  strikes: 'boss_windup',
  volley: 'boss_windup',
  charge: 'boss_charge',
  summon: 'summon',
};

/** `stats` must have been created first, so that its streak already includes the latest kill. */
const connectRunSounds = (
  events: EventBus<GameEvents>,
  stats: Readonly<Pick<StatsSystem, 'streak'>>,
): void => {
  events.on('projectile:fired', ({ weapon }) => audio.play(weapon.fireSound));
  events.on('projectile:caught', ({ weapon: { returnFlight } }) => {
    if (returnFlight) {
      audio.play(returnFlight.catchSound);
    }
  });
  events.on('mine:dropped', () => audio.play('mine_drop'));
  events.on('weapon:impact', ({ weapon }) => audio.play(weapon.impactSound));
  events.on('blast:caused', ({ sound }) => audio.play(sound));
  events.on('damage:dealt', ({ isBoss, kind }) => {
    // On top of the impact, which poison does not have.
    if (isBoss && kind !== 'poison') {
      audio.play('boss_hit');
    }
    if (kind === 'crit') {
      audio.play('crit');
    }
  });
  events.on('enemy:died', ({ isBoss }) => {
    if (isBoss) {
      audio.play('boss_death');
    } else {
      audio.play('enemy_death', streakPitch(stats.streak));
    }
  });
  events.on('player:damaged', () => audio.play('player_hit'));
  events.on('player:dodged', () => audio.play('dodge'));
  events.on('player:poisoned', () => audio.play('poison'));
  events.on('player:died', () => {
    audio.stopMusic();
    audio.play('player_death');
    audio.play('gameover');
  });
  events.on('run:won', () => {
    audio.stopMusic();
    audio.play('victory');
  });
  events.on('portal:opened', () => audio.play('portal_open'));
  events.on('portal:entered', () => audio.play('portal_enter'));
  events.on('storm:began', () => audio.play('storm'));
  events.on('structure:discovered', () => audio.play('discover'));
  events.on('structure:locked', () => audio.play('locked'));
  events.on('structure:refused', () => audio.play('locked'));
  events.on('structure:used', ({ structure: { id, lock } }) => {
    if (lock) {
      audio.play('unlock');
    }
    if (id === 'microwave') {
      audio.play('microwave');
    }
  });
  events.on('weapon:found', () => audio.play('chest_open'));
  events.on('item:found', () => audio.play('pickup'));
  events.on('key:gained', () => audio.play('key'));
  events.on('buff:gained', () => audio.play('buff'));
  events.on('synergy:activated', () => audio.play('synergy'));
  events.on('quest:completed', () => audio.play('quest'));
  events.on('player:levelup', () => audio.play('levelup'));
  events.on('player:evolve', () => audio.play('evolve'));
  events.on('boss:spawned', () => audio.play('boss_spawn'));
  events.on('boss:attacked', ({ attack }) => audio.play(BOSS_ATTACK_SOUNDS[attack.kind]));
  events.on('boss:enraged', () => audio.play('boss_enrage'));
  events.on('elite:spawned', () => audio.play('elite_spawn'));
  events.on('enemy:fired', () => audio.play('enemy_shoot'));
  events.on('player:dashed', () => audio.play('dash'));
  events.on('pickup:collected', () => audio.play('pickup'));
  events.on('chest:opened', () => audio.play('chest_open'));
  events.on('skill:acquired', () => audio.play('skill_gain'));
  events.on('skill:used', ({ skill }) => audio.play(skill.sound));
};

const connectHitStops = (events: EventBus<GameEvents>): void => {
  const stop = ({ factor, duration, cooldown }: HitStop): void =>
    game.slowmo(factor, duration, cooldown);
  events.on('damage:dealt', ({ isBoss, kind }) => {
    if (isBoss && kind !== 'poison') {
      stop(BOSS_HIT_STOP);
    }
    // On a boss too, whose own hit-stop may be cooling down.
    if (kind === 'crit') {
      stop(CRIT_HIT_STOP);
    }
  });
  events.on('enemy:died', ({ isBoss }) => {
    if (isBoss) {
      stop(BOSS_DEATH_HIT_STOP);
    }
  });
  events.on('player:evolve', () => stop(EVOLUTION_HIT_STOP));
};

const click = (): void => uiEvents.emit('ui:click', undefined);

const openSettings = (): void => {
  click();
  new SettingsPanel(audio, cameraSettings, uiEvents, toggleMute);
};

const openQuests = (): void => {
  click();
  new QuestPanel(meta, uiEvents);
};

const showMetaShop = (): void => {
  new MetaShopScreen(META_UPGRADES, meta, {
    onPurchase: (upgrade) => {
      const cost = metaUpgradeCost(upgrade, meta.getUpgradeLevel(upgrade.id));
      if (meta.purchaseUpgrade(upgrade.id, cost)) {
        uiEvents.emit('ui:purchase', undefined);
      }
    },
    onStart: () => {
      click();
      showBiomeSelect();
    },
    onOpenQuests: openQuests,
    onOpenSettings: openSettings,
  });
};

const showBiomeSelect = (): void => {
  new BiomeSelect(BIOMES, meta, {
    onPick: click,
    onSelect: (biome, tier) => showCharacterSelect(stagesOf(biome, tier)),
    onBack: () => {
      click();
      showMetaShop();
    },
  });
};

const showCharacterSelect = (stages: Stages): void => {
  new CharacterSelect(CHARACTERS, meta, {
    onLook: click,
    onPick: click,
    onSelect: (character) => startRun(character, stages),
    onBack: () => {
      click();
      showBiomeSelect();
    },
  });
};

const startRun = (character: CharacterDefinition, stages: Stages): void => {
  const [firstStage] = stages;
  const { biome, tier } = firstStage;
  const stats = new PlayerStats(character, {
    metaLevels: meta.upgradeLevels,
    coinBonusPercent: tier.coinBonusPercent,
    // Quests can be completed in the middle of a run.
    get weaponSlots() {
      return meta.hasMilestone('weapon-slot') ? 2 : 1;
    },
    get extraItemSlots() {
      return meta.isUnlocked('item-slot') ? 1 : 0;
    },
  });

  const events = new EventBus<GameEvents>();
  const input = new Input(canvas);
  const arena = new Arena(game.scene, assets, createLayout(firstStage));
  const player = new Player(events, stats, character, assets, ({ id }) =>
    meta.isUnlocked('weapon', id),
  );
  game.scene.add(player.mesh);

  const orbitCamera = new OrbitCamera(game.scene, player.mesh, {
    input,
    settings: cameraSettings,
    motion: player,
    terrain: arena.terrain,
  });
  game.setCamera(orbitCamera.camera);
  events.on('camera:shake', ({ intensity, duration }) => orbitCamera.shake(intensity, duration));

  const statsSystem = new StatsSystem(events, stats, meta);
  connectRunSounds(events, statsSystem);
  connectHitStops(events);
  const questSystem = new QuestSystem(meta, events, character);
  // Some of them open another slot.
  events.on('quest:completed', () => player.refresh());
  const spawnSystem = new SpawnSystem(player, events, firstStage);
  const enemyRenderSystem = new EnemyRenderSystem(
    game.scene,
    orbitCamera.camera,
    spawnSystem.enemies,
    assets,
    events,
    firstStage,
  );
  const combatSystem = new CombatSystem(player, spawnSystem.enemies, events);
  const zoneSystem = new ZoneSystem(game.scene, arena.terrain, combatSystem, events);
  const projectileSystem = new ProjectileSystem(
    game.scene,
    player,
    spawnSystem.enemies,
    combatSystem,
    zoneSystem,
    events,
    arena.terrain,
  );
  const auraSystem = new AuraSystem(game.scene, player, combatSystem, events, arena.terrain);
  const mineSystem = new MineSystem(
    game.scene,
    assets,
    player,
    spawnSystem.enemyHash,
    combatSystem,
    events,
    arena.terrain,
  );
  const lightningSystem = new LightningSystem(game.scene, player, combatSystem, events);
  const orbitSystem = new OrbitSystem(
    game.scene,
    assets,
    player,
    spawnSystem.enemyHash,
    combatSystem,
    events,
    arena.terrain,
  );
  const weaponSystem = new WeaponSystem(
    player,
    combatSystem,
    {
      projectiles: projectileSystem,
      auras: auraSystem,
      mines: mineSystem,
      lightning: lightningSystem,
    },
    events,
  );
  const enemyProjectileSystem = new EnemyProjectileSystem(game.scene, events);
  const enemyAISystem = new EnemyAISystem(
    spawnSystem.enemies,
    spawnSystem.enemyHash,
    player,
    enemyProjectileSystem,
    arena.terrain,
  );
  const skillSystem = new SkillSystem(player, combatSystem, enemyAISystem, input, events);
  const movementSystem = new MovementSystem(player, input, orbitCamera, events, arena.terrain);
  const boundarySystem = new BoundarySystem(
    player,
    spawnSystem.enemies,
    spawnSystem.enemyHash,
    arena,
    enemyProjectileSystem,
    events,
  );
  const particleSystem = new ParticleSystem(game.scene, events);
  const impactSystem = new ImpactSystem(game.scene, events, arena.terrain);
  const fireflySystem = new FireflySystem(
    game.scene,
    player,
    arena.terrain,
    biome.scenery.fireflyColor,
  );
  const occlusionSystem = new OcclusionSystem(orbitCamera.camera, player, arena);
  const lodSystem = new LodSystem(orbitCamera.camera, player, arena);
  const weatherSystem = new WeatherSystem(game.scene, player, arena, events, biome.sandstorm);
  const hazardSystem = new HazardSystem(
    game.scene,
    assets,
    player,
    combatSystem,
    events,
    arena.terrain,
  );
  const bossSystem = new BossSystem({
    player,
    events,
    arena,
    hazards: hazardSystem,
    projectiles: enemyProjectileSystem,
    spawns: spawnSystem,
    weather: weatherSystem,
  });
  const stageSystem = new StageSystem(game.scene, player, events, arena, spawnSystem, stages);
  const itemSystem = new ItemSystem(game.scene, player, events, arena, skillSystem);
  const buffSystem = new BuffSystem(player, events);
  const structureSystem = new StructureSystem(game.scene, assets, arena, {
    player,
    events,
    input,
    buffs: buffSystem,
    items: itemSystem,
    spawns: spawnSystem,
    stats: statsSystem,
    weather: weatherSystem,
  });

  // Created before the other UI, so that the numbers stay below the HUD and the screens.
  const damageNumbers = new DamageNumbers(events, orbitCamera.camera);

  const hud = new Hud(events, {
    player,
    stats: statsSystem,
    skill: skillSystem,
    stage: stageSystem,
    boss: bossSystem,
    buffs: buffSystem,
    prompt: structureSystem,
  });
  // Both are driven by events and clicks, so they are not updaters.
  const progressionSystem = new ProgressionSystem(player, statsSystem, meta);
  const upgradeScreen = new UpgradeScreen(events, uiEvents, game, stats, progressionSystem, {
    onDraw: () => progressionSystem.drawOffers(),
    onSelect: (upgrade) => player.applyUpgrade(upgrade),
    onReroll: () => progressionSystem.reroll(),
    onBanish: (upgrade) => progressionSystem.banish(upgrade),
    onClose: () => pointerLock.lock(),
  });
  const choiceScreen = new ChoiceScreen(events, uiEvents, game, stats, {
    onTakeWeapon: (weapon) => player.takeWeapon(weapon),
    onSwapItem: (item, given) => itemSystem.swap(item, given),
    onOpen: () => pointerLock.unlock(),
    onClose: () => pointerLock.lock(),
  });
  const fpsCounter = new FpsCounter();
  const controlsHint = new ControlsHint();

  const stageTransition = new StageTransition();
  events.on('portal:entered', (next) => {
    game.pause('stage');
    stageTransition.play(
      next,
      () => {
        arena.enter(createLayout(next));
        stageSystem.advance();
        orbitCamera.snap();
        // Behind the screen, but drawn already.
        lodSystem.update();
      },
      () => game.resume('stage'),
    );
  });

  const pauseScreen = new PauseScreen(
    () => {
      click();
      pointerLock.lock();
    },
    openSettings,
    openQuests,
  );
  const pointerLock = new PointerLock(canvas, {
    onLocked: () => {
      pauseScreen.hide();
      game.resume('pointer');
    },
    onLost: () => {
      game.pause('pointer');
      pauseScreen.show();
    },
  });
  // The screens need the cursor.
  events.on('player:levelup', () => pointerLock.unlock());
  events.on('player:died', () => pointerLock.unlock());
  events.on('run:won', () => pointerLock.unlock());

  const gameOverScreen = new GameOverScreen(() => {
    click();
    game.reset();
    for (const disposable of [
      input,
      orbitCamera,
      pointerLock,
      pauseScreen,
      arena,
      player,
      enemyRenderSystem,
      projectileSystem,
      auraSystem,
      zoneSystem,
      mineSystem,
      lightningSystem,
      orbitSystem,
      enemyProjectileSystem,
      hazardSystem,
      particleSystem,
      impactSystem,
      fireflySystem,
      weatherSystem,
      stageSystem,
      structureSystem,
      stageTransition,
      damageNumbers,
      hud,
      upgradeScreen,
      choiceScreen,
      fpsCounter,
      controlsHint,
      gameOverScreen,
    ]) {
      disposable.dispose();
    }
    showMetaShop();
  });
  // Only what is needed to see the player or the last boss fall, in the order of the updaters below.
  // Shots in flight still count, but without pickups there can be no level-up behind the last screen.
  const closingScene = [
    player,
    spawnSystem,
    enemyAISystem,
    projectileSystem,
    lightningSystem,
    enemyProjectileSystem,
    particleSystem,
    impactSystem,
    movementSystem,
    boundarySystem,
    auraSystem,
    orbitSystem,
    fireflySystem,
    weatherSystem,
    orbitCamera,
    occlusionSystem,
    lodSystem,
    enemyRenderSystem,
    damageNumbers,
  ];
  /** Read at the very end, because the last hit can still complete a quest. */
  const listQuestRewards = (): string[] =>
    questSystem.completed.map(({ name, unlocks }) =>
      unlocks ? `${name}: ${describeUnlock(unlocks)}` : name,
    );
  events.on('player:died', () => {
    game.finish(closingScene, PLAYER_DEATH_DURATION, () =>
      gameOverScreen.show(statsSystem, {
        isWon: false,
        stage: stageSystem.stage,
        rewards: listQuestRewards(),
      }),
    );
  });
  events.on('run:won', (stage) => {
    const hasOpenedTier =
      meta.completeTier(biome.id, tier.number) && tier.number < TIERS.length;
    const newTier = hasOpenedTier ? [`${biome.name} Tier ${tier.number + 1}`] : [];
    spawnSystem.close();
    game.finish(closingScene, VICTORY_DURATION, () =>
      gameOverScreen.show(statsSystem, {
        isWon: true,
        stage,
        rewards: [...newTier, ...listQuestRewards()],
      }),
    );
  });

  // Order matters: the hit flashes advance (the player's on its own, the enemies' in
  // SpawnSystem) before skills, projectiles and collisions can start new ones, so every flash
  // is rendered at least once. ParticleSystem and ImpactSystem come after all three to show new
  // effects in the same frame. SkillSystem comes before EnemyAISystem, so that slowing the
  // enemies down works at once. BoundarySystem corrects the positions once everyone has moved.
  // The aura and the camera follow the player's final position, and the damage numbers are
  // projected with the camera's new position. LodSystem and EnemyRenderSystem need it too, and
  // the latter also the final state of the enemies.
  // LifestealSystem heals for the hits of the frame before the enemies hit back.
  // Input is event-driven and polled by its users, so it needs no updater.
  game.addUpdater(player);
  game.addUpdater(statsSystem);
  game.addUpdater(questSystem);
  game.addUpdater(spawnSystem);
  game.addUpdater(new EnrageSystem(events));
  game.addUpdater(skillSystem);
  game.addUpdater(bossSystem);
  game.addUpdater(enemyAISystem);
  game.addUpdater(weaponSystem);
  game.addUpdater(projectileSystem);
  game.addUpdater(mineSystem);
  game.addUpdater(lightningSystem);
  game.addUpdater(zoneSystem);
  game.addUpdater(new StatusSystem(spawnSystem.enemies));
  game.addUpdater(new LifestealSystem(player, events));
  game.addUpdater(new RepairSystem(player));
  game.addUpdater(enemyProjectileSystem);
  game.addUpdater(new CollisionSystem(spawnSystem, enemyProjectileSystem, player, events));
  game.addUpdater(new StandstillSystem(player, hazardSystem, stageSystem, events));
  game.addUpdater(hazardSystem);
  game.addUpdater(particleSystem);
  game.addUpdater(impactSystem);
  game.addUpdater(new PickupSystem(game.scene, player, events, arena.terrain));
  game.addUpdater(itemSystem);
  game.addUpdater(buffSystem);
  game.addUpdater(structureSystem);
  game.addUpdater(stageSystem);
  game.addUpdater(movementSystem);
  game.addUpdater(boundarySystem);
  game.addUpdater(auraSystem);
  game.addUpdater(orbitSystem);
  game.addUpdater(fireflySystem);
  game.addUpdater(weatherSystem);
  game.addUpdater(orbitCamera);
  game.addUpdater(occlusionSystem);
  game.addUpdater(lodSystem);
  game.addUpdater(enemyRenderSystem);
  game.addUpdater(damageNumbers);
  game.addUpdater(hud);
  game.addUpdater(fpsCounter);
  game.addUpdater(controlsHint);

  game.start();
  // Soon enough after the click that chose the character, which browsers require.
  pointerLock.lock();
  audio.playMusic();
};

installFrames();
const loadingScreen = new LoadingScreen();
void Promise.all([audio.preload(), assets.preload()]).then(() => {
  loadingScreen.dispose();
  showMetaShop();
});
