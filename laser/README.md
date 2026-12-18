# Takemichi Laser

Laser tag com a câmera do celular, estilo partida com amigos — sem ARCore,
roda em celular fraco. Nome, arte, código e sons nossos (Takemichi Games),
sem anúncios. Conceito genérico de laser tag; nada copiado de outro jogo.

## Como jogar com amigos (2–6 jogadores)

1. Cada jogador usa um **marcador de cor viva diferente** no peito: papel,
   camiseta ou colete da cor escolhida na tela inicial.
2. Um jogador toca **CRIAR SALA** e passa o código de 4 letras.
3. Os outros digitam o código e tocam **ENTRAR**. Cada um com uma cor
   diferente (o jogo avisa se repetir) e escolhendo o time (Verde/Amarelo).
4. Antes de começar, **calibrem a cor**: na partida, mire no marcador do
   adversário e toque **CALIBRAR COR** — a luz do ambiente muda a cor que a
   câmera enxerga, e a calibração deixa a detecção justa.
5. O anfitrião toca **COMEÇAR PARTIDA**. Partida de 3 minutos:
   - Mira principal amarela alinhada: quando trava (ponto cheio), o marcador
     adversário está no círculo da mira. **ATIRAR** rápido, dano 20.
   - Segurar **MIRAR** abre a luneta de sniper: zoom 2,6x, fora do círculo
     fica preto total, só luneta e botões. Tiro de sniper: dano 34, recarga
     mais lenta. Soltar volta à visão normal.
   - Vida 100, munição 12 com recarga manual. Eliminado volta em 5 segundos
     (respawn) com vida cheia.
   - Pontos: acerto normal 1, acerto de sniper 2, eliminação +3. Vence o
     time com mais pontos no fim do tempo. Tela de resultado e revanche.
6. **TREINO SOLO**: 60 segundos contra alvo colorido na tela, sem câmera e
   sem rede — para aprender mira e luneta.

Segurança: local conhecido e sem trânsito, andando — sem correr olhando para
a tela. Marcador no peito, nunca mirar no rosto de perto. Não há laser de
verdade: é só a câmera.

## Rede da sala (honestidade)

Sem servidor nosso pago: a sala usa o relay público **ntfy.sh**, com tópico
derivado do código de 4 letras. O código é a senha da sala — quem tiver o
código entra. Só nome de jogo e eventos da partida (entrar, acerto, vida,
placar, fim) passam pelo relay; nada de dados pessoais. Precisa de internet
em todos os celulares. Sem rede, o treino solo funciona offline depois de a
página carregar.

Quem decide o acerto é o celular de quem atirou (ele viu o marcador na
mira); o celular atingido aplica o dano e avisa a sala. É jogo entre amigos:
confiança vale mais que anti-trapaça.

## Como hospedar/testar

A câmera do navegador só libera em **HTTPS** (ou `localhost`). Opções:

- **Teste local**: sirva esta pasta e abra no celular pela rede local só
  funciona com HTTPS; em `localhost` no próprio aparelho também libera.
  Ex.: `python3 -m http.server 8000` nesta pasta e abrir
  `http://localhost:8000` num navegador do aparelho/PC.
- **Para jogar com amigos**: hospede a pasta `jogo/` em qualquer hospedagem
  estática HTTPS (sugestão: o repo `ass`/Vercel do Joao, numa pasta tipo
  `laser/`). **Não publicado ainda** — subir só quando o Joao mandar.
- Todos abrem o mesmo link HTTPS, criam/entram na sala pelo código.

## Estrutura

- `index.html` — telas (início, lobby, partida, resultado) e HUD
- `css/jogo.css` — visual fosco verde/amarelo, luneta escura, botões simétricos
- `js/regras.js` — regras puras testáveis (dano, placar, código, cores)
- `js/rede.js` — sala via relay ntfy.sh
- `js/audio.js` — sons sintetizados (Web Audio)
- `js/app.js` — câmera, detecção alinhada à mira, partida, treino
- `tools/test-regras.js` — testes das regras em Node

## Limites honestos

- Detecção por cor sofre com luz ruim e fundo da mesma cor; calibração ajuda,
  não faz milagre. Marcador grande e cor rara no ambiente = jogo justo.
- Zoom da luneta é digital: amplia pixels, não cria detalhe.
- Relay público pode atrasar ou cair; sem internet, só treino solo.
- iPhone antigo pode limitar câmera/tela cheia no navegador.
