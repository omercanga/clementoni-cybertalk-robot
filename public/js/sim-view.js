// Simülatör durumunu SVG'ye çizer.
export function startView(simulator, { arena }) {
  const robot = arena.querySelector('#robot');
  const trail = arena.querySelector('#trail');
  const eyes = [arena.querySelector('#eye-left'), arena.querySelector('#eye-right')];
  const points = [];
  let last = performance.now();

  function frame(now) {
    simulator.step(Math.min((now - last) / 1000, 0.25));
    last = now;
    const { x, y, heading, led } = simulator.state;
    robot.setAttribute('transform', `translate(${x} ${y}) rotate(${heading}) scale(1.5)`);
    const prev = points.at(-1);
    if (!prev || Math.hypot(prev[0] - x, prev[1] - y) > 4) {
      points.push([x, y]);
      if (points.length > 300) points.shift();
      trail.setAttribute('points', points.map((p) => p.join(',')).join(' '));
    }
    const phase = Math.floor(now / 350) % 2 === 0;
    eyes[0].classList.toggle('lit', led === 'on' || (led !== 'off' && phase));
    eyes[1].classList.toggle('lit', led === 'on' || (led === 'blink' && phase) || (led === 'alternate' && !phase));
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
