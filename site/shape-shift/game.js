'use strict';

const el = name => document.getElementById(name);
const canvas = el('world');
const ctx = canvas.getContext('2d');
const map = el('map').getContext('2d');
const levels = [
  {name:'White halls',grid:[
    '#########',
    '#>.R...B#',
    '###.###.#',
    '#Y..#...#',
    '#.###.#.#',
    '#...B.#Y#',
    '###.###.#',
    '#R......#',
    '#########']},
  {name:'The annex',grid:[
    '###########',
    '#>..B.#..Y#',
    '#.###.#.#.#',
    '#R#...Y.#.#',
    '#.#.#####B#',
    '#...#..R..#',
    '###.#.###.#',
    '#Y..#...#.#',
    '#.#####.#.#',
    '#...B...#R#',
    '###########']},
  {name:'Hedge maze',hedge:true,grid:[
    '#############',
    '#>..Y.#B....#',
    '###.#.###.#R#',
    '#...#...#.#.#',
    '#.#####B#.#.#',
    '#R#...#...#.#',
    '#.#.Y.#####.#',
    '#..B#...R...#',
    '###.###.###.#',
    '#...#...#Y..#',
    '#.###.###.###',
    '#R....#...B.#',
    '#############']}
];
const types = {
  R:{color:'#ff232e',side:'#95111c',damage:30},
  Y:{color:'#ffdb00',side:'#bc8000',damage:20},
  B:{color:'#008eff',side:'#09419e',damage:10}
};
const dirs = [[1,0],[0,1],[-1,0],[0,-1]];
let buffer,w,h,focal,depth,level,index,hero,targets,motion,mode,rounds,reload,kick,hurt;
let dialogAction,aim={x:0,y:0},visible=[],bits=[],noticeTime=0,queued=null,active=false;
const held = new Set();

function fit() {
  const size = Math.min(600,Math.max(360,Math.round(canvas.clientWidth*.74)));
  w = canvas.width = size;
  h = canvas.height = size;
  focal = size*.79;
  buffer = ctx.createImageData(w,h);
  depth = new Float32Array(w);
  aim = {x:w/2,y:h/2};
}
fit();
window.addEventListener('resize',fit);

function message(text,seconds=1) {
  el('notice').textContent = text;
  noticeTime=seconds;
}

function loadLevel(i) {
  index=i;
  level=levels[i];
  targets=[];
  level.grid.forEach((row,y)=>Array.from(row).forEach((cell,x)=>{
    if (cell==='>') hero={x:x+.5,y:y+.5,dir:0,hp:100};
    if (types[cell]) targets.push({x:x+.5,y:y+.5,kind:cell,timer:2});
  }));
  mode='play';
  motion=null;
  rounds=8;
  reload=kick=hurt=0;
  bits=[];
  visible=[];
  aim={x:w/2,y:h/2};
  held.clear();
  active=false;
  queued=null;
  el('dialog').hidden=true;
  el('zone').textContent=level.name;
  el('number').textContent='0'+(i+1);
  message(i?'Clear the maze':'W forward · A/D turn · Click to shoot',4);
}

function show(title,description,action,callback) {
  held.clear();
  mode='dialog';
  el('dialog').hidden=false;
  el('title').textContent=title;
  el('description').textContent=description;
  el('go').textContent=action;
  dialogAction=callback;
}

function togglePause() {
  if (mode==='play') {
    show('Paused','W or ↑ moves forward. A and D or ← and → turn 90°. Aim with the mouse and click to fire. R reloads. Watch the buttons on each shape. Green means you have time, yellow warns you, and red means it’s about to attack. Clear every shape to advance. The map shows enemies and your heading.','Resume',()=>{
      el('dialog').hidden=true;
      mode='play';
    });
  } else if (el('title').textContent==='Paused') dialogAction();
}

function solid(x,y) {
  return level.grid[Math.floor(y)]?.[Math.floor(x)]==='#';
}

