# Duelo multiplayer (1 contra 1): desenho

Situação: desenho aprovado em 2026-12-30, exceto a seção "Servidor", reescrita depois da escolha da Cloudflare e a confirmar junto com o plano; plano em `docs/superpowers/plans/2026-12-30-duelo-multiplayer.md`. Nada foi implementado.

## Intenção
Dois amigos abrem o Céu de Aço, um manda um link e eles duelam de caça. Decidido pelo dono do projeto: duelo (não cooperativo), WebRTC entre os navegadores, servidor de apresentação (sinalização) na Cloudflare. O desenho foi aprovado em 2026-12-30.

## Objetivos
- Criar sala, mandar o link, entrar e voar, sem conta nem instalação.
- Duelo fluido com até ~150 ms de latência.
- Campanha, voo livre e replay continuam idênticos, mesmo com o servidor fora do ar.

## Fora do escopo
Mais de 2 jogadores, cooperativo, armas de solo, lista pública de salas, ranking, chat, replay do duelo, reconexão no meio da partida e proteção forte contra trapaça.

## Como se joga
1. Menu → **MULTIPLAYER** → **CRIAR SALA**: aparecem o código, o link (`?sala=CODIGO`) e "aguardando adversário". Também dá para digitar um código.
2. Quem abre o link vê "Entrar no duelo" e um botão. O clique é necessário: o navegador só libera o som depois de um gesto.
3. Com os dois conectados e prontos, contagem de 3 s e início já no ar: 18 km de distância, frente a frente, 3.500 m de altitude, trem recolhido. A LANÇA alcança 14 km, então ninguém começa já na mira.
4. Carga igual para os dois: canhão, 2 VESPA, 6 LANÇA, 20 flares.
5. **Toda queda vale 1 ponto para o adversário**: abate, colisão com o terreno, pouso ruim ou sair da área.
6. Quem cai volta em 5 s, a pelo menos 15 km do adversário, com integridade, combustível e armas cheios.
7. Vence quem fizer 5 pontos primeiro. A tela final oferece **REVANCHE** (os dois precisam aceitar) e **MENU**.

O HUD mostra o placar e a latência. O modo de voo é o de quem criou a sala e vale só na partida, sem mudar a preferência salva do convidado.

**Sem pausa:** P/Esc abre um menu com CONTINUAR e SAIR, e H abre a ajuda, mas o avião continua voando. A aba escondida para o jogo; após 3 s sem dados aparece "adversário sem sinal" e, após 15 s, a partida termina por ausência.

## Abordagens consideradas
| Abordagem | Prós | Contras |
|---|---|---|
| **A. Cada um manda no próprio avião (proposta)** | Comando sem atraso; aproveita o voo atual | Confia nos dois navegadores |
| B. Um jogador simula tudo | Uma só verdade | O convidado sente atraso; exige separar o voo do objeto único `P` |
| C. As duas máquinas refazem a mesma simulação, como no replay | Poucos dados | Exige quadros idênticos e espera da rede; hoje a duração do quadro varia |

Vai a A: é um jogo entre amigos, e a resposta do comando importa mais que a blindagem.

## Quem decide o quê
- **Posição:** cada jogador decide a do próprio avião.
- **Canhão:** quem atira detecta o acerto e avisa; o alvo desconta a integridade.
- **Míssil:** quem é alvo simula o míssil verdadeiro, decide acerto ou despiste e avisa. O alarme e os flares atuais funcionam sem atraso. O míssil na tela de quem atirou é só imagem.
- **Morte:** só o próprio jogador declara a sua.
- **Placar e fim:** quem criou a sala conta e envia o resultado. Isso resolve quedas simultâneas: vale a ordem em que ele as registrou.

Cada volta ao combate recebe um número de vida. Acertos de uma vida anterior são ignorados.

