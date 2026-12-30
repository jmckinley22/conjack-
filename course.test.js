const test = require('node:test');
const assert = require('node:assert/strict');
const {start, step, starter} = require('./site/course.js');

test('the easy course is winnable with short rests and jumps', () => {
  const player = start(starter);
  for (let i=0; i<2400 && !player.result; i++) {
    const roof = player.roofs.find(r => player.x >= r.left && player.x <= r.right);
    const jump = player.grounded && roof && roof.right - player.x < 25;
    step(player, player.lean > 0.76 ? 0 : 1, jump, 1/120);
  }
  assert.equal(player.result, 'Finish!');
});

test('holding right leads to a fall, then simulation stops', () => {
  const player = start(starter);
  for (let i=0; i<400; i++) step(player,1,false,1/120);
  assert.equal(player.result,'Missed the roof');
  const snapshot = structuredClone(player);
  step(player,-1,true,1/120);
  assert.deepEqual(player,snapshot);
});

test('turning assist off makes sustained leaning tip the rider', () => {
  const player = start({roofs:[[340,0,0],[180,0,40]], assist:0});
  for (let i=0; i<150; i++) step(player,1,false,1/120);
  assert.ok(player.fall);
  assert.equal(player.result,'');
  for (let i=0; i<100; i++) step(player,0,false,1/120);
  assert.equal(player.fall.y+21,player.roofs[0].top);
  assert.equal(player.result,'Lost balance');
});
