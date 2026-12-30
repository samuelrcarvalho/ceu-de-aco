# Duelo multiplayer: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** duelo 1 contra 1 por link, no navegador, com placar até 5.

**Architecture:** cada jogador simula o próprio avião e o adversário é um item de `ents` movido pela rede. Um Worker com um Durable Object por sala só apresenta os navegadores; depois tudo passa por dois canais WebRTC. O código do duelo fica num bloco próprio do `index.html`, com desvios pequenos no resto.

**Tech Stack:** JavaScript puro, Three.js r128, WebRTC, Cloudflare Workers + Durable Objects, `node --test`, Chrome sem tela via DevTools.

**Spec:** `docs/superpowers/specs/2026-12-30-duelo-multiplayer-design.md`

## Global Constraints
- O jogo continua num arquivo só (`index.html`); textos e comentários em pt-BR; unidades em m e m/s; frente = −Z.
- Nenhuma dependência nova. Wrangler por `npx wrangler@4`, versão 4.36 ou maior.
- Campanha, voo livre e replay idênticos aos atuais, mesmo sem servidor.
- Sorteio que muda a simulação usa `grnd()`; efeito visual pode usar `Math.random()`.
- Dado da rede é validado antes do uso e nunca entra em `innerHTML`.
- Nenhum segredo no repositório. **Commit, push e publicação só com autorização do dono**; sem ela, pular os passos "Commit".
- Valores: 18 km e 3.500 m na largada; contagem 3 s; volta em 5 s a ≥15 km; 5 pontos; 2 VESPA, 6 LANÇA, 480 tiros, 20 flares; 30 estados/s; atraso visual 100 ms; extrapolação ≤250 ms; "sem sinal" 3 s; ausência 15 s; conexão desiste em 20 s.

## Review Focus
1. **Queda dos dois quase juntos em 4 a 4:** um só resultado, igual nas duas telas (Tarefa 6).
2. **Míssil ou bala de uma vida anterior chegando depois da volta:** não causa dano (Tarefa 5).
3. **Ajuda ou menu abertos no meio do duelo:** o avião segue voando e mandando estado (Tarefa 3).
4. **Sair do duelo e abrir uma missão:** modo de voo, carga, pausa e replay voltam ao normal (Tarefa 7).
5. **Link com código minúsculo, inválido ou de sala já usada:** mensagem clara e volta ao menu (Tarefas 1 e 2).

## Arquivos
| Arquivo | Papel |
|---|---|
| `worker/index.js` | Rota `/ws` e classe `Sala` |
| `worker/wrangler.jsonc`, `worker/montar.sh` | Configuração e montagem de `worker/dist/` |
| `index.html` | Bloco `/* ---------- duelo ---------- */` antes de `simFrame()`, mais desvios |
| `tests/duelo/util.mjs` | Sobe `wrangler dev` e Chrome, abre abas |
| `tests/duelo/*.test.mjs` | Testes de servidor, rede, combate, partida e regressão |
| `.gitignore` | `worker/dist/`, `.wrangler/`, `.dev.vars*` |

---

### Task 1: Servidor de salas

**Files:** Create `worker/index.js`, `worker/wrangler.jsonc`, `worker/montar.sh`, `.gitignore`, `tests/duelo/util.mjs`, `tests/duelo/servidor.test.mjs`

**Interfaces — Produces:**
- `GET /ws?criar=1` e `GET /ws?sala=CODIGO`, ambos WebSocket com JSON.
- Servidor → cliente: `{t:'sala',codigo}`; `{t:'par',papel:'anfitriao'|'convidado',ice:[...]}`, enviado aos dois; `{t:'saiu'}`; `{t:'erro',c:'inexistente'|'cheia'|'expirada'}` seguido de fechamento.
- Repassados sem alteração ao outro lado: `{t:'oferta',sdp}`, `{t:'resposta',sdp}`, `{t:'ice',c}`.
- `util.mjs`: `subirServidor({porta,vars}) → {url,parar()}`; `cliente(url,{origem}) → {envia(o),proxima(t),fechado,fecha()}`.

- [ ] **Step 1: Configuração.** `wrangler.jsonc`:

