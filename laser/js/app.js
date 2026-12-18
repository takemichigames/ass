// Takemichi Laser — jogo completo (web, sem ARCore).
"use strict";
const R = window.TKRegras, Sons = window.TKSons;
const $ = id => document.getElementById(id);

const estado = {
  meuId: "j" + Math.random().toString(36).slice(2, 9),
  nome: "", time: "A", cor: R.CORES[0].id,
  sala: null, codigo: "", anfitriao: false,
  jogadores: new Map(), fase: "inicio", // inicio|lobby|jogando|fim|treino
  inicioEm: 0, duracao: R.DURACAO_PADRAO,
  municao: R.MUNICAO_MAX, ultimoTiro: 0, luneta: false,
  calibracoes: {}, hitsVistos: new Set(), cameraOk: false,
  treinoPontos: 0, treinoFim: 0, heartbeat: null, relogio: null
};
const eu = () => estado.jogadores.get(estado.meuId);

// ---------- telas / avisos ----------
function mostrarTela(id) {
  document.querySelectorAll(".tela").forEach(t => t.classList.toggle("ativa", t.id === id));
}
function aviso(txt, ms) {
  const m = $("msg"); m.textContent = txt; m.style.display = "block";
  clearTimeout(aviso.t); aviso.t = setTimeout(() => m.style.display = "none", ms || 2400);
}

// ---------- tela cheia (opcional; sair não quebra a partida) ----------
function emTelaCheia() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}
async function alternarTelaCheia() {
  try {
    if (emTelaCheia()) {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
    } else {
      const el = document.documentElement;
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      else { aviso("Este navegador não oferece tela cheia."); return; }
      // Trava paisagem quando o navegador permite (Android/Chrome); sem erro se não der.
      if (screen.orientation && screen.orientation.lock) {
        try { await screen.orientation.lock("landscape"); } catch (e) { /* segue sem travar */ }
      }
    }
  } catch (e) {
    aviso("Não deu para mudar a tela cheia neste navegador.");
  }
  atualizarBotoesTelaCheia();
}
function atualizarBotoesTelaCheia() {
  document.querySelectorAll(".tela-cheia-btn").forEach(b => {
    b.textContent = emTelaCheia() ? "SAIR DA TELA CHEIA" : "TELA CHEIA";
  });
}
document.querySelectorAll(".tela-cheia-btn").forEach(b => {
  b.addEventListener("click", alternarTelaCheia);
});
document.addEventListener("fullscreenchange", atualizarBotoesTelaCheia);
document.addEventListener("webkitfullscreenchange", atualizarBotoesTelaCheia);

// ---------- seleção inicial ----------
R.CORES.forEach((c, i) => {
  const b = document.createElement("button");
  b.className = "cor" + (i === 0 ? " sel" : ""); b.title = c.nome;
  b.style.background = c.hex; b.dataset.cor = c.id;
  b.onclick = () => { estado.cor = c.id;
    document.querySelectorAll("#cores .cor").forEach(x => x.classList.toggle("sel", x === b)); };
  $("cores").appendChild(b);
});
document.querySelectorAll("#times .opcao").forEach(b => {
  b.onclick = () => { estado.time = b.dataset.time;
    document.querySelectorAll("#times .opcao").forEach(x => x.classList.toggle("sel", x === b)); };
});
function lerIdentidade() {
  estado.nome = ($("nome").value || "").trim().slice(0, 14) || "Jogador";
  localStorage.setItem("tklaser-nome", estado.nome);
}
$("nome").value = localStorage.getItem("tklaser-nome") || "";

// ---------- câmera ----------
async function abrirCamera() {
  if (estado.cameraOk) return true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false });
    $("cam").srcObject = stream; estado.cameraOk = true; return true;
  } catch (e) {
    aviso("Câmera não liberada: precisa de HTTPS (ou localhost) e permissão.", 4500);
    return false;
  }
}
function fecharCamera() {
  const s = $("cam").srcObject;
  if (s) s.getTracks().forEach(t => t.stop());
  $("cam").srcObject = null; estado.cameraOk = false;
}

