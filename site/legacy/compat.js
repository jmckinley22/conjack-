// These pages load this file only in Internet Explorer's standards mode.
(function () {
  'use strict';
  var slice = Array.prototype.slice;
  Array.from = Array.from || function (list) { return slice.call(list); };
  Array.prototype.at = Array.prototype.at || function (i) { return this[i < 0 ? this.length+i : i]; };
  Array.prototype.includes = Array.prototype.includes || function (item) { return this.indexOf(item) !== -1; };
  Array.prototype.findIndex = Array.prototype.findIndex || function (test) {
    for (var i = 0; i < this.length; i++) if (test(this[i],i,this)) return i;
    return -1;
  };
  Array.prototype.find = Array.prototype.find || function (test) {
    var i = this.findIndex(test);
    if (i >= 0) return this[i];
  };
  Number.isInteger = Number.isInteger || function (n) { return typeof n === 'number' && isFinite(n) && n === Math.floor(n); };
  Math.sign = Math.sign || function (n) { return n > 0 ? 1 : n < 0 ? -1 : n; };
  Math.hypot = Math.hypot || function (x,y) { return Math.sqrt(x*x+y*y); };
  window.structuredClone = window.structuredClone || function (course) {
    return JSON.parse(JSON.stringify(course));
  };
  Element.prototype.append = Element.prototype.append || function (item) {
    this.appendChild(typeof item === 'string' ? document.createTextNode(item) : item);
  };
  Element.prototype.replaceChildren = Element.prototype.replaceChildren || function () {
    while (this.firstChild) this.removeChild(this.firstChild);
    for (var i=0; i<arguments.length; i++) this.appendChild(arguments[i]);
  };
  // IE uses numeric key codes for the games' keyboard controls.
  var codes = {27:'Escape',32:'Space',37:'ArrowLeft',38:'ArrowUp',39:'ArrowRight',
    65:'KeyA',68:'KeyD',82:'KeyR',87:'KeyW'};
  function addCode(event) {
    if (!event.code) Object.defineProperty(event,'code',{value:codes[event.keyCode]});
  }
  window.addEventListener('keydown',addCode,true);
  window.addEventListener('keyup',addCode,true);

  var pen = window.CanvasRenderingContext2D.prototype;
  pen.roundRect = pen.roundRect || pen.rect;
  pen.ellipse = pen.ellipse || function (x,y,a,b,rotation,start,end) {
    this.save();
    this.translate(x,y);
    this.rotate(rotation);
    this.scale(a,b);
    this.arc(0,0,1,start,end);
    this.restore();
  };
}());