## No jogo (`index.html`, continua um arquivo só)
- **Adversário:** entra em `ents` como `kind:'rival'`, `team:1`, `air:true`, `r:22`, `hp:100`. Mira, trava, radar e câmera ALVO o reconhecem, e `updateEnts()` não o pilota. Usa uma cópia do modelo do F-22 com pós-combustor e trem visíveis; superfícies de comando e portas de armas ficam paradas nesta versão.
- **Dano:** em `damage()`, acerto no rival vira mensagem. `kill()` do rival só roda quando ele declara a queda.
- **Mísseis:** o evento de disparo leva posição, direção, velocidade, arma e se havia trava. O míssil recriado precisa de todos os campos que `release()` preenche (`drop`, `spd`, `vel`, `glow`). O lado de quem atirou não causa dano e espera o resultado do alvo.
- **Balas:** os traçantes do rival são marcados como só imagem, senão acertariam o próprio rival ao sair do cano.
- **Início:** função própria, `startDuel()`, reaproveitando a limpeza de `startMission()`. O duelo **não** entra em `MISSIONS`, cujos índices comandam menu, desbloqueio e cargas salvas. Os pontos que leem `MISSIONS[mIndex]` (HUD, pausa, fim, `simFrame()`) recebem um desvio.
- **Queda:** no duelo, `playerDown()` e a saída da área levam à volta ao combate, não a `finish()`.
- **Replay:** `REC` fica nulo e os botões somem.

## Rede
- **Canal rápido** (sem ordem nem reenvio), 30 vezes por segundo: posição, rotação, velocidade, potência, trem, integridade, se está atirando, vida e número de sequência. O rival é mostrado ~100 ms no passado, com interpolação, e extrapolado por até 250 ms se faltarem dados.
- **Canal confiável:** pronto, início, disparo, resultado do míssil, acerto de canhão, flares, queda, volta, placar, revanche e saída.
- As mensagens levam a versão do protocolo; versões diferentes recebem "recarregue a página".
- Tudo que chega é validado: tipo, números finitos e limites. Texto do outro jogador nunca vira HTML.

## Servidor (`worker/`): Cloudflare Worker em JavaScript
Decisão do dono em 2026-12-30: hospedar na Cloudflare e trocar o Go por JavaScript. Workers não rodam Go nativamente; Go em contêiner exigiria plano pago e Docker, e Go em WebAssembly seria frágil.
- O mesmo Worker `ceu-de-aco` entrega os arquivos do jogo e atende `/ws`. Mesma origem: sem endereço para configurar.
- Um Durable Object por sala repassa oferta, resposta e candidatos ICE. No máximo 2 pessoas, código de 6 caracteres sem letras ambíguas, expira em 10 min.
- Recusa outras origens, limita conexões por IP, tamanho (16 KB) e número de mensagens (200 por conexão).
- Lista ICE: `stun.cloudflare.com` sempre; TURN da Cloudflare quando as chaves existirem, com credenciais de 2 h emitidas só quando a sala tem os dois jogadores. Chaves só como segredos do Worker. TURN: 1.000 GB grátis por mês, depois US$ 0,05/GB.
- Depois da conexão, o servidor pode cair sem afetar o duelo.
- Nenhuma dependência nova no jogo nem no Worker; o `wrangler` roda por `npx`.

## Erros que o jogador vê
Servidor fora do ar; sala inexistente ou expirada; sala cheia; conexão direta impossível (com a explicação de que a rede bloqueou); adversário saiu. Todas oferecem voltar ao menu.

## Testes
- `node --test` contra o `wrangler dev`: criar, entrar, sala cheia, expiração, repasse, origem recusada e limites.
- Dois Chromes sem tela com o servidor local: conectar, ver o rival se mover, canhão, míssil, flare, queda, volta, placar, fim, revanche e saída.
- Repetir com atraso e perda simulados nas mensagens.
- Regressão: uma missão e um replay sem divergência, com o servidor desligado.
- Teste manual antes de publicar: duas redes diferentes, uma delas 4G.

## Em aberto (não impede o desenvolvimento local)
Criar a chave TURN no painel da Cloudflare antes de publicar. Sem ela o jogo funciona só com STUN, e parte das redes não conecta.
