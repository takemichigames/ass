// Takemichi Laser — sons nossos, sintetizados via Web Audio (sem arquivos).
(function (global) {
  "use strict";
  var ctx = null;
  function garantir() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch (e) { return null; }
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  function tom(fIni, fFim, dur, tipo, volume) {
    var c = garantir(); if (!c) return;
    var o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.type = tipo || "square";
    o.frequency.setValueAtTime(fIni, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(fFim, 1), t + dur);
    g.gain.setValueAtTime(volume || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur);
  }
  global.TKSons = {
    tiro: function () { tom(1400, 300, 0.18, "sawtooth"); },
    tiroSniper: function () { tom(900, 120, 0.32, "sawtooth", 0.16); },
    acerto: function () { tom(880, 1320, 0.2, "sine"); },
    eliminou: function () { tom(660, 990, 0.15, "sine"); setTimeout(function () { tom(990, 1480, 0.22, "sine"); }, 130); },
    levou: function () { tom(300, 110, 0.25, "square", 0.15); },
    recarregar: function () { tom(440, 660, 0.12, "sine"); },
    semMunicao: function () { tom(180, 90, 0.15, "square"); },
    luneta: function () { tom(520, 780, 0.08, "sine", 0.07); },
    apito: function () { tom(1200, 1200, 0.35, "square", 0.1); }
  };
})(window);
