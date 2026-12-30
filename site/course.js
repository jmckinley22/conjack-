const starter = {
  assist: 90,
  // Width, height above the baseline, gap before this roof (in pixels).
  roofs: [[270,0,0], [185,0,32], [160,8,40], [190,0,48], [165,12,52], [200,4,54]]
};

function layout(level) {
  let end = 0;
  return level.roofs.map(([width, height, gap]) => {
    const left = end + gap;
    end = left + width;
    return {left, right:end, top:174-height};
  });
}

function start(level) {
  const roofs = layout(level);
  return {
    roofs, assist:level.assist, finish:roofs.at(-1).right - 48,
    x:90, y:roofs[0].top, vx:0, vy:0, angle:0, lean:0,
    grace:0.08, grounded:true, result:''
  };
}

function step(s, direction, jump, dt) {
  if (s.result) return;
  if (s.fall) {
    moveBall(s,dt);
    const f = s.fall;
    const oldBottom = f.y+21;
    f.vy += 600*dt;
    f.x += f.vx*dt;
    f.y += f.vy*dt;
    f.rotation += f.side*4*dt;
    for (const roof of s.roofs) {
      if (f.x < roof.left || f.x > roof.right) continue;
      if (oldBottom <= roof.top && f.y+21 >= roof.top) {
        f.y = roof.top-21;
        s.result = 'Lost balance';
        return;
      }
    }
    if (f.y > 244) s.result = 'Missed the roof';
    return;
  }
  // A sustained lean accelerates the ball and eventually tips the rider.
  const help = s.assist / 100;
  s.lean += dt * (direction * 0.94 - s.lean * (direction ? help * 0.86 : 2 + help * 4));
  if (Math.abs(s.lean) >= 1) {
    const side = Math.sign(s.lean);
    s.fall = {
      x:s.x + side*11, y:s.y-49, vx:s.vx+side*52, vy:s.vy-36,
      rotation:side*0.48, side, facing:s.vx < 0 ? -1 : 1
    };
  }
  const drive = direction ? s.lean * 920 : 0;
  s.vx += (drive - s.vx * (direction ? 1 : 3.8)) * dt;
  s.vx = Math.max(-155, Math.min(155, s.vx));
  if (jump && s.grace > 0) {
    s.vy = -270;
    s.grace = 0;
  }
  moveBall(s,dt);
  s.grace = s.grounded ? 0.08 : Math.max(0, s.grace - dt);
  if (s.y > 270) s.result = 'Missed the roof';
  if (s.x >= s.finish && s.grounded) s.result = 'Finish!';
}

function moveBall(s,dt) {
  const oldY = s.y;
  const oldX = s.x;
  s.x = Math.max(12, s.x + s.vx * dt);
  s.angle += (s.x - oldX) / 14;
  s.vy += 600 * dt;
  s.y += s.vy * dt;
  s.grounded = false;
  for (const roof of s.roofs) {
    if (s.x < roof.left || s.x > roof.right) continue;
    if (oldY <= roof.top && s.y >= roof.top) {
      s.y = roof.top;
      s.vy = 0;
      s.grounded = true;
    } else if (oldX < roof.left && s.y > roof.top) {
      s.x = roof.left - 1;
      s.vx = 0;
    }
  }

}

if (typeof module !== 'undefined') module.exports = {start, step, starter};