```jsonc
{
  "name": "ceu-de-aco",
  "main": "index.js",
  "compatibility_date": "2026-12-17",
  "assets": {"directory": "./dist", "binding": "ASSETS", "not_found_handling": "404-page", "run_worker_first": ["/ws"]},
  "routes": [{"pattern": "raptor.tomzin.com.br", "custom_domain": true}],
  "workers_dev": false,
  "durable_objects": {"bindings": [{"name": "SALA", "class_name": "Sala"}]},
  "migrations": [{"tag": "v1", "new_sqlite_classes": ["Sala"]}],
  "ratelimits": [{"name": "LIMITE", "namespace_id": "4101", "simple": {"limit": 20, "period": 60}}],
  "vars": {"SALA_TTL_MS": "600000", "LIMITE_ATIVO": "1"}
}
```

`montar.sh` recria `worker/dist/` com `index.html`, `f22/`, `gbu32/` e um `404.html` simples, e só apaga essa pasta.

- [ ] **Step 2: Testes que falham** em `servidor.test.mjs`, com `LIMITE_ATIVO:0` exceto no teste de limite:
  - `criar devolve código`: casa com `/^[A-HJ-NP-Z2-9]{6}$/`.
  - `entrar junta os dois`: cada um recebe `par` com o papel certo; `ice[0].urls` contém `stun:stun.cloudflare.com:3478`.
  - `código minúsculo entra`; `código inexistente` e `código "<b>"` → erro `inexistente`; `terceiro` → erro `cheia`.
  - `repassa oferta, resposta e ice` só ao outro lado, idênticos.
  - `tipo desconhecido`, `JSON inválido` e `mensagem de 16.385 bytes` → fechamento 1008.
  - `201ª mensagem` → fechamento 1008.
  - `expira`: com `SALA_TTL_MS:1500`, o anfitrião recebe erro `expirada` e o código deixa de existir.
  - `saída do anfitrião` → convidado recebe `saiu`, código deixa de existir.
  - `origem https://exemplo.com` → 403; `GET /ws` sem upgrade → 426; `limite por IP`: a 40ª conexão seguida recebe 429.
  - `GET /` devolve o jogo; `GET /nao-existe` devolve 404.

- [ ] **Step 3: Rodar.** `node --test tests/duelo/servidor.test.mjs`. Esperado: falha por falta de `worker/index.js`.

- [ ] **Step 4: Implementar.** `export default {fetch(req,env)}` e `export class Sala extends DurableObject`, com `fetch`, `webSocketMessage`, `webSocketClose`, `alarm` e a função `iceServers(env)`.
  - Tudo que não é `/ws` vai para `env.ASSETS.fetch(req)`.
  - O host do `Origin` tem de ser igual ao cabeçalho `Host`. Não comparar com `req.url`: no `wrangler dev`, com `routes` definido, ela pode trazer o domínio de produção. Conferir os três valores no primeiro teste. Limite por `CF-Connecting-IP`.
  - Criar: sorteia o código com `crypto.getRandomValues`, chama `env.SALA.getByName(codigo)` e repete até 5 vezes se a sala já estiver em uso.
  - Usa a API com hibernação (`ctx.acceptWebSocket(ws,[papel])`), contador de mensagens em `serializeAttachment` e `ctx.storage.setAlarm`. Nada de estado só na memória do objeto. Entrada do segundo jogador cancela o alarme.
  - Erros de sala são enviados depois de aceitar o WebSocket: o navegador não lê o status HTTP de uma conexão recusada.
  - `iceServers`: sem `TURN_KEY_ID` e `TURN_KEY_API_TOKEN`, só STUN. Com elas, `POST https://rtc.live.cloudflare.com/v1/turn/keys/$TURN_KEY_ID/credentials/generate-ice-servers`, `Authorization: Bearer`, corpo `{"ttl":7200}`; resposta 201 com `{iceServers:[...]}`. Falha ou demora acima de 3 s → só STUN. Com a variável `ICE_VAZIO:1` (só testes), devolve `[]`.

- [ ] **Step 5: Rodar de novo.** Esperado: todos passam.
- [ ] **Step 6: Commit** `Servidor de salas do duelo (Worker + Durable Object)`

### Task 2: Conexão e telas de entrada

**Files:** Modify `index.html` (`menu()`, clique de `card`, bloco novo); Create `tests/duelo/base.test.mjs`, `tests/duelo/conexao.test.mjs`; estender `util.mjs`