function move(command) {
  if (mode!=='play') return;
  active=true;
  if (motion) {
    queued=command;
    return;
  }
  const [dx,dy]=dirs[hero.dir];
  const turn=command==='left'?-1:command==='right'?1:0;
  if (!turn) {
    if (command!=='forward') return;
    const x=hero.x+dx, y=hero.y+dy;
    if (solid(x,y)) return message('Wall · Turn left or right',.55);
    if (targets.some(t=>t.x===x && t.y===y)) return message('Path blocked · Shoot the shape',.55);
  }
  motion={turn,dx,dy,t:0,duration:turn ? .26 : .31};
}

function camera() {
  const t=motion?motion.t/motion.duration:0;
  const p=t*t*(3-2*t);
  const angle=(hero.dir+(motion?.turn||0)*p)*Math.PI/2;
  const walk=motion && !motion.turn?p:0;
  return {x:hero.x+(motion?.dx||0)*walk,y:hero.y+(motion?.dy||0)*walk,
    dx:Math.cos(angle),dy:Math.sin(angle),bob:Math.sin(Math.PI*walk)};
}

function seesPlayer(target) {
  const dx=Math.sign(hero.x-target.x),dy=Math.sign(hero.y-target.y);
  if (dx && dy) return false;
  for (let x=target.x+dx,y=target.y+dy;x!==hero.x || y!==hero.y;x+=dx,y+=dy) {
    if (solid(x,y) || targets.some(t=>t.x===x && t.y===y)) return false;
  }
  return true;
}

let audio;
function sound(frequency,end,duration) {
  if (!window.AudioContext) return;
  audio ||= new AudioContext();
  const signal=audio.createOscillator(),volume=audio.createGain();
  signal.type='sawtooth';
  signal.frequency.value=frequency;
  signal.frequency.exponentialRampToValueAtTime(end,audio.currentTime+duration);
  volume.gain.value=.12;
  volume.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+duration);
  signal.connect(volume).connect(audio.destination);
  signal.start();
  signal.stop(audio.currentTime+duration);
}

function reloadRifle() {
  if (mode!=='play'||reload||rounds===8) return;
  reload=.92;
  sound(190,66,.14);
}

function contains(s,x,y) {
  if (depth[Math.floor(x)] < s.z) return false;
  const dx=(x-s.x)/s.r,dy=(y-s.y)/s.r;
  if (s.target.kind==='B') return dx*dx+dy*dy<=1;
  if (s.target.kind==='Y') return dy>=-1 && dy<=1 && Math.abs(dx)<=(dy+1)/2;
  return Math.max(Math.abs(dx),Math.abs(dy))<=1;
}

function shoot() {
  if (mode!=='play'||reload||kick>.04||!rounds) return;
  active=true;
  rounds--;
  kick=.23;
  sound(170,26,.3);
  const shape=visible.slice().reverse().find(s=>contains(s,aim.x,aim.y));
  if (shape) {
    targets.splice(targets.indexOf(shape.target),1);
    visible=visible.filter(s=>s!==shape);
    for(let i=0;i<28;i++) {
      bits.push({x:aim.x,y:aim.y,vx:(Math.random()-.5)*h*.7,vy:(Math.random()-.72)*h*.62,
        color:types[shape.target.kind].color,life:.2+Math.random()*.3});
    }
    if (!targets.length) {
      const final=index===levels.length-1;
      show(final?'Maze cleared':'Level clear',final?'You cleared all three mazes.':'Next up · '+levels[index+1].name,
        final?'Play again':'Next level',()=>loadLevel(final?0:index+1));
    }
  }
  if (!rounds) reloadRifle();
}

