let editing = false;
let levelInPlay, rider;
const screen = document.getElementById('game');
const ctx = screen.getContext('2d');
ctx.imageSmoothingEnabled = false;
const city = new Image();
city.src = 'city.png';
const pony = new Image();
pony.src = 'unicorn.png';

function drawLogo() {
  const logo = document.getElementById('logo').getContext('2d');
  const letters = {
    M: [65,99,119,127,107,99,99],
    O: [62,99,99,99,99,99,62],
    N: [99,115,123,127,111,103,99],
    R: [126,99,99,126,108,102,99],
    L: [96,96,96,96,96,96,127]
  };
  const colors = ['#fffadb','#fffadb','#ffe675','#ffce59','#ff9b58','#ff7278','#ff5098'];
  for (const [index, letter] of Array.from('MOONROLL').entries()) {
    letters[letter].forEach((bits, row) => {
      for (let j = 0; j < 7; j++) {
        if (!(bits & (64 >> j))) continue;
        const x = 2 + index * 17 + j * 2;
        const y = 2 + row * 2;
        logo.fillStyle = '#6d326e';
        logo.fillRect(x-1,y+2,4,4);
        logo.fillStyle = colors[row];
        logo.fillRect(x,y,2,2);
      }
    });
  }
  for (const [x,y,size,color] of [[148,10,5,'#ffda61'],[158,5,2,'#fff'],[166,15,3,'#63fae2']]) {
    logo.fillStyle = color;
    logo.fillRect(x-size,y-1,size*2+1,3);
    logo.fillRect(x-1,y-size,3,size*2+1);
  }
}
drawLogo();

function rect(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x),Math.round(y),w,h);
}

function roofTiles({left,right,top}, camera) {
  const x = left-camera;
  const width = right-left;
  if (x > screen.width || x+width < 0) return;
  ctx.save();
  ctx.translate(x,top);
  ctx.beginPath();
  ctx.rect(0,0,width,216);
  ctx.clip();
  rect(0,0,width,96,'#150e32');
  for (let row=0; row<10; row++) {
    for (let col=0; col<=width/16+1; col++) {
      const shade = ['#302051','#291948','#362458'][(row*7+col*5)%3];
      rect(col*16-8*(row%2),14+row*7,15,6,shade);
    }
  }
  for (let i=16; i<width-16; i+=44) {
    rect(i-3,21,20,28,'#51336a');
    rect(i-2,20,18,28,'#120a30');
    rect(i,22,14,24,'#d04766');
    rect(i,22,14,14,'#ffa84d');
    rect(i,22,14,6,'#ffe483');
    rect(i+6,21,2,28,'#27143e');
    rect(i,30,14,2,'#27143e');
    rect(i-4,18,22,2,'#9670b0');
  }
  for (let i=0; i<width; i+=14) {
    rect(i,1,13,5,'#8268bb');
    rect(i,1,13,2,'#ffcb79');
    rect(i,4,11,1,'#503b8d');
    rect(i,8,13,3,'#4a357a');
    rect(i+2,8,1,3,'#a077bf');
  }
  rect(0,0,width,1,'#fff6c0');
  rect(0,6,width,1,'#21103b');
  for (const edge of [0,width-8]) {
    rect(edge,7,8,70,'#1c113a');
    for (let i=9; i<82; i+=8) {
      rect(edge+1,i,6,7,'#5a438b');
      rect(edge+1,i,6,1,'#8765ad');
    }
  }
  ctx.restore();
}

function finishFlag(x,y,time) {
  rect(x-2,y-67,4,67,'#271539');
  rect(x-1,y-67,2,67,'#ffcb59');
  rect(x-3,y-70,6,5,'#ffda6e');
  for (let col=0; col<6; col++) {
    const ripple = Math.sin(time*5+col)*col/3;
    for (let row=0; row<4; row++) {
      rect(x+2+5*col,y-63+5*row+ripple,5,5,(row+col)%2?'#fff7dd':'#1b1135');
    }
  }
}

function drawRider(x,y,time,camera) {
  ctx.save();
  ctx.translate(x,y-14);
  ctx.rotate(rider.angle);
  for (let row=-14; row<=14; row++) {
    for (let col=-14; col<=14; col++) {
      const radius = Math.hypot(row,col);
      if (radius>14.5) continue;
      const stripe = Math.floor(Math.atan2(row,col)*4/Math.PI);
      let color = stripe%2 ? '#ff326a' : '#ffdc65';
      if (radius>11) color = stripe%2 ? '#bd185c' : '#fc9934';
      if (radius>13) color = '#200c3d';
      if (radius<6) color = '#481469';
      if (radius<5) color = '#54f1e9';
      if (radius<3) color = '#fff6ce';
      rect(col,row,1,1,color);
    }
  }
  ctx.restore();
  rect(x-8,y-22,3,2,'#fff');
  rect(x-9,y-20,2,3,'#fff');
  // The hooves pivot at the contact point as the rider leans.
  ctx.save();
  if (rider.fall) {
    const f = rider.fall;
    ctx.translate(Math.round(f.x)-camera,Math.round(f.y));
    ctx.rotate(f.rotation);
    ctx.scale(f.facing,1);
    if (pony.naturalWidth) ctx.drawImage(pony,-26,-24,51,48);
    ctx.restore();
    return;
  }
  ctx.translate(x,y-28);
  ctx.rotate(rider.lean*0.48);
  if (rider.vx<-1) ctx.scale(-1,1);
  const bob = rider.grounded ? Math.round(Math.sin(time*4)) : 0;
  if (pony.naturalWidth) ctx.drawImage(pony,-27,-47+bob,51,48-bob);
  ctx.restore();
}

