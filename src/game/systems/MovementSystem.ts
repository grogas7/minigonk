import type { Input } from '../core/Input';
import type { OrbitCamera } from '../core/OrbitCamera';
import type { Player } from '../entities/Player';

const MAX_DT = 1 / 30;

export class MovementSystem {
  private readonly player: Player;
  private readonly input: Input;
  private readonly view: Pick<OrbitCamera, 'yaw'>;

  constructor(player: Player, input: Input, view: Pick<OrbitCamera, 'yaw'>) {
    this.player = player;
    this.input = input;
    this.view = view;
  }

  update(dt: number): void {
    // A background tab can report a huge dt; never move that far in one step.
    const distance = this.player.stats.moveSpeed * Math.min(dt, MAX_DT);
    const axis = this.input.getAxis();
    // Input "up" points away from the camera, which is -Z at a yaw of 0.
    const sin = Math.sin(this.view.yaw);
    const cos = Math.cos(this.view.yaw);
    this.player.move(
      (axis.x * cos - axis.y * sin) * distance,
      (-axis.x * sin - axis.y * cos) * distance,
    );
  }
}