function update(dt) {
  if (mode!=='play') return;
  kick=Math.max(0,kick-dt);
  hurt=Math.max(0,hurt-dt);
  if (active && noticeTime>0 && (noticeTime-=dt)<=0) message('',0);
  if (reload) {
    reload=Math.max(0,reload-dt);
    if (!reload) { rounds=8; sound(210,510,.14); }
  }
  if (motion) {
    motion.t+=dt;
    if (motion.t>=motion.duration) {
      if (motion.turn) hero.dir=(hero.dir+motion.turn+4)%4;
      else { hero.x+=motion.dx; hero.y+=motion.dy; }
      motion=null;
    }
  }
  if (!motion && queued) {
    const next=queued;
    queued=null;
    move(next);
  }
  if (!motion && held.has('forward')) move('forward');
  if (!active) return;
  for (const target of targets) {
    if (!seesPlayer(target)) {
      target.timer=2;
      continue;
    }
    target.timer-=dt;
    if (target.timer<=0) {
      const damage=types[target.kind].damage;
      hero.hp=Math.max(0,hero.hp-damage);
      target.timer=2.5;
      hurt=.36;
      sound(84,32,.28);
      const [dx,dy]=dirs[hero.dir];
      const tx=target.x-hero.x,ty=target.y-hero.y;
      const source=tx*dx+ty*dy>0?'ahead':tx*dx+ty*dy<0?'behind':ty*dx-tx*dy>0?'right':'left';
      message('−'+damage+' HP · Attack from '+source,.85);
      if (!hero.hp) {
        show('Down','Clear the shapes in your line of sight before they strike.','Retry level',()=>loadLevel(index));
        break;
      }
    }
  }
  for (const p of bits) {
    p.x+=p.vx*dt; p.y+=p.vy*dt;
    p.vy+=h*dt; p.life-=dt;
  }
  bits=bits.filter(p=>p.life>0);
}

// Cast one ray per column. The depth buffer also clips targets at corners.
// Repeating fluorescent fixtures and their muted reflections in the vinyl floor.
function corridors(cam,time) {
  const hum=2*Math.sin(time*8)+Math.sin(time*21);
  const frame=buffer;
  const rgba=frame.data;
  const grass=level.hedge;
  const horizon=Math.floor(h*.5+cam.bob*3);
  const ratio=1/focal;
  const frac=n=>n-Math.floor(n);
  for (let col=0;col<w;col++) {
    const offset=(col-w*.5)*ratio;
    const rx=cam.dx-cam.dy*offset, ry=cam.dy+cam.dx*offset;
    let ix=Math.floor(cam.x),iy=Math.floor(cam.y);
    const sx=rx>0?1:-1,sy=ry>0?1:-1;
    const deltaX=1/Math.max(.000001,Math.abs(rx)),deltaY=1/Math.max(.000001,Math.abs(ry));
    let nextX=(rx>0?ix+1-cam.x:cam.x-ix)*deltaX;
    let nextY=(ry>0?iy+1-cam.y:cam.y-iy)*deltaY;
    let z,side;
    do {
      side=nextX<nextY;
      if (side) {
        z=nextX; nextX+=deltaX; ix+=sx;
      } else {
        z=nextY; nextY+=deltaY; iy+=sy;
      }
    } while (!solid(ix,iy));
    depth[col]=z;
    const u=frac(side?cam.y+z*ry:cam.x+z*rx);
    const half=focal*.5/z;
    const haze=Math.min(.7,z*.085);
    const panel=(side?235:218)+hum+9*(1-Math.abs(u-.5)*2)-z*12;
    const seam=u<.0035 ? 12 : 0;
    const lampSpill=24-38*(u-.5)*(u-.5);
    const bright=(side?244:221)-Math.min(103,z*13);
    for(let row=0;row<h;row++){
      const dy=row-horizon;
      let r,g,b;
      if (Math.abs(dy)<=half) {
        const v=.5+dy/(half*2);
        if (grass) {
          const leaf=Math.floor(u*46)*47+Math.floor(v*54)*167+ix*71+iy*47;
          const light=(Math.sin(leaf*33)*19+Math.sin(leaf*7)*14+80+50*(1-v))*(bright/230);
          r=light*.5; g=light; b=light*.28;
        } else {
          const low=v*v;
          let tone=panel+lampSpill*(1-v)-low*42-32*low*low*low-seam;
          if(v<.009) tone=76;
          if(v>.936) tone=v>.947?81:125;
          if(v>.99) tone=49;
          r=tone+7;g=tone+9;b=tone-3;
        }
      } else if (grass && dy<0) {
        r=112+row/h*205;g=181+row/h*110;b=225+row/h*55;
      } else {
        const distance=focal*.5/Math.abs(dy);
        const x=frac(cam.x+rx*distance),y=frac(cam.y+ry*distance);
        if (grass) {
          const grain=Math.sin(Math.floor(x*75)*7+Math.floor(y*75)*32)*12;
          r=158+grain-distance*7;g=r*.94;b=r*.69;
        } else {
          const a=Math.abs(x-.5),c=Math.abs(y-.5);
          const edge=Math.max(a,c);
          if (dy<0) {
            let tone=191+hum-48*edge-distance*11;
            if (edge>.49 || Math.abs(a-.25)<.004 || Math.abs(c-.25)<.004) tone-=41;
            if (a<.34 && c<.34) {
              tone=91;
              if (a<.319 && c<.319) tone=261+hum-distance*4;
              if (a<.319 && c<.319 && Math.min(a,c)<.006) tone-=20;
            }
            r=tone+1;g=tone+6;b=tone-4;
          } else {
            const reflection=Math.max(0,1-edge*2.45);
            const tone=144-distance*8+reflection*41-27*edge;
            const line=(a>.496 || c>.496)?7:0;
            r=tone+3-line;g=tone+7-line;b=tone-1-line;
          }
        }
      }
      if (!grass) {
        const fog=Math.abs(dy)<=half ? haze : Math.min(.76,focal*.041/Math.abs(dy));
        r+=(190-r)*fog;
        g+=(197-g)*fog;
        b+=(177-b)*fog;
      }
      const k=(row*w+col)*4;
      rgba[k]=r;rgba[k+1]=g;rgba[k+2]=b;rgba[k+3]=255;
    }
  }
  ctx.putImageData(frame,0,0);
}