**Interfaces**
- Consumes: mensagens da Tarefa 1.
- Produces:
  - `D={on:false,fase:'fora',papel:null,vida:0,placar:{anfitriao:0,convidado:0},rival:null,arcSalvo:null,rtt:0}`; fases `fora|conectando|contagem|voo|caido|fim`.
  - `NET.conectar(codigo|null)`, `NET.rapido(msg)`, `NET.certo(msg)`, `NET.fechar()`. Mensagens válidas chegam a `duelMsg(m)`.
  - `valida(m) → boolean`, `agora() → segundos` (substituível nos testes), `duelSair(motivo)`.
  - `window.__duel={D,NET,duelMsg,valida,agora:{get,set}}`.
  - `util.mjs`: `duasAbas({servidor,passo}) → {a,b,passo(dt,n),fim()}`; cada aba tem `ev(js)` e guarda erros do console.

- [ ] **Step 1: Base dos testes com duas abas.** `util.mjs` monta uma cópia de teste numa pasta temporária, com as URLs de CDN trocadas por `tests/vendor/`, e o `wrangler dev` a serve com `--assets`. `worker/dist/` nunca recebe essa cópia. Servidor com `ICE_VAZIO:1`, para não depender da internet. Chrome com `--headless=new --enable-unsafe-swiftshader --mute-audio --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=WebRtcHideLocalIpsWithMdns`. Provar primeiro com `base.test.mjs`: duas abas abrem um DataChannel em localhost e trocam uma mensagem.

- [ ] **Step 2: Testes que falham**
  - `um lado abre depois`: com a abertura dos canais atrasada 1 s em B, nenhum dos dois vê `O adversário saiu.`
  - `conecta`: A cria, B abre `?sala=CODIGO` e clica em ENTRAR NO DUELO; em até 20 s os dois saem de `conectando`, com papéis opostos e WebSocket fechado.
  - `convite não conecta sozinho`: antes do clique, a sala continua aberta.
  - `erros`: sala inexistente, cheia e servidor desligado mostram, nesta ordem: `Sala não encontrada ou expirada.`, `Esta sala já está cheia.`, `Servidor do multiplayer fora do ar.`; todas com botão MENU.
  - `versões diferentes`: com `v` alterado, mostra `Versões diferentes do jogo: recarreguem a página.`
  - `rede bloqueada`: ICE vazio e candidatos descartados → em 20 s, `A rede de um dos jogadores bloqueou a conexão direta.`
  - `valida` recusa `NaN`, `Infinity`, texto no lugar de número, tipo desconhecido, posição acima de 60.000 e vetor com tamanho errado.

- [ ] **Step 3: Rodar.** `node --test tests/duelo/conexao.test.mjs`. Esperado: falha, `__duel` não existe.

- [ ] **Step 4: Implementar.**
  - Endereço: `(location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws'`.
  - Canais negociados: id 0 `rapido` `{ordered:false,maxRetransmits:0}`; id 1 `certo`. Candidatos recebidos antes da descrição remota ficam em fila.
  - Com os dois canais abertos, envia `{t:'ola',v:1,arc:ARC}`. O WebSocket só é fechado depois de receber o `ola` do outro; `saiu` e queda do WebSocket são ignorados quando a conexão WebRTC já abriu. Recebido o `ola` do outro, o anfitrião envia `{t:'inicio',arc}` e os dois chamam `duelComeca(arc)` (Tarefa 3; aqui só muda a fase para `contagem`).
  - Telas `duelMenu()`, `duelEspera(codigo)`, `duelConvite(codigo)`, `duelErro(texto)`. O campo do código aceita só o alfabeto do servidor antes de ir à tela. COPIAR LINK usa `navigator.clipboard`, com o link sempre visível.
  - `initAudio()` nos cliques de CRIAR SALA e ENTRAR.
  - `{t:'ping',n}`/`{t:'pong',n}` a cada 1 s no canal `certo` para medir `D.rtt`.

- [ ] **Step 5: Rodar de novo.** Esperado: passa.
- [ ] **Step 6: Commit** `Conexão WebRTC e telas de entrada do duelo`

### Task 3: Partida no ar, sem pausa e sem replay

