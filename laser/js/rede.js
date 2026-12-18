// Takemichi Laser — rede da sala via relay público ntfy.sh (sem servidor nosso).
// Honestidade: é um relay público. O código de 4 letras é a senha da sala;
// quem tiver o código entra. Não envie dados pessoais — só nome de jogo e eventos.
(function (global) {
  "use strict";
  var BASE = "https://ntfy.sh/";

  function Sala(codigo, aoEvento, aoEstado) {
    this.topico = global.TKRegras.topicoDaSala(codigo);
    this.aoEvento = aoEvento; this.aoEstado = aoEstado || function () {};
    this.fonte = null; this.fechada = false;
  }
  Sala.prototype.conectar = function () {
    var self = this;
    try {
      this.fonte = new EventSource(BASE + this.topico + "/sse");
      this.fonte.onopen = function () { self.aoEstado("conectado"); };
      this.fonte.onerror = function () { if (!self.fechada) self.aoEstado("reconectando"); };
      this.fonte.onmessage = function (ev) {
        try {
          var envelope = JSON.parse(ev.data);
          if (envelope.event !== "message" || !envelope.message) return;
          self.aoEvento(JSON.parse(envelope.message));
        } catch (e) { /* mensagem estranha no tópico: ignora */ }
      };
    } catch (e) { this.aoEstado("erro"); }
  };
  Sala.prototype.enviar = function (evento) {
    // Fire-and-forget: evento de jogo é pequeno e repetido por heartbeat/state.
    return fetch(BASE + this.topico, {
      method: "POST", body: JSON.stringify(evento),
      headers: { "Content-Type": "text/plain" }
    }).catch(function () { /* sem rede: o jogo avisa pelo estado da conexão */ });
  };
  Sala.prototype.fechar = function () {
    this.fechada = true;
    if (this.fonte) this.fonte.close();
  };
  global.TKSala = Sala;
})(window);