function path(kind,x,y,r) {
  ctx.beginPath();
  if (kind==='R') ctx.rect(x-r,y-r,2*r,2*r);
  if (kind==='Y') {
    ctx.moveTo(x,y-r);
    ctx.lineTo(x-r,y+r);
    ctx.lineTo(x+r,y+r);
    ctx.closePath();
  }
  if (kind==='B') ctx.arc(x,y,r,0,2*Math.PI);
}

function drawTargets(cam,time) {
  visible=[];
  for (const target of targets) {
    const dx=target.x-cam.x,dy=target.y-cam.y;
    const z=dx*cam.dx+dy*cam.dy;
    if (z<=.1) continue;
    const r=focal*.155/z;
    const x=w/2+focal*(dy*cam.dx-dx*cam.dy)/z;
    if (x+r<0 || x-r>w) continue;
    const y=h/2+r*.11*Math.sin(time*3+target.x);
    visible.push({x,y,r,z,target});
  }
  visible.sort((a,b)=>b.z-a.z);
  for (const {x,y,r,z,target} of visible) {
    let first=Math.max(0,Math.floor(x-r)),last=Math.min(w-1,Math.ceil(x+r));
    while (first<=last && depth[first]<z) first++;
    while (last>=first && depth[last]<z) last--;
    if(first>last) continue;
    const type=types[target.kind];
    ctx.save();
    ctx.beginPath();
    ctx.rect(first,0,last-first+1,h);
    ctx.clip();
    ctx.fillStyle='#14171c50';
    ctx.beginPath();
    ctx.ellipse(x,h/2+focal*.485/z,r*.95,r*.13,0,0,Math.PI*2);
    ctx.fill();
    path(target.kind,x,y+r*.09,r);
    ctx.fillStyle=type.side;
    ctx.fill();
    path(target.kind,x,y,r);
    ctx.fillStyle=type.color;
    ctx.fill();
    drawSignal(target,x,y,r);
    ctx.restore();
  }
}

function drawSignal(target,x,y,r) {
  // Each shape owns its warning. Time to impact, independent of damage color.
  const lit=target.timer<=.6 ? 0 : target.timer<=1.25 ? 1 : 2;
  const radius=Math.max(1.65,r*.115);
  const spacing=radius*2.65;
  const midY=y+r*.54;
  const colors=['#ff312d','#ffe32e','#4aff71'];
  ctx.fillStyle='#141816';
  ctx.beginPath();
  ctx.roundRect(x-spacing-radius*1.55,midY-radius*1.55,spacing*2+radius*3.1,radius*3.1,radius*1.4);
  ctx.fill();
  for(let i=0;i<3;i++) {
    const midX=x+(i-1)*spacing;
    ctx.fillStyle=colors[i];
    ctx.globalAlpha=i===lit ? 1 : .25;
    ctx.beginPath();
    ctx.arc(midX,midY,radius,0,Math.PI*2);
    ctx.fill();
    ctx.globalAlpha=1;
    if (i===lit) {
      ctx.strokeStyle='#fffad7';
      ctx.lineWidth=Math.max(.6,radius*.18);
      ctx.stroke();
      ctx.fillStyle='#fff9';
      ctx.fillRect(midX-radius*.42,midY-radius*.58,radius*.54,radius*.45);
    }
  }
}