**Files:** Modify `index.html` (`startMission()`, `simFrame()`, `step()`, `setPause()`, `toggleHelp()`, `updatePlayer()`, `playerDown()`, HUD perto de `MISSIONS[mIndex]`); Create `tests/duelo/voo.test.mjs`, `tests/duelo/regressao.test.mjs`

**Interfaces — Produces:**
- `resetPlayer(load)`: parte de `startMission()` que zera avião, armas, câmera e trava.
- `curM()`: `D.on ? D.mis : MISSIONS[mIndex]`. `D.mis` tem `name:'Duelo'`, `type:'Multiplayer'`, `status()`, `check:()=>null`.
- `duelComeca(arc)`, `duelPoe(x,z,yaw)`, `duelLocal(rx,rz) → {x,z,yaw}`, `duelTick(dt)`.

- [ ] **Step 1: Gravar a referência ANTES de mexer.** `regressao.test.mjs` fixa `Math.random`, roda as missões 0, 1 e 3 por 60 s com comandos fixos e guarda posição, `hp` e munição a cada 5 s em `tests/duelo/referencia.json`; depois refaz por replay e exige `REP.bad===false`. Rodar duas vezes no código atual: tem de dar igual.

- [ ] **Step 2: Testes que falham** em `voo.test.mjs`
  - `largada`: distância 18.000 ±1 m; anfitrião em `z=9000` olhando −Z, convidado em `z=-9000` olhando +Z; `y=max(3500, chão+1200)`; `speed=260`, `thr=eng=.7`, `gearT=1`, `onGround=false`, `ammo=[480,2,6,0,0]`, `flares=20`.
  - `contagem`: por 3 s ninguém se move; depois voam.
  - `sem pausa`: com P, Esc e H, a posição continua mudando e `paused===false`.
  - `modo do anfitrião`: convidado usa o `ARC` recebido e o `localStorage` dele não muda.
  - `REC===null` durante o duelo e nenhum botão REPLAY na tela.
  - `duelLocal`: para o rival no centro, nas bordas e nos cantos (±24.000), distância ≥15.000, `|x|,|z|≤18.000` e nariz apontado para o rival.

- [ ] **Step 3: Implementar.**
  - Extrair `resetPlayer` sem mudar a ordem das atribuições nem dos sorteios.
  - `duelComeca` faz `clearWorld()`, `REC=null`, `M={}` e cria a base com `addGround('base',0,12500,…)` e `P.rwy`, porque o voo e o HUD usam `M.base`.
  - `duelLocal`: 16 direções a 16 km do rival; escolhe a de menor `max(|x|,|z|)`.
  - `setPause` no duelo abre CONTINUAR e SAIR DO DUELO sem tocar em `paused`; sem `unitsHTML()`, que permitiria trocar o modo de voo.
  - No duelo, sair da área chama `playerDown('Você abandonou a área de combate.')`, e `playerDown` não chama `finish()`.

- [ ] **Step 4: Rodar** `node --test tests/duelo/voo.test.mjs tests/duelo/regressao.test.mjs`. Esperado: passa, com a referência idêntica.
- [ ] **Step 5: Commit** `Partida do duelo: largada no ar, sem pausa nem replay`

### Task 4: Adversário visível

**Files:** Modify `index.html` (bloco do duelo; `camSafe`/HUD só se o teste exigir); Create `tests/duelo/rival.test.mjs`

**Interfaces — Produces:**
- `D.rival`: item de `ents` com `kind:'rival',name:'Adversário',air:true,team:1,r:22,hp:100,maxhp:100,dir,vel,q,eng,gearT,atira`.
- Estado no canal rápido: `{t:'e',n,vida,tm,p:[3],q:[4],v:[3],eng,gt,hp,f}`; `f` é 1 enquanto o canhão atira.
- `rivalMostra(t)`: aplica a pose do instante `t`.

- [ ] **Step 1: Testes que falham**
  - `segue`: após 10 s de curva em A, o rival em B está a menos de 15 m da posição de A 100 ms antes.
  - `atraso e perda`: com 80 ±40 ms de atraso, 10% de perda e pacotes fora de ordem, nenhum salto entre quadros maior que `velocidade×dt+10 m`.
  - `sem dados`: para de extrapolar em 250 ms; em 3 s o status contém `adversário sem sinal`.
  - `estado de vida antiga ou n menor` é descartado.
  - `modelo`: pós-combustor de A ligado e de B desligado aparece ligado só em A; trem acompanha `gt`; nenhum erro de console.
  - `trava`: B trava LANÇA em A a menos de 14 km, com A à frente.

