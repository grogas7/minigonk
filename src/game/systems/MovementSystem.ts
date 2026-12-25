import type { Input } from '../core/Input';
import type { Player } from '../entities/Player';

const MAX_DT = 1 / 30;

export class MovementSystem {
  private readonly player: Player;
  private readonly input: Input;

  constructor(player: Player, input: Input) {
    this.player = player;
    this.input = input;
  }

  update(dt: number): void {
    // A background tab can report a huge dt; never move that far in one step.
    const distance = this.player.stats.moveSpeed * Math.min(dt, MAX_DT);
    const axis = this.input.getAxis();
    // Input "up" points away from the camera, which is -Z.
    this.player.move(axis.x * distance, -axis.y * distance);
  }
}