function flashlight() {
  const light=ctx.createRadialGradient(aim.x,aim.y,0,aim.x,aim.y,Math.min(h,w)*.55);
  light.addColorStop(0,'#fff8c921');
  light.addColorStop(.36,'#fffbd81a');
  light.addColorStop(.46,'#050b170e');
  light.addColorStop(1,'#070f213d');
  ctx.fillStyle=light;
  ctx.fillRect(0,0,w,h);
  if(kick>.17) {
    ctx.fillStyle='#ffec9b44';
    ctx.fillRect(0,0,w,h);
  }
}


// The weapon is drawn on a coarse pixel grid, independent of the room resolution.
function weapon(cam) {
  ctx.save();
  const angle=Math.atan2(aim.x-w*.5,h-aim.y);
  ctx.translate(w*.5,h+cam.bob*4+reload*unit()*.21+kick*unit()*.19);
  ctx.rotate(angle);
  const scale=Math.min(unit()/176,Math.hypot(aim.x-w*.5,h-aim.y)/74);
  ctx.scale(scale,scale);
  function block(x,y,width,height,color) {
    ctx.fillStyle=color;
    ctx.fillRect(x,y,width,height);
  }
  function band(y,a,b,len,colors) {
    for(let j=0;j<len;j++) {
      const radius=Math.round(a+(b-a)*j/len);
      for(let i=-radius;i<radius;i++) {
        const shade=Math.floor((i+radius)*colors.length/(2*radius));
        block(i,y+j,1,1,colors[shade]);
      }
    }
  }
  const dark='#090c11';
  const steel=[dark,'#303c42','#71818b','#c2ccd1','#7a8e96','#3d494f','#30383e','#202930',dark];
  const glove=[dark,'#1a2023','#343c40','#525e5b','#323939','#171e21',dark];
  const plate=[dark,'#303929','#637042','#99a359','#484e30','#303624',dark];
  band(-59,4,8,46,steel);
  band(-61,5,5,4,glove);
  block(-1,-64,2,6,dark);
  block(-1,-63,2,1,'#ffab3c');
  band(-48,6,6,3,glove);
  band(-38,7,16,47,plate);
  band(-40,6,11,42,steel);
  band(-32,8,8,4,steel);
  band(-26,7,9,22,glove);
  block(-5,-26,10,2,dark);
  block(-4,-25,2,1,'#b4ff52');
  block(2,-25,2,1,'#b4ff52');
  for(let n=0;n<4;n++) block(-5,-20+n*3,10,1,dark);
  // Offset flashlight and support hand.
  ctx.save();
  ctx.translate(11,-39);
  band(0,5,6,20,steel);
  band(1,6,6,4,glove);
  band(17,6,6,4,glove);
  block(-1,18,2,1,'#ffd148');
  ctx.restore();
  ctx.save();
  ctx.translate(-11,-23);
  ctx.rotate(.82-angle*.85);
  band(0,8,13,17,glove);
  band(14,14,21,56,plate);
  for(let n=0;n<4;n++) {
    ctx.save();
    ctx.translate(-6+n*4,-3);
    band(0,2,2,10,glove);
    block(-1,1,2,2,'#78827c');
    ctx.restore();
  }
  ctx.restore();
  if(kick>.17){
    ctx.fillStyle='#ffc248';
    ctx.beginPath();
    for(let i=0;i<16;i++){
      const ray=i%2?5:10+Math.random()*9;
      ctx.lineTo(Math.cos(i*Math.PI/8)*ray,-63+Math.sin(i*Math.PI/8)*ray);
    }
    ctx.closePath();
    ctx.fill();
    block(-3,-68,6,10,'#fff6c6');
  }
  ctx.restore();
}