- [ ] **Step 2: Rodar.** Esperado: falha, `D.rival` é nulo.

- [ ] **Step 3: Implementar.**
  - `clonaCaca()`: `Object3D.clone` tenta serializar `userData`, que aqui guarda malhas. Esvaziar o `userData` de todos os nós, clonar, restaurar e refazer `flames` e `gearRig` ligando os nós pela ordem de `traverse`. Os materiais da chama são clonados com uniforms `time` e `pw` próprios, porque `FLP` é compartilhado com o avião local.
  - O clone nasce em `duelComeca`, com `visible=true` forçado (o avião local fica invisível nas câmeras de cabine). Se o glTF terminar de carregar depois, `loadJetModel()` manda refazer o clone.
  - Relógio: `desvio=min(desvio+0.0005, agora()-m.tm)` a cada estado; instante mostrado = `agora()-desvio-0.1`. Interpola posição linearmente e rotação com `slerp`. Guarda 1 s de estados.
  - Envio a cada 1/30 s dentro de `step()`, nas fases `voo` e `caido`.

- [ ] **Step 4: Rodar de novo.** Esperado: passa.
- [ ] **Step 5: Commit** `Adversário do duelo: modelo, interpolação e trava`

### Task 5: Canhão, mísseis e flares

**Files:** Modify `index.html` (`damage()`, `fireGun()`, `release()`, `updateProjectiles()`, `flareSpawn()`, `updateFlares()`, `dropFlares()`); Create `tests/duelo/combate.test.mjs`

**Interfaces — Produces (canal `certo`):**
- `{t:'bala',vida}`: um acerto; vale 12 de dano.
- `{t:'tiro',id,w:'ir'|'rd',p,d,v,spd,drop,trava,vida}`; `{t:'missil',id,r:'acerto'|'despiste'}`; `{t:'flare'}`.
- Campos novos: míssil `m.did`, `m.duel:'eco'|'real'`; bala `b.rival`.

- [ ] **Step 1: Testes que falham**
  - `canhão`: 5 acertos de A tiram 60 de `hp` em B, e A vê 40.
  - `traçante do rival não causa dano` a ninguém e aparece para B.
  - `míssil travado sem flare`: B perde exatamente 60, uma vez só; em A o míssil some e há explosão.
  - `alarme`: B toca o alarme com `flareTTI<1.5`.
  - `flare`: com `grnd` forçado a 0 dentro da janela, B não perde `hp`, e o míssil de A perde o alvo; os flares de B aparecem em A.
  - `míssil sem trava` não persegue ninguém.
  - `vida antiga`: `bala` e `tiro` com `vida` anterior não causam dano nem travam; míssil no ar quando B cai não o persegue depois da volta.
  - `mensagens repetidas`: `tiro` com `id` já visto é ignorado.

- [ ] **Step 2: Rodar.** Esperado: falha.

- [ ] **Step 3: Implementar.**
  - `damage(D.rival,…)` nunca altera `hp`. Só a colisão de bala envia `bala`.
  - O alvo recria o míssil com `launch(D.rival,trava&&vida===D.vida&&P.alive?P:null,WEAP[...],d,'en')` e preenche `drop`, `spd`, `vel` e `glow` como `release()` faz.
  - Míssil `eco` ao alcançar o rival some sem dano; a explosão vem com `acerto`.
  - `flareSpawn(side,o=P)` calcula os eixos por `o.q`.
  - Traçantes do rival saem a cada 0,055 s enquanto `atira`, da pose mostrada.

- [ ] **Step 4: Rodar** combate e regressão. Esperado: passa.
- [ ] **Step 5: Commit** `Combate do duelo: canhão, mísseis e flares pela rede`

### Task 6: Quedas, placar, fim e revanche

**Files:** Modify `index.html` (`playerDown()`, bloco do duelo, `drawHUD()`); Create `tests/duelo/partida.test.mjs`

**Interfaces — Produces (canal `certo`):** `{t:'queda',vida}`, `{t:'volta',vida,p,q}`, `{t:'placar',anfitriao,convidado,fim:null|'anfitriao'|'convidado'}`, `{t:'ausente'}`, `{t:'revanche'}`, `{t:'tchau'}`.

