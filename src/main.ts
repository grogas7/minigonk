// First, because the style sheets of the screens build on it.
import './game/ui/theme.css';
import { AssetLoader } from './game/core/AssetLoader';
import { AudioManager } from './game/core/AudioManager';
import { CameraSettings } from './game/core/CameraSettings';
import { EventBus } from './game/core/EventBus';
import { Game } from './game/core/Game';
import { Input } from './game/core/Input';
import { MetaProgress } from './game/core/MetaProgress';
import { OrbitCamera } from './game/core/OrbitCamera';
import { PlayerStats } from './game/core/PlayerStats';
import { PointerLock } from './game/core/PointerLock';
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
import { PLAYER_DEATH_DURATION } from './game/data/player';
import { streakPitch } from './game/data/streaks';
import { Arena } from './game/entities/Arena';
import type { GameEvents } from './game/entities/GameEvents';
import { Player } from './game/entities/Player';
import { AuraSystem } from './game/systems/AuraSystem';
import { BoundarySystem } from './game/systems/BoundarySystem';
import { CollisionSystem } from './game/systems/CollisionSystem';
import { EnemyAISystem } from './game/systems/EnemyAISystem';
import { EnemyProjectileSystem } from './game/systems/EnemyProjectileSystem';
import { EnemyRenderSystem } from './game/systems/EnemyRenderSystem';
import { EnrageSystem } from './game/systems/EnrageSystem';
import { FireflySystem } from './game/systems/FireflySystem';
import { ImpactSystem } from './game/systems/ImpactSystem';
import { ItemSystem } from './game/systems/ItemSystem';
import { LifestealSystem } from './game/systems/LifestealSystem';
import { LodSystem } from './game/systems/LodSystem';
import { MovementSystem } from './game/systems/MovementSystem';
import { OcclusionSystem } from './game/systems/OcclusionSystem';
import { ParticleSystem } from './game/systems/ParticleSystem';
import { PickupSystem } from './game/systems/PickupSystem';
import { ProgressionSystem } from './game/systems/ProgressionSystem';
import { ProjectileSystem } from './game/systems/ProjectileSystem';
import { SkillSystem } from './game/systems/SkillSystem';
import { SpawnSystem } from './game/systems/SpawnSystem';
import { StatsSystem } from './game/systems/StatsSystem';
import { WeaponSystem } from './game/systems/WeaponSystem';
import { CharacterSelect } from './game/ui/CharacterSelect';
import { ControlsHint } from './game/ui/ControlsHint';
import { DamageNumbers } from './game/ui/DamageNumbers';
import { FpsCounter } from './game/ui/FpsCounter';
import { GameOverScreen } from './game/ui/GameOverScreen';
import { Hud } from './game/ui/Hud';
import { installFrames } from './game/ui/installFrames';
import { LoadingScreen } from './game/ui/LoadingScreen';
import { MetaShopScreen } from './game/ui/MetaShopScreen';
import { PauseScreen } from './game/ui/PauseScreen';
import { SettingsPanel } from './game/ui/SettingsPanel';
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
  events.on('weapon:impact', ({ weapon }) => audio.play(weapon.impactSound));
  events.on('damage:dealt', ({ isBoss, isCrit }) => {
    // On top of the impact.
    if (isBoss) {
      audio.play('boss_hit');
    }
    if (isCrit) {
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
  events.on('player:died', () => {
    audio.stopMusic();
    audio.play('player_death');
    audio.play('gameover');
  });
  events.on('player:levelup', () => audio.play('levelup'));
  events.on('player:evolve', () => audio.play('evolve'));
  events.on('boss:spawned', () => audio.play('boss_spawn'));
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
  events.on('damage:dealt', ({ isBoss, isCrit }) => {
    if (isBoss) {
      stop(BOSS_HIT_STOP);
    }
    // On a boss too, whose own hit-stop may be cooling down.
    if (isCrit) {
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

const openSettings = (): void => {
  uiEvents.emit('ui:click', undefined);
  new SettingsPanel(audio, cameraSettings, uiEvents, toggleMute);
};

const showMetaShop = (): void => {
  new MetaShopScreen(
    META_UPGRADES,
    meta,
    (upgrade) => {
      const cost = metaUpgradeCost(upgrade, meta.getUpgradeLevel(upgrade.id));
      if (meta.purchaseUpgrade(upgrade.id, cost)) {
        uiEvents.emit('ui:purchase', undefined);
      }
    },
    () => {
      uiEvents.emit('ui:click', undefined);
      new CharacterSelect(CHARACTERS, {
        onPick: () => uiEvents.emit('ui:click', undefined),
        onSelect: startRun,
      });
    },
    openSettings,
  );
};

const startRun = (character: CharacterDefinition): void => {
  const stats = new PlayerStats(character);
  for (const upgrade of META_UPGRADES) {
    upgrade.apply(stats, meta.getUpgradeLevel(upgrade.id));
  }

  const events = new EventBus<GameEvents>();
  const input = new Input(canvas);
  const arena = new Arena(game.scene, assets);
  const player = new Player(events, stats, character, assets);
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
  const spawnSystem = new SpawnSystem(player, events);
  const enemyRenderSystem = new EnemyRenderSystem(
    game.scene,
    orbitCamera.camera,
    spawnSystem.enemies,
    assets,
    events,
  );
  const projectileSystem = new ProjectileSystem(
    game.scene,
    player,
    spawnSystem.enemies,
    events,
    arena.terrain,
  );
  const auraSystem = new AuraSystem(
    game.scene,
    player,
    spawnSystem.enemies,
    events,
    arena.terrain,
  );
  const enemyProjectileSystem = new EnemyProjectileSystem(game.scene, events);
  const enemyAISystem = new EnemyAISystem(
    spawnSystem.enemies,
    spawnSystem.enemyHash,
    player,
    enemyProjectileSystem,
  );
  const skillSystem = new SkillSystem(player, spawnSystem.enemies, enemyAISystem, input, events);
  const movementSystem = new MovementSystem(player, input, orbitCamera, events, arena.terrain);
  const boundarySystem = new BoundarySystem(
    player,
    spawnSystem.enemies,
    spawnSystem.enemyHash,
    arena.obstacles,
    enemyProjectileSystem,
    arena.terrain,
  );
  const particleSystem = new ParticleSystem(game.scene, events);
  const impactSystem = new ImpactSystem(game.scene, events, arena.terrain);
  const fireflySystem = new FireflySystem(game.scene, player, arena.terrain);
  const occlusionSystem = new OcclusionSystem(
    orbitCamera.camera,
    player,
    arena.terrain,
    arena.platforms,
    arena.cutaway,
  );
  const lodSystem = new LodSystem(orbitCamera.camera, player, arena);

  // Created before the other UI, so that the numbers stay below the HUD and the screens.
  const damageNumbers = new DamageNumbers(events, orbitCamera.camera);

  const hud = new Hud(events, player, player, statsSystem, player, skillSystem);
  // Both are driven by events and clicks, so they are not updaters.
  const progressionSystem = new ProgressionSystem(player, statsSystem);
  const upgradeScreen = new UpgradeScreen(events, uiEvents, game, stats, progressionSystem, {
    onDraw: () => progressionSystem.drawOffers(),
    onSelect: (upgrade) => player.applyUpgrade(upgrade),
    onReroll: () => progressionSystem.reroll(),
    onBanish: (upgrade) => progressionSystem.banish(upgrade),
    onClose: () => pointerLock.lock(),
  });
  const fpsCounter = new FpsCounter();
  const controlsHint = new ControlsHint();

  const pauseScreen = new PauseScreen(() => {
    uiEvents.emit('ui:click', undefined);
    pointerLock.lock();
  }, openSettings);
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

  const gameOverScreen = new GameOverScreen(() => {
    uiEvents.emit('ui:click', undefined);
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
      enemyProjectileSystem,
      particleSystem,
      impactSystem,
      fireflySystem,
      damageNumbers,
      hud,
      upgradeScreen,
      fpsCounter,
      controlsHint,
      gameOverScreen,
    ]) {
      disposable.dispose();
    }
    showMetaShop();
  });
  // Only what is needed to see the player fall, in the order of the updaters below. Shots in flight
  // still count, but without pickups there can be no level-up behind the game over screen.
  const deathScene = [
    player,
    spawnSystem,
    enemyAISystem,
    projectileSystem,
    enemyProjectileSystem,
    particleSystem,
    impactSystem,
    movementSystem,
    boundarySystem,
    auraSystem,
    fireflySystem,
    orbitCamera,
    occlusionSystem,
    lodSystem,
    enemyRenderSystem,
    damageNumbers,
  ];
  events.on('player:died', () => {
    game.finish(deathScene, PLAYER_DEATH_DURATION, () => gameOverScreen.show(statsSystem));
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
  game.addUpdater(spawnSystem);
  game.addUpdater(new EnrageSystem(events));
  game.addUpdater(skillSystem);
  game.addUpdater(enemyAISystem);
  game.addUpdater(
    new WeaponSystem(player, spawnSystem.enemies, projectileSystem, auraSystem, events),
  );
  game.addUpdater(projectileSystem);
  game.addUpdater(new LifestealSystem(player, events));
  game.addUpdater(enemyProjectileSystem);
  game.addUpdater(new CollisionSystem(spawnSystem, enemyProjectileSystem, player, events));
  game.addUpdater(particleSystem);
  game.addUpdater(impactSystem);
  game.addUpdater(new PickupSystem(game.scene, player, events, arena.terrain));
  game.addUpdater(new ItemSystem(game.scene, player, events, arena.terrain, skillSystem));
  game.addUpdater(movementSystem);
  game.addUpdater(boundarySystem);
  game.addUpdater(auraSystem);
  game.addUpdater(fireflySystem);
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