// ---------- detecção alinhada à mira (círculo 68/160, centro exato) ----------
const MIRA_CIRCULO = 68, MIRA_VIEW = 160, ZOOM = 2.6;
const canvas = document.createElement("canvas"); canvas.width = canvas.height = 48;
const ctx = canvas.getContext("2d", { willReadFrequently: true });
function amostraCentro() {
  const v = $("cam"); if (!v.videoWidth) return null;
  const tamMira = Math.min(Math.min(innerWidth, innerHeight) * 0.34, 180);
  const diamPx = tamMira * MIRA_CIRCULO / MIRA_VIEW;
  const escala = Math.max(innerWidth / v.videoWidth, innerHeight / v.videoHeight);
  const lado = Math.min(diamPx / (escala * (estado.luneta ? ZOOM : 1)), v.videoWidth, v.videoHeight);
  ctx.drawImage(v, (v.videoWidth - lado) / 2, (v.videoHeight - lado) / 2, lado, lado, 0, 0, 48, 48);
  return ctx.getImageData(0, 0, 48, 48).data;
}
function pixelsDoCirculo(d) {
  const out = [];
  for (let y = 1; y < 48; y += 2) for (let x = 1; x < 48; x += 2) {
    const dx = x - 23.5, dy = y - 23.5;
    if (dx * dx + dy * dy > 23.5 * 23.5) continue;
    const i = (y * 48 + x) * 4; out.push(d[i], d[i + 1], d[i + 2], 255);
  }
  return out;
}
function rgbDaCor(corId) {
  return estado.calibracoes[corId] || R.corPorId(corId).rgb;
}
// Melhor alvo adversário na mira agora, ou null.
function alvoNaMira() {
  if (estado.fase === "treino") {
    const a = document.querySelector(".alvo-treino"); if (!a) return null;
    const r = a.getBoundingClientRect();
    const dx = (innerWidth / 2 - (r.left + r.width / 2)) / (r.width / 2);
    const dy = (innerHeight / 2 - (r.top + r.height / 2)) / (r.height / 2);
    return (dx * dx + dy * dy <= 1) ? { treino: true, fracao: 1 } : null;
  }
  const d = amostraCentro(); if (!d) return null;
  const pixels = pixelsDoCirculo(d);
  let melhor = null;
  estado.jogadores.forEach(j => {
    if (j.id === estado.meuId || j.time === estado.time || !j.vivo) return;
    const f = R.fracaoCor(pixels, rgbDaCor(j.cor));
    if (f > 0.35 && (!melhor || f > melhor.fracao)) melhor = { jogador: j, fracao: f };
  });
  return melhor;
}
setInterval(() => {
  if (estado.fase !== "jogando" && estado.fase !== "treino") return;
  $("mira").classList.toggle("lock", !!alvoNaMira());
}, 160);
function calibrar() {
  const d = amostraCentro();
  if (!d) { aviso("Calibração é com a câmera aberta, mirando no marcador."); return; }
  const pixels = pixelsDoCirculo(d);
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < pixels.length; i += 4) { r += pixels[i]; g += pixels[i + 1]; b += pixels[i + 2]; n++; }
  const media = [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
  // Associa à cor adversária mais próxima (ou à primeira, no treino).
  let alvo = null, menor = 1e18;
  const candidatas = estado.fase === "treino" ? R.CORES
    : [...estado.jogadores.values()].filter(j => j.time !== estado.time).map(j => R.corPorId(j.cor));
  (candidatas.length ? candidatas : R.CORES).forEach(c => {
    const dist = (media[0] - c.rgb[0]) ** 2 + (media[1] - c.rgb[1]) ** 2 + (media[2] - c.rgb[2]) ** 2;
    if (dist < menor) { menor = dist; alvo = c; }
  });
  estado.calibracoes[alvo.id] = media;
  aviso("Cor " + alvo.nome + " calibrada. Agora mira e atira!");
  Sons.recarregar();
}

