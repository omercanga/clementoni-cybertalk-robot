// Robotun sanal hali. Yalnızca durum tutar; çizim sim-view.js içindedir.
export const ARENA = { width: 640, height: 420, margin: 48 };
const MOVE = { 1: 60, 2: 120 };   // birim/sn
const TURN = { 1: 144, 2: 288 };  // derece/sn; hız 1 ile tam tur 2,5 sn

export class SimulatorDriver {
  name = 'Simülatör';
  sent = [];
  state = { x: ARENA.width / 2, y: ARENA.height / 2, heading: 0, turned: 0, motion: null, speed: 1, led: 'off' };

  supports() { return true; }

  async send(command) {
    this.sent.push(command);
    const s = this.state;
    const motion = command.match(/^(forward|backward|left|right)([12])$/);
    if (motion) {
      s.motion = motion[1];
      s.speed = Number(motion[2]);
    } else if (command === 'stop') {
      s.motion = null;
    } else if (command.startsWith('led_')) {
      s.led = command.slice(4);
    }
  }

  step(dt) {
    const s = this.state;
    if (s.motion === 'left' || s.motion === 'right') {
      const d = TURN[s.speed] * dt * (s.motion === 'left' ? -1 : 1);
      s.heading += d;
      s.turned += Math.abs(d);
    } else if (s.motion) {
      const d = MOVE[s.speed] * dt * (s.motion === 'backward' ? -1 : 1);
      const rad = (s.heading * Math.PI) / 180;
      const clamp = (v, max) => Math.min(max - ARENA.margin, Math.max(ARENA.margin, v));
      s.x = clamp(s.x + Math.sin(rad) * d, ARENA.width);
      s.y = clamp(s.y - Math.cos(rad) * d, ARENA.height);
    }
  }
}
