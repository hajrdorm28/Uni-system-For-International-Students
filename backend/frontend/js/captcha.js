/* Client-side captcha image (SVG) with refresh and audio.
   This is a UI demo only: a real deployment must verify a server-issued captcha (reCAPTCHA, hCaptcha, Turnstile…). */
(function (global) {
  'use strict';
  const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I to avoid confusion
  const NS = 'http://www.w3.org/2000/svg';

  function rnd(n) { const a = new Uint32Array(1); (global.crypto || global.msCrypto).getRandomValues(a); return a[0] % n; }

  function Captcha(imgBox) {
    this.box = imgBox;
    this.code = '';
    this.refresh();
  }
  Captcha.prototype.refresh = function () {
    let code = '';
    for (let i = 0; i < 6; i++) code += CHARS[rnd(CHARS.length)];
    this.code = code;
    const W = 300, H = 64;
    let svg = '<svg xmlns="' + NS + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Captcha">' +
      '<defs><pattern id="dots" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" fill="#c3c8d2"/></pattern></defs>' +
      '<rect width="100%" height="100%" fill="#e9ecf1"/><rect width="100%" height="100%" fill="url(#dots)"/>';
    for (let i = 0; i < 3; i++) {
      const y1 = 10 + rnd(44), y2 = 10 + rnd(44), c = 10 + rnd(44);
      svg += '<path d="M0 ' + y1 + ' Q ' + (80 + rnd(140)) + ' ' + c + ' ' + W + ' ' + y2 + '" stroke="#8d95a5" stroke-width="1.2" fill="none" opacity=".7"/>';
    }
    for (let i = 0; i < 6; i++) {
      const x = 28 + i * 44 + rnd(6), y = 42 + rnd(8) - 4, rot = rnd(30) - 15;
      svg += '<text x="' + x + '" y="' + y + '" font-family="Georgia,serif" font-weight="700" font-size="32" fill="#1c2638" transform="rotate(' + rot + ' ' + x + ' ' + y + ')">' + code[i] + '</text>';
    }
    svg += '</svg>';
    this.box.innerHTML = svg;
  };
  Captcha.prototype.check = function (value) {
    return String(value || '').replace(/\s+/g, '').toUpperCase() === this.code;
  };
  Captcha.prototype.speak = function () {
    if (!('speechSynthesis' in global)) return;
    const u = new SpeechSynthesisUtterance(this.code.split('').join(', '));
    u.rate = .7;
    global.speechSynthesis.cancel(); global.speechSynthesis.speak(u);
  };

  global.Captcha = Captcha;
})(window);