// ---------- rede / sala ----------
function enviar(ev) { if (estado.sala) estado.sala.enviar(Object.assign({ de: estado.meuId }, ev)); }
function snapshotMeu() { return Object.assign({}, eu()); }
function entrarNaSala(codigo, anfitriao) {
  estado.codigo = codigo; estado.anfitriao = anfitriao; estado.fase = "lobby";
  estado.jogadores.clear(); estado.hitsVistos.clear();
  estado.jogadores.set(estado.meuId, R.novoJogador(estado.meuId, estado.nome, estado.time, estado.cor));
  $("lobby-codigo").textContent = codigo;
  mostrarTela("tela-lobby"); renderLobby();
  estado.sala = new window.TKSala(codigo, aoEvento, est => {
    $("lobby-estado").textContent = est === "conectado"
      ? "Conectado. Esperando os amigos entrarem com o código " + codigo + "."
      : "Reconectando à sala… (confere a internet)";
  });
  estado.sala.conectar();
  setTimeout(() => enviar({ t: "join", jogador: snapshotMeu() }), 600);
  clearInterval(estado.heartbeat);
  estado.heartbeat = setInterval(() => {
    if (estado.fase === "lobby" || estado.fase === "jogando")
      enviar({ t: "state", jogador: snapshotMeu() });
  }, 4000);
}
function sairDaSala() {
  enviar({ t: "leave" });
  if (estado.sala) estado.sala.fechar();
  estado.sala = null; clearInterval(estado.heartbeat); clearInterval(estado.relogio);
  estado.fase = "inicio"; document.body.classList.remove("jogando", "luneta");
  fecharCamera(); mostrarTela("tela-inicio");
}
function aoEvento(ev) {
  if (!ev || ev.de === estado.meuId) return;
  if (ev.t === "join" || ev.t === "state") {
    if (ev.jogador && ev.jogador.id) {
      if (!estado.jogadores.has(ev.jogador.id) && estado.jogadores.size >= R.MAX_JOGADORES) return;
      estado.jogadores.set(ev.jogador.id, ev.jogador);
      if (ev.t === "join") { enviar({ t: "state", jogador: snapshotMeu() }); Sons.recarregar(); }
      renderLobby(); renderHud();
    }
  } else if (ev.t === "leave") {
    estado.jogadores.delete(ev.de); renderLobby(); renderHud();
  } else if (ev.t === "start") {
    comecarPartida(ev.inicioEm, ev.duracao);
  } else if (ev.t === "hit") {
    if (ev.alvo !== estado.meuId || estado.hitsVistos.has(ev.hitId)) return;
    estado.hitsVistos.add(ev.hitId);
    const me = eu(); if (!me || !me.vivo || estado.fase !== "jogando") return;
    me.vida = Math.max(0, me.vida - ev.dano);
    Sons.levou(); if (navigator.vibrate) navigator.vibrate(160);
    $("dano-flash").style.opacity = 1;
    setTimeout(() => $("dano-flash").style.opacity = 0, 220);
    if (me.vida <= 0) {
      me.vivo = false; me.mortes += 1; me.respawnEm = Date.now() + 5000;
      aviso("Você foi eliminado por " + (ev.nomeAtirador || "um adversário") + "!");
    } else aviso("Atingido! Vida: " + me.vida);
    enviar({ t: "state", jogador: snapshotMeu() }); renderHud();
  } else if (ev.t === "end") {
    terminarPartida();
  }
}
function renderLobby() {
  const ul = $("lista-jogadores"); ul.innerHTML = "";
  const coresUsadas = {};
  estado.jogadores.forEach(j => {
    coresUsadas[j.cor] = (coresUsadas[j.cor] || 0) + 1;
    const li = document.createElement("li");
    li.innerHTML = '<span class="ponto-cor" style="background:' + R.corPorId(j.cor).hex + '"></span>' +
      escapeHtml(j.nome) + (j.id === estado.meuId ? " (você)" : "") +
      '<span class="tag-time">' + (j.time === "A" ? "TIME VERDE" : "TIME AMARELO") + " · " +
      R.corPorId(j.cor).nome + "</span>";
    ul.appendChild(li);
  });
  const duplicada = Object.values(coresUsadas).some(n => n > 1);
  const btn = $("comecar");
  btn.disabled = !estado.anfitriao || estado.jogadores.size < 2 || duplicada;
  btn.textContent = !estado.anfitriao ? "ESPERANDO O ANFITRIÃO COMEÇAR"
    : duplicada ? "CORES REPETIDAS — CADA UM COM UMA COR"
    : estado.jogadores.size < 2 ? "ESPERANDO AMIGOS (MÍN. 2)" : "COMEÇAR PARTIDA";
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// ---------- partida ----------
function resetarJogadores() {
  estado.jogadores.forEach(j => {
    j.vida = R.VIDA_MAX; j.pontos = 0; j.acertos = 0; j.eliminacoes = 0;
    j.mortes = 0; j.vivo = true; j.respawnEm = 0;
  });
  estado.municao = R.MUNICAO_MAX; estado.hitsVistos.clear();
}
async function comecarPartida(inicioEm, duracao) {
  if (!(await abrirCamera())) return;
  resetarJogadores();
  estado.fase = "jogando"; estado.inicioEm = inicioEm || Date.now();
  estado.duracao = duracao || R.DURACAO_PADRAO;
  document.body.classList.add("jogando");
  mostrarTela(""); renderHud(); Sons.apito();
  aviso("Partida valendo! Mira no marcador do adversário.");
  clearInterval(estado.relogio);
  estado.relogio = setInterval(tick, 250); tick();
}
function tick() {
  const agora = Date.now();
  const me = eu();
  if (estado.fase === "treino") {
    const resta = Math.max(0, Math.ceil((estado.treinoFim - agora) / 1000));
    $("hud-tempo").textContent = fmtTempo(resta);
    if (resta <= 0) terminarTreino();
    return;
  }
  if (estado.fase !== "jogando") return;
  if (me && R.renascerSePreciso(me, agora)) {
    aviso("Você voltou! Vida cheia."); enviar({ t: "state", jogador: snapshotMeu() });
  }
  const resta = estado.duracao - Math.floor((agora - estado.inicioEm) / 1000);
  $("hud-tempo").textContent = fmtTempo(Math.max(0, resta));
  const morto = me && !me.vivo;
  $("respawn").style.display = morto ? "flex" : "none";
  if (morto) $("respawn-n").textContent = Math.max(0, Math.ceil((me.respawnEm - agora) / 1000));
  renderHud();
  if (resta <= 0) { if (estado.anfitriao) enviar({ t: "end" }); terminarPartida(); }
}
function fmtTempo(s) { return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
function renderHud() {
  const lista = [...estado.jogadores.values()];
  const p = R.placarTimes(lista);
  $("pts-a").textContent = estado.fase === "treino" ? estado.treinoPontos : p.A;
  $("pts-b").textContent = estado.fase === "treino" ? 0 : p.B;
  const me = eu();
  if (me) { $("vida-n").textContent = me.vida; $("vida").style.width = me.vida + "%";
    $("vida").style.background = me.vida > 34 ? "#1FA855" : "#e62117"; }
  $("municao").firstChild.textContent = estado.municao;
  $("hud-jogadores").innerHTML = lista.map(j =>
    '<div class="' + (j.vivo ? "" : "morto") + '"><span style="color:' + R.corPorId(j.cor).hex + '">●</span> ' +
    escapeHtml(j.nome) + " · " + j.vida + "♥ · " + j.pontos + " pts</div>").join("");
}
function terminarPartida() {
  if (estado.fase !== "jogando") return;
  estado.fase = "fim"; clearInterval(estado.relogio);
  document.body.classList.remove("jogando", "luneta"); estado.luneta = false;
  Sons.apito();
  const lista = [...estado.jogadores.values()].sort((a, b) => b.pontos - a.pontos);
  const v = R.vencedor(lista);
  $("resultado-titulo").textContent = v ? ("TIME " + (v === "A" ? "VERDE" : "AMARELO") + " VENCEU!") : "EMPATE!";
  const p = R.placarTimes(lista);
  $("resultado-sub").textContent = "Verde " + p.A + " x " + p.B + " Amarelo";
  $("resultado-lista").innerHTML = "<tr><th>Jogador</th><th>Pontos</th><th>Acertos</th><th>Eliminações</th><th>Mortes</th></tr>" +
    lista.map(j => "<tr><td>" + escapeHtml(j.nome) + "</td><td>" + j.pontos + "</td><td>" +
      j.acertos + "</td><td>" + j.eliminacoes + "</td><td>" + j.mortes + "</td></tr>").join("");
  mostrarTela("tela-resultado");
}

// ---------- treino solo ----------
function comecarTreino() {
  lerIdentidade();
  estado.fase = "treino"; estado.treinoPontos = 0; estado.municao = R.MUNICAO_MAX;
  estado.treinoFim = Date.now() + 60000;
  estado.jogadores.clear();
  estado.jogadores.set(estado.meuId, R.novoJogador(estado.meuId, estado.nome, estado.time, estado.cor));
  const treino = $("treino"); treino.innerHTML = ""; treino.style.display = "block";
  const alvo = document.createElement("div");
  alvo.className = "alvo-treino";
  alvo.style.background = R.corPorId(estado.cor === "lima" ? "rosa" : "lima").hex;
  treino.appendChild(alvo); moverAlvoTreino();
  document.body.classList.add("jogando"); mostrarTela(""); renderHud();
  aviso("Treino de 60s: mira no alvo colorido. Segura MIRAR para a luneta!");
  clearInterval(estado.relogio); estado.relogio = setInterval(tick, 250); tick();
}
function moverAlvoTreino() {
  const a = document.querySelector(".alvo-treino"); if (!a) return;
  a.style.left = (20 + Math.random() * 60) + "%";
  a.style.top = (28 + Math.random() * 44) + "%";
}
function terminarTreino() {
  estado.fase = "fim"; clearInterval(estado.relogio);
  document.body.classList.remove("jogando", "luneta"); estado.luneta = false;
  $("treino").style.display = "none"; Sons.apito();
  $("resultado-titulo").textContent = "TREINO CONCLUÍDO";
  $("resultado-sub").textContent = "Você fez " + estado.treinoPontos + " pontos em 60 segundos.";
  $("resultado-lista").innerHTML = "";
  mostrarTela("tela-resultado");
}

// ---------- tiro / luneta ----------
function atirar() {
  if (estado.fase !== "jogando" && estado.fase !== "treino") return;
  const me = eu(); if (me && !me.vivo) { aviso("Eliminado — espera voltar."); return; }
  const agora = performance.now();
  const espera = estado.luneta ? R.ESPERA_SNIPER : R.ESPERA_NORMAL;
  if (agora - estado.ultimoTiro < espera) { aviso(estado.luneta ? "Recarregando a luneta…" : "Calma, recarregando…"); return; }
  if (estado.municao <= 0) { aviso("Sem munição — recarrega!"); Sons.semMunicao(); return; }
  estado.ultimoTiro = agora; estado.municao--;
  if (estado.luneta) Sons.tiroSniper(); else Sons.tiro();
  if (navigator.vibrate) navigator.vibrate(40);
  const alvo = alvoNaMira();
  if (alvo && alvo.treino) {
    estado.treinoPontos += estado.luneta ? 2 : 1;
    aviso((estado.luneta ? "ACERTO DE SNIPER! +" : "ACERTOU! +") + (estado.luneta ? 2 : 1));
    Sons.acerto(); moverAlvoTreino();
  } else if (alvo && alvo.jogador) {
    const resultado = R.aplicarAcerto(me, alvo.jogador, estado.luneta, Date.now());
    if (resultado.ok) {
      enviar({ t: "hit", hitId: estado.meuId + "-" + agora, alvo: alvo.jogador.id,
        dano: resultado.dano, sniper: estado.luneta, nomeAtirador: estado.nome });
      enviar({ t: "state", jogador: snapshotMeu() });
      if (resultado.eliminou) { Sons.eliminou(); aviso("ELIMINOU " + alvo.jogador.nome + "! 🎯"); }
      else { Sons.acerto(); aviso("ACERTOU " + alvo.jogador.nome + "! -" + resultado.dano + " de vida"); }
      if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
    }
  } else aviso("Errou — mira no marcador até travar em amarelo.");
  renderHud();
}
const btnMirar = $("mirar");
function abrirLuneta(e) { if (e) e.preventDefault(); estado.luneta = true;
  document.body.classList.add("luneta"); btnMirar.classList.add("segurando"); Sons.luneta(); }
function fecharLuneta() { estado.luneta = false;
  document.body.classList.remove("luneta"); btnMirar.classList.remove("segurando"); }
btnMirar.addEventListener("pointerdown", abrirLuneta);
addEventListener("pointerup", fecharLuneta);
addEventListener("pointercancel", fecharLuneta);
addEventListener("keydown", e => {
  if (e.code === "ShiftLeft" || e.code === "KeyM") abrirLuneta(e);
  if (e.code === "Space") { e.preventDefault(); atirar(); }
});
addEventListener("keyup", e => { if (e.code === "ShiftLeft" || e.code === "KeyM") fecharLuneta(); });
$("atirar").onclick = atirar;
$("calibrar").onclick = calibrar;
$("recarregar").onclick = () => { estado.municao = R.MUNICAO_MAX; Sons.recarregar();
  aviso("Recarregado: " + R.MUNICAO_MAX + " tiros."); renderHud(); };
$("sair").onclick = () => { if (estado.fase === "treino") terminarTreino(); else sairDaSala(); };

// ---------- botões de sala ----------
$("criar-sala").onclick = async () => {
  lerIdentidade();
  if (!(await abrirCamera())) return;
  entrarNaSala(R.gerarCodigo(), true);
};
$("entrar-sala").onclick = async () => {
  lerIdentidade();
  const cod = ($("codigo").value || "").trim().toUpperCase();
  if (!R.codigoValido(cod)) { aviso("Código inválido: são 4 letras da sala."); return; }
  if (!(await abrirCamera())) return;
  entrarNaSala(cod, false);
};
$("treino-btn").onclick = comecarTreino;
$("comecar").onclick = () => {
  const inicioEm = Date.now() + 1500;
  enviar({ t: "start", inicioEm, duracao: R.DURACAO_PADRAO });
  comecarPartida(inicioEm, R.DURACAO_PADRAO);
};
$("sair-lobby").onclick = sairDaSala;
$("revanche").onclick = () => {
  if (estado.sala) {
    const inicioEm = Date.now() + 1500;
    enviar({ t: "start", inicioEm, duracao: R.DURACAO_PADRAO });
    comecarPartida(inicioEm, R.DURACAO_PADRAO);
  } else comecarTreino();
};
$("voltar-inicio").onclick = sairDaSala;
addEventListener("beforeunload", () => enviar({ t: "leave" }));
