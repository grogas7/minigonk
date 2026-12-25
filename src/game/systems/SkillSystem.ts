import type { EventBus } from '../core/EventBus';
import type { Input } from '../core/Input';
import { pickRandom } from '../core/pickRandom';
import { SKILL_LEVEL_INTERVAL, SKILLS } from '../data/skills';
import type { SkillContext, SkillDefinition } from '../data/skills';
import type { Enemy } from '../entities/Enemy';
import type { GameEvents, SkillStatus } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import type { EnemyAISystem } from './EnemyAISystem';

const MAX_DT = 1 / 30;

/**
 * Grants skills, and uses the one at hand on a key press. The player has one at a time: a new
 * one replaces it.
 */
export class SkillSystem implements SkillContext, SkillStatus {
  skill: SkillDefinition | null = null;
  cooldownLeft = 0;

  private readonly player: Player;
  private readonly enemies: readonly Enemy[];
  private readonly enemyAI: EnemyAISystem;
  private readonly input: Input;
  private readonly events: EventBus<GameEvents>;
  // Effects outlast the skill that caused them, if a new one replaces it.
  private shieldTimeLeft = 0;
  private slowTimeLeft = 0;

  constructor(
    player: Player,
    enemies: readonly Enemy[],
    enemyAI: EnemyAISystem,
    input: Input,
    events: EventBus<GameEvents>,
  ) {
    this.player = player;
    this.enemies = enemies;
    this.enemyAI = enemyAI;
    this.input = input;
    this.events = events;
    events.on('player:levelup', ({ level }) => {
      if (level % SKILL_LEVEL_INTERVAL === 0) {
        this.grantRandom();
      }
    });
  }

  update(dt: number): void {
    const step = Math.min(dt, MAX_DT);
    this.cooldownLeft = Math.max(0, this.cooldownLeft - step);
    this.shieldTimeLeft = Math.max(0, this.shieldTimeLeft - step);
    this.slowTimeLeft = Math.max(0, this.slowTimeLeft - step);
    this.player.isShielded = this.shieldTimeLeft > 0;
    if (this.slowTimeLeft === 0) {
      this.enemyAI.speedMultiplier = 1;
    }

    // Always consumed: a press during the cooldown must not use the skill later.
    if (this.input.consumeSkill() && this.skill && this.cooldownLeft === 0) {
      this.use(this.skill);
    }
  }

  /** Never the skill that the player already has. The new one is ready at once. */
  grantRandom(): void {
    const skill = pickRandom(SKILLS.filter((candidate) => candidate !== this.skill));
    if (!skill) {
      return;
    }
    this.skill = skill;
    this.cooldownLeft = 0;
    this.events.emit('skill:acquired', skill);
  }

  damageAround(radius: number, amount: number): void {
    const { x, z } = this.player.position;
    // Backwards, because dying enemies leave the list during the loop.
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (!enemy) {
        continue;
      }
      const reach = radius + enemy.radius;
      if (Math.hypot(enemy.position.x - x, enemy.position.z - z) < reach) {
        enemy.takeDamage(amount);
      }
    }
  }

  heal(amount: number): void {
    this.player.heal(amount);
  }

  slowEnemies(speed: number, duration: number): void {
    this.enemyAI.speedMultiplier = speed;
    this.slowTimeLeft = duration;
  }

  shield(duration: number): void {
    this.player.isShielded = true;
    this.shieldTimeLeft = duration;
  }

  private use(skill: SkillDefinition): void {
    this.cooldownLeft = skill.cooldown;
    this.events.emit('skill:used', { skill, position: this.player.position });
    if (skill.shake) {
      this.events.emit('camera:shake', skill.shake);
    }
    skill.activate(this);
  }
}