function unit() { return Math.min(w,h); }
function radar(cam) {
  const n=level.grid.length;
  const s=Math.floor(155/n),margin=(165-s*n)/2;
  map.clearRect(0,0,165,165);
  map.save();
  map.translate(margin,margin);
  map.fillStyle='#c7cdd2';
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    if(level.grid[y][x]!=='#') map.fillRect(x*s,y*s,s,s);
  }
  for(const t of targets) {
    map.fillStyle=types[t.kind].color;
    map.beginPath();
    map.arc(t.x*s,t.y*s,s*.28,0,Math.PI*2);
    map.fill();
  }
  map.translate(cam.x*s,cam.y*s);
  map.rotate(Math.atan2(cam.dy,cam.dx));
  map.fillStyle='#caff00';
  map.strokeStyle='#121512';
  map.lineWidth=1.6;
  map.beginPath();
  map.moveTo(s*.61,0);
  map.lineTo(-s*.4,-s*.41);
  map.lineTo(-s*.28,0);
  map.lineTo(-s*.4,s*.41);
  map.closePath();
  map.fill();
  map.stroke();
  map.restore();
}
function render(time) {
  const cam=camera();
  corridors(cam,time);
  drawTargets(cam,time);
  flashlight();
  weapon(cam);
  for (const p of bits) {
    ctx.fillStyle=p.color;
    ctx.fillRect(p.x,p.y,4,4);
  }
  ctx.save();
  ctx.translate(aim.x,aim.y);
  ctx.fillStyle='#111';
  const onShape=visible.some(s=>contains(s,aim.x,aim.y));
  if (!onShape) {
    ctx.strokeStyle='#111';
    ctx.lineWidth=1.5;
    ctx.beginPath();
    ctx.arc(0,0,9,0,Math.PI*2);
    ctx.stroke();
    for(let i=0;i<4;i++) {
      ctx.rotate(Math.PI/2);
      ctx.fillRect(-1,7,2,7);
    }
  }
  ctx.fillRect(-2,-2,4,4);
  ctx.fillStyle='#fff';
  ctx.fillRect(-1,-1,2,2);
  ctx.restore();
  radar(cam);
  el('hp').textContent=hero.hp;
  el('count').textContent=targets.length+' LEFT';
  el('ammo').textContent=reload?'...':rounds+' / 8';
  el('damage').style.opacity=hurt*2;
}

const keyMoves={KeyW:'forward',ArrowUp:'forward',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'};
window.addEventListener('keydown',e=>{
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  if (e.code==='Escape') return togglePause();
  if (mode!=='play') return;
  const command=keyMoves[e.code];
  if (command) {
    e.preventDefault();
    held.add(command);
    move(command);
  }
  if(e.code==='KeyR') reloadRifle();
  if(e.code==='Space') {e.preventDefault();shoot();}
});
window.addEventListener('keyup',e=>held.delete(keyMoves[e.code]));
window.addEventListener('blur',()=>held.clear());
document.addEventListener('visibilitychange',()=>{
  if(document.hidden && mode==='play') togglePause();
});
function aimAt(event) {
  const box=canvas.getBoundingClientRect();
  aim.x=(event.clientX-box.left)*w/box.width;
  aim.y=(event.clientY-box.top)*h/box.height;
}
canvas.onpointermove=aimAt;
canvas.onpointerdown=e=>{
  if(e.button!==0) return;
  aimAt(e);
  shoot();
};
for (const button of document.querySelectorAll('[data-move]')) {
  button.onpointerdown=e=>{
    button.setPointerCapture(e.pointerId);
    const command=button.dataset.move;
    held.add(command);
    move(command);
  };
  button.onlostpointercapture=()=>held.delete(button.dataset.move);
}
el('go').onclick=()=>dialogAction();
el('help').onclick=togglePause;
el('reload').onclick=reloadRifle;
let previous=0;
function frame(now) {
  update(Math.min(.07,(now-previous)/1000));
  previous=now;
  render(now/1000);
  requestAnimationFrame(frame);
}
loadLevel(0);
requestAnimationFrame(frame);
