// Takemichi Laser — regras puras (sem DOM), testáveis em Node e no navegador.
(function (global) {
  "use strict";

  var CORES = [
    { id: "lima", nome: "Verde-limão", rgb: [57, 255, 20], hex: "#39ff14" },
    { id: "rosa", nome: "Rosa-choque", rgb: [255, 0, 170], hex: "#ff00aa" },
    { id: "laranja", nome: "Laranja", rgb: [255, 122, 0], hex: "#ff7a00" },
    { id: "azul", nome: "Azul-vivo", rgb: [0, 140, 255], hex: "#008cff" },
    { id: "amarelo", nome: "Amarelo", rgb: [255, 196, 0], hex: "#ffc400" },
    { id: "roxo", nome: "Roxo", rgb: [150, 60, 255], hex: "#963cff" }
  ];
  var DANO_NORMAL = 20, DANO_SNIPER = 34;
  var ESPERA_NORMAL = 350, ESPERA_SNIPER = 1200; // ms entre tiros
  var MUNICAO_MAX = 12, VIDA_MAX = 100, DURACAO_PADRAO = 180; // segundos
  var MAX_JOGADORES = 6;

  function gerarCodigo(rand) {
    var letras = "ABCDEFGHJKMNPQRSTUVWXYZ"; // sem I, L, O (confundem)
    var r = rand || Math.random, cod = "";
    for (var i = 0; i < 4; i++) cod += letras[Math.floor(r() * letras.length)];
    return cod;
  }
  function codigoValido(cod) {
    return typeof cod === "string" && /^[A-HJ-KM-NP-Z]{4}$/.test(cod.toUpperCase());
  }
  // Tópico do relay derivado do código (o código é a senha da sala; o tópico
  // não expõe o código em texto puro para quem só olha a URL).
  function topicoDaSala(cod) {
    var s = "takemichi-laser:" + String(cod).toUpperCase(), h1 = 0x811c9dc5, h2 = 0x01000193;
    for (var i = 0; i < s.length; i++) {
      h1 = Math.imul(h1 ^ s.charCodeAt(i), 0x01000193) >>> 0;
      h2 = Math.imul(h2 + s.charCodeAt(i), 0x85ebca6b) >>> 0;
    }
    return "tklaser-" + h1.toString(16) + h2.toString(16);
  }
  function novoJogador(id, nome, time, corId) {
    return { id: id, nome: nome || "Jogador", time: time === "B" ? "B" : "A",
      cor: corId, vida: VIDA_MAX, pontos: 0, acertos: 0, eliminacoes: 0,
      mortes: 0, vivo: true, respawnEm: 0 };
  }
  // Aplica um acerto. Retorna {ok, eliminou} sem mutar além do necessário.
  function aplicarAcerto(atirador, alvo, sniper, agora) {
    if (!atirador || !alvo || atirador.id === alvo.id) return { ok: false, motivo: "invalido" };
    if (atirador.time === alvo.time) return { ok: false, motivo: "mesmo-time" };
    if (!alvo.vivo) return { ok: false, motivo: "alvo-morto" };
    var dano = sniper ? DANO_SNIPER : DANO_NORMAL;
    alvo.vida = Math.max(0, alvo.vida - dano);
    atirador.acertos += 1;
    atirador.pontos += sniper ? 2 : 1;
    var eliminou = alvo.vida <= 0;
    if (eliminou) {
      alvo.vivo = false; alvo.mortes += 1;
      alvo.respawnEm = (agora || Date.now()) + 5000;
      atirador.eliminacoes += 1; atirador.pontos += 3;
    }
    return { ok: true, dano: dano, eliminou: eliminou };
  }
  function renascerSePreciso(jogador, agora) {
    if (!jogador.vivo && agora >= jogador.respawnEm) {
      jogador.vivo = true; jogador.vida = VIDA_MAX; return true;
    }
    return false;
  }
  function placarTimes(jogadores) {
    var p = { A: 0, B: 0 };
    jogadores.forEach(function (j) { p[j.time] += j.pontos; });
    return p;
  }
  function vencedor(jogadores) {
    var p = placarTimes(jogadores);
    if (p.A === p.B) return null;
    return p.A > p.B ? "A" : "B";
  }
  function corPorId(id) {
    for (var i = 0; i < CORES.length; i++) if (CORES[i].id === id) return CORES[i];
    return CORES[0];
  }
  // Fração de pixels perto da cor alvo (distância RGB), usada na detecção.
  function fracaoCor(pixels, rgbAlvo, tolerancia) {
    var tol = tolerancia || 130, bons = 0, total = 0;
    for (var i = 0; i + 2 < pixels.length; i += 4) {
      var dr = pixels[i] - rgbAlvo[0], dg = pixels[i + 1] - rgbAlvo[1], db = pixels[i + 2] - rgbAlvo[2];
      if (dr * dr + dg * dg + db * db < tol * tol) bons++;
      total++;
    }
    return total ? bons / total : 0;
  }

  var api = { CORES: CORES, DANO_NORMAL: DANO_NORMAL, DANO_SNIPER: DANO_SNIPER,
    ESPERA_NORMAL: ESPERA_NORMAL, ESPERA_SNIPER: ESPERA_SNIPER,
    MUNICAO_MAX: MUNICAO_MAX, VIDA_MAX: VIDA_MAX, DURACAO_PADRAO: DURACAO_PADRAO,
    MAX_JOGADORES: MAX_JOGADORES, gerarCodigo: gerarCodigo, codigoValido: codigoValido,
    topicoDaSala: topicoDaSala, novoJogador: novoJogador, aplicarAcerto: aplicarAcerto,
    renascerSePreciso: renascerSePreciso, placarTimes: placarTimes, vencedor: vencedor,
    corPorId: corPorId, fracaoCor: fracaoCor };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.TKRegras = api;
})(typeof window !== "undefined" ? window : globalThis);