const needle = document.querySelector('#meter i');
const remaining = document.getElementById('distance');
const resultPanel = document.getElementById('result');
const retryButton = document.getElementById('retry');

function drawGame(time) {
  const camera = Math.round(Math.max(0,Math.min(rider.x-110,rider.finish-265)));
  if (city.naturalWidth) {
    const shift = -Math.round(camera*0.08)%384;
    ctx.drawImage(city,shift,0,384,216);
    ctx.save();
    ctx.translate(shift+768,0);
    ctx.scale(-1,1);
    ctx.drawImage(city,0,0,384,216);
    ctx.restore();
  } else {
    rect(0,0,384,216,'#463166');
  }
  for (let n=0; n<24; n++) {
    const x = (n*109+384-Math.round(camera*0.2)%384)%384;
    const y = 5+(n*47)%93;
    if (Math.sin(n*13+time*3)>0.85) {
      rect(x-1,y,3,1,'#fff');
      rect(x,y-1,1,3,'#fff');
    }
  }
  for (const roof of rider.roofs) roofTiles(roof,camera);
  finishFlag(rider.finish-camera,rider.roofs.at(-1).top,time);
  drawRider(Math.round(rider.x)-camera,Math.round(rider.y),time,camera);
  needle.style.left = (50+rider.lean*50)+'%';
  remaining.value = Math.ceil((rider.finish-Math.min(rider.x,rider.finish))/10)+' m';
}

const held = new Set();
let jumpRequested = false;
const controls = document.querySelectorAll('button[data-key]');
function press(key) {
  if (editing || rider.result) return;
  held.add(key);
  if (key==='Space') jumpRequested = true;
  for (const button of controls) {
    if (button.dataset.key===key) button.classList.add('down');
  }
}

function release(key) {
  held.delete(key);
  for (const button of controls) {
    if (button.dataset.key===key) button.classList.remove('down');
  }
}

function clearInputs() {
  held.clear();
  jumpRequested = false;
  for (const button of controls) button.classList.remove('down');
}
window.addEventListener('blur', clearInputs);
for (const button of controls) {
  button.onpointerdown = event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    press(button.dataset.key);
  };
  button.onlostpointercapture = () => release(button.dataset.key);
}
const keys = {KeyA:'ArrowLeft', KeyD:'ArrowRight', ArrowUp:'Space', KeyW:'Space'};
window.addEventListener('keydown', event => {
  if (editing || event.altKey || event.metaKey || event.ctrlKey) return;
  const key = keys[event.code] || event.code;
  if (key==='KeyR') {
    if (!event.repeat) restartGame(levelInPlay);
  } else if (['ArrowLeft','ArrowRight','Space'].includes(key)) {
    if (rider.result && key==='Space') return;
    event.preventDefault();
    if (!event.repeat) press(key);
  }
});
window.addEventListener('keyup', event => release(keys[event.code] || event.code));

let lives = 3;
let falls = 0;
function showScore() {
  const hearts = document.getElementById('lives');
  hearts.setAttribute('aria-label', lives + ' lives left');
  Array.from(hearts.children).forEach((heart,i) => heart.classList.toggle('empty',i >= lives));
  const marks = document.getElementById('marks');
  marks.setAttribute('aria-label', falls + ' falls');
  marks.replaceChildren();
  const count = falls ? (falls-1)%10+1 : 0;
  if (falls > count) marks.append('+' + (falls-count));
  for (let i=0; i<count; i++) {
    const stroke = document.createElement('span');
    if (i%5 === 4) stroke.className = 'slash';
    if (i === count-1) stroke.classList.add('fresh');
    marks.append(stroke);
  }
}

let elapsed = 0;
function restartGame(level) {
  if (editing || level !== levelInPlay || rider?.result === 'Finish!') {
    lives = 3;
    falls = 0;
    showScore();
  } else if (!lives) {
    lives = 3;
    showScore();
  }
  levelInPlay = level;
  rider = start(level);
  clearInputs();
  elapsed = 0;
  resultPanel.hidden = true;
  drawGame(0);
}
retryButton.onclick = document.getElementById('restart').onclick = () => restartGame(levelInPlay);

const tick = 1/120;
let previous = performance.now();
function frame(now) {
  const delta = Math.min(0.1,(now-previous)/1000);
  previous = now;
  if (editing) {
    if (held.size || jumpRequested) clearInputs();
  } else if (!rider.result) {
    elapsed += delta;
    while (elapsed >= tick) {
      const direction = Number(held.has('ArrowRight'))-Number(held.has('ArrowLeft'));
      step(rider,direction,jumpRequested,tick);
      jumpRequested = false;
      elapsed -= tick;
    }
    drawGame(now/1000);
    if (rider.result) {
      clearInputs();
      if (rider.result !== 'Finish!') {
        lives--;
        falls++;
        showScore();
        if (!lives) rider.result = 'Game over';
      }
      resultPanel.hidden = false;
      resultPanel.querySelector('h2').textContent = rider.result;
      retryButton.textContent = rider.result==='Finish!' ? 'Play again' : lives ? 'Try again' : 'New run';
      retryButton.focus({preventScroll:true});
    }
  }
  requestAnimationFrame(frame);
}
restartGame(starter);
requestAnimationFrame(frame);
