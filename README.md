# 🏁 Inventos Kart

Corrida multiplayer em tempo real com as lendas da tecnologia — cada pessoa que
abre o link entra na sala; com **3 pilotos prontos**, a largada abre sozinha.

Câmera atrás do kart na altura do piloto, estilo Super Mario Kart: a pista é
renderizada em perspectiva linha por linha (técnica "Mode 7" do SNES) e os
outros karts são sprites que crescem conforme se aproximam.

## Como rodar

```bash
cd inventos-kart
npm install   # só na primeira vez
npm start     # sobe em http://localhost:3010
```

Pra galera jogar junto na mesma rede, descobre teu IP local
(`ipconfig getifaddr en0`) e manda o link `http://SEU_IP:3010`.

## Multiplayer mundial 🌍

Pra qualquer pessoa do mundo entrar, abre um túnel público (grátis, sem conta):

```bash
cloudflared tunnel --url http://localhost:3010
```

Ele imprime um link `https://…trycloudflare.com` — é só mandar pra galera.
O cliente já conecta via `wss` automaticamente em https. Atenção: o link muda
a cada reinício do túnel, e o Mac precisa ficar ligado com o servidor rodando.

Pra um endereço fixo 24/7, é só fazer deploy em qualquer host Node
(Railway, Render, Fly.io…) — é um `server.js` único com Express + WebSocket.

## Pilotos

| Piloto | Vibe | Perfil |
|---|---|---|
| **Inventor Miguel** | O Belesma Veloz | equilibrado e forte |
| **Steve Trampos** | One more lap… | curvas precisas |
| **Bill Portões** | Abre janelas, fecha curvas | acelera rápido |
| **Elom Foguete** | Modo ludicrous ativado | velocidade máxima, derrapa muito |
| **Marcos Zuca** | Move fast, drift things | arrancada forte |
| **Ada Lovelácia** | A primeira a programar a vitória | equilibrada |
| **Alan Turbina** | Decifra curvas indecifráveis | aceleração e curva |
| **Linus Pinguim** | Kernel de curva aberta | veloz e estável |

## Controles

- **Setas / WASD** — dirigir
- **Espaço ou M** — usar o item que estiver na mão
- No celular aparecem botões de toque na tela
- Botão **🔊** no canto liga/desliga o som

## Sons

Tudo sintetizado ao vivo no WebAudio, estilo desenho animado: buzina de
palhaço no lobby, corneta de festinha na largada, motorzinho que ronca com a
velocidade, "boing" ao pegar item, assobio de turbo, tontura ao pisar na
banana, "bonk" na parede, sininho por volta, fanfarra + torcida na chegada —
e trombone triste pra quem chegar em último 🎺

## Itens (caixas ❓ na pista)

O sorteio é estilo Mario Kart: quem tá atrás tira item melhor.

- 🍌 **Banana** (e **banana tripla ×3**) — solta atrás; quem pisa, roda
- 🍄 **Cogumelo** (e **triplo ×3**) — turbo na hora
- 🌟 **Cogumelo dourado** — turbo contínuo por 5s
- 🟢 **Casco verde** (e **triplo ×3, orbitando de escudo**) — quica nas paredes até 5x; quem encostar nos cascos orbitando sai rodando
- 🔴 **Casco vermelho** — teleguiado: persegue quem tá à frente e dá a PAULADA (pulo + parado)
- 🔵 **Casco azul** — voa por cima de tudo atrás do LÍDER e explode nele
- ⭐ **Estrela** — 6,5s invencível, veloz, kart arco-íris; quem encostar, roda
- ⚡ **Raio** — os outros rodam, ENCOLHEM e ficam lentos; grandão que passar por cima ESMAGA (panqueca + parado)
- 🚀 **Bala** — 3s de piloto automático invencível em alta velocidade
- 👻 **Boo** — invisível pros adversários por 4s
- ❓ **Caixa falsa** — parece caixa de item, explode em quem encostar
- 🦑 **Lula** — espirra tinta na tela dos adversários por 5s

## Pista

Circuito Vale do Silício com zonas: vila (casinhas, barraquinhas, gente
passeando), pasto com bichos, zona futurista (pylons de neon, antena, ovni,
criatura tentacular…), **túnel escuro** com farol e olhinhos vermelhos, e a
zona sombria (lápides, monólito com olho, árvore seca, fantasma 👻).

## Regras

- 3 voltas no Circuito Vale do Silício
- Setas laranjas na pista = turbo grátis
- **Colisão de verdade**: karts não se atravessam — trombou, perdeu velocidade
- Sala única: quem chegar durante uma corrida espera no lobby pra próxima