- [ ] **Step 1: Testes que falham**
  - `queda por míssil, terreno e saída da área`: cada uma dá exatamente 1 ponto ao outro.
  - `volta`: 5 s depois, a ≥15 km, com `hp=100`, `fuel=8200`, armas e flares cheios e `vida` +1; o rival reaparece na outra tela.
  - `queda repetida com a mesma vida` conta uma vez.
  - `4 a 4 com quedas no mesmo quadro`: um vencedor, igual nas duas telas, placar 5 a 4.
  - `fim`: tela DUELO VENCIDO ou DUELO PERDIDO com o placar; ninguém volta ao combate.
  - `revanche`: só começa com os dois aceitando; placar 0 a 0 e vidas válidas.
  - `tchau` e `aba fechada`: o outro vê `O adversário saiu.` ou, em 15 s sem estado em voo, vence por ausência.

- [ ] **Step 2: Rodar.** Esperado: falha.

- [ ] **Step 3: Implementar.**
  - Só o anfitrião altera o placar, na ordem em que registra as quedas, inclusive as dele. Depois de `fim`, ignora novas quedas.
  - `vida` só aumenta, também entre revanches.
  - Ausência é medida pelos estados, e não pelo ping: a aba escondida continua respondendo ping.
  - Status do HUD: `Você 2 × 1 Adversário · 43 ms`. Contagem e "Voltando em N" grandes no centro.

- [ ] **Step 4: Rodar de novo.** Esperado: passa.
- [ ] **Step 5: Commit** `Placar, volta ao combate e revanche do duelo`

### Task 7: Saída limpa, toque, ajuda e conferência final

**Files:** Modify `index.html` (`duelSair()`, `HELP`), `CLAUDE.md`; Create `tests/duelo/saida.test.mjs`

- [ ] **Step 1: Testes que falham**
  - `sair e jogar missão`: `D.on===false`, conexão fechada, `ARC` original, carga salva da missão em uso, pausa funciona, replay grava e refaz sem divergir.
  - `10 duelos seguidos`: o número de objetos em `scene` volta ao valor inicial.
  - `endereço`: `?sala=` sai da barra depois de entrar ou desistir.
  - `sem servidor`: servido por `python3 -m http.server`, a missão 1 funciona e MULTIPLAYER mostra a mensagem de servidor fora do ar.

- [ ] **Step 2: Rodar.** Esperado: falha.
- [ ] **Step 3: Implementar** a limpeza em `duelSair`, a linha do duelo na ajuda e, no `CLAUDE.md`, como rodar (`worker/montar.sh`, `npx wrangler@4 dev`), testar e onde fica o bloco.
- [ ] **Step 4: Rodar tudo.** `node --test tests/duelo/`. Esperado: tudo passa.
- [ ] **Step 5: Conferir com imagem** contagem, combate, queda e fim, em 1280×720 e em 390×844 com toque: nada sobreposto, botões alcançáveis.
- [ ] **Step 6: Commit** `Duelo: saída limpa, ajuda e documentação`

### Task 8: Publicação (só com autorização explícita)

- [ ] **Step 1: Dono cria a chave TURN** no painel da Cloudflare (Realtime → TURN), na conta pessoal, e grava os segredos `TURN_KEY_ID` e `TURN_KEY_API_TOKEN` com `npx wrangler@4 secret put`. Os valores não passam pelo chat.
- [ ] **Step 2: Rodar `worker/montar.sh`** para refazer `dist/` a partir do `index.html` atual e conferir `npx wrangler@4 deploy --dry-run` e que `worker/dist/` só tem os arquivos do jogo.
- [ ] **Step 3: Publicar** com `CLOUDFLARE_ACCOUNT_ID` da conta pessoal, a partir de `worker/`.
- [ ] **Step 4: Verificar** com `curl` a página, `/ws` sem upgrade (426) e origem estranha (403); depois, um duelo completo entre duas redes, uma delas 4G. Conferir que a conexão por TURN funciona com `iceTransportPolicy:'relay'`.
- [ ] **Step 5: Se algo falhar,** `npx wrangler@4 rollback` volta à versão anterior; se o rollback for recusado por causa do Durable Object, republicar o `index.html` anterior com o Worker novo.
