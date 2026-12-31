# Céu de Aço

Jogo original de combate aéreo para navegador (nome, missões, armas e som próprios). O caça do jogador é modelado no F-22 real.

## Como rodar
- Tudo está em `index.html` (HTML + CSS + JS em um arquivo só). Three.js r128 e GLTFLoader vêm de CDN.
- Abrir por servidor local, não por `file://` (o modelo 3D não carrega por arquivo): `python3 -m http.server 8000` e abrir `http://localhost:8000`.
- `f22/` é o modelo 3D do caça (glTF). Sem ele o jogo usa o avião desenhado por código (`raptorModel()`).

## Convenções
- Eixos: Y para cima, frente = −Z, direita = +X. Unidades em metros e m/s.
- Estado do jogador: objeto `P` (pos, q, speed, thr, eng, nz, gear, gearT, onGround, airT, stall...). `P.q` é o próprio quaternion da malha.
- Comentários em português do Brasil. O jogo tem português e inglês: todo texto visível passa por `T('português','English')`; no HTML fixo, atributo `data-en`. Nenhuma lógica pode depender do texto. Trocar o idioma recarrega a página.
- Manter um arquivo só; preferir mudanças pequenas e testadas.

## Onde fica cada coisa em index.html
- Terreno: `Hraw()` (mapa de cânion), `H()`, `ground()`, `slopeAt()`, `forestAt()`, `buildWorld()` (malha, shader de rocha, mar, nuvens), `TREES`.
- Vegetação procedural: `TREES` (três camadas instanciadas em volta da câmera: árvores com impostor de longe, sub-bosque, capim), espécie por altitude/encosta/umidade/ruído em `treeKind()`. Qualidade e alcance: `VEG_NEAR`, `VEG_FAR`, `VEG_THIN` (raleamento de longe), `VEG_BUSH`, `VEG_GRASS`, `VEG_GRASS_N`, `VEG_MS`. `TREE_ST` é a grade das árvores (20 m) e muda a colisão.
- As árvores COLIDEM: desenho (`genTrees()`) e colisão (`treeHit()`, copa por espécie em `TREE_HIT`) saem da mesma função `treeAt()`; densidade em `forestAt()` (mata até encostas de 32° a 40°, clareiras da base, da aproximação e dos alvos). Sub-bosque e capim são só visuais.
- Avião: `raptorModel()` (reserva), `loadJetModel()` (glTF, trem de pouso, superfícies de comando), `moveSurfaces()`, `flameUpd()`.
- Voo: `updatePlayer(dt)` — corrida no chão, decolagem, comando por carga G, estol, ar rarefeito, motor, pouso.
- Câmeras: `CAMS`, `camSafe()`. A câmera ALVO (modo 3) mostra de perto o alvo selecionado (`camTg`), só imagem, sem mexer na simulação. Áudio: WebAudio sintetizado. Trilha sonora: `musicTick()`, `muStep()` (notas em `MU_CH` e `MU_LEAD`), volume em `MUSV`; volume dos demais sons em `SFXV` (`setSfx()`, ganho de `A.master`). Ajuda (tecla H): grupos de teclas em `HELP`, tela em `toggleHelp()`. HUD: funções `txt`, unidades em `setUnits`.
- Partículas (só visuais, com `Math.random()`, nunca `grnd()`): tipos e física em `PTYPE`, criação em `partNew()` (única entrada; não cria nada com `REP.fast`), física em `partsStep()`, ordenação e envio à placa em `partsDraw()`, shader em `partM`. Efeitos por cima: `emit()`, `puff()`, `boom()`, `smokeTrail()` (rastros por distância percorrida) e `updateParts()`. O jato do motor também é de partículas: `jetEmit()` (força em `abPw`, calculada em `flameUpd()`); `userData.flames` só marca a boca dos bocais. Qualidade: `PART_MAX` (máximo vivo), `PART_Q` (quantidade por efeito) e `JET_Q` (partículas por segundo em cada bocal); `PART_SPIN` ajusta o giro.
- Missões: `MISSIONS` (0 = voo livre). Vitória exige pousar e parar na base.
- Replay: grava comandos e duração de cada quadro (`REC`, `recFrame()`) e refaz a simulação (`REP`, `repFrame()`, `simFrame()`). Qualquer sorteio que mude o jogo tem de usar `grnd()` (com semente), não `Math.random()`, e todo estado da simulação tem de ser zerado em `startMission()`, senão o replay diverge.
- Radar: `radarUpd()` marca `e.vis` (linha livre pelo relevo, `losFree()`) e guarda em `e.seen` a última posição detectada; roda na simulação. Para mostrar um alvo, usar `tgPos(e)`, não `e.pos`. Baterias, navios e caças só lançam míssil com linha livre.
- Flares: `dropFlares()`, alarme a 1,5 s do impacto em `flareAlarm()` (`FL_WARN`, `FL_WIN`). Trava da GBU-32: `bombReach()` simula a queda guiada e tem de acompanhar as contas da bomba em `updateProjectiles()`.
- Armamento: escolhido no briefing (`armory()`), limitado pelos compartimentos (`LD_MAIN`, `LD_SIDE`, `LD_COST`, cargas prontas em `LD_PRE`); `getLoad(i)` devolve a carga salva da missão.
- O jogo sempre abre com música em 10% e sons em 50% (`MUSV`, `SFXV`; não ficam salvos), só existe o voo arcade (`ARC` fixo em true) e a telemetria saiu das Configurações (`DEV` só pelo console).
- Altura dos cânions: `HK` (antes de `Hraw()`) multiplica planalto, serras e patamares; leitos de rio, lago, base e vales não mudam. Limites de mata, neve e rocha clara usam `HK`.
- Rocha dos paredões (shader em `buildWorld()`, `tm.onBeforeCompile`): pedra maciça, sem camadas, com dois jogos de juntas verticais (`ku`, `kv`), um tom por coluna e cor por região (`wb`, `wc`); as juntas somem com a distância (`far`). Não acrescentar leitura de textura ali: pesa no terreno inteiro.
- Manete na tela (`#thr`, `showCtl()`, `syncThrottle()`): aparece também no computador e é arrastada com o mouse. Mouse na partida: botão esquerdo atira (como Espaço), direito arrastado gira a câmera, do meio centraliza; no replay o esquerdo continua girando. O clique que só devolve o teclado ao jogo (iframe sem foco, `semFoco`) não atira.

## CrazyGames
- `node tools/build-cg.mjs` monta `dist-cg/` e `dist-cg.zip` (fora do git) a partir do `index.html`; o site próprio não usa nada disso.
- `tools/cg-boot.js` inicia o SDK v3 (espera no máximo 3 s), publica `window.__cg` e carrega o jogo. No jogo, `CG` é esse objeto, ou `null` no site próprio.
- Só no pacote: Esc não é usada, bomba desenhada por código (sem `gbu32/`), letra do HUD de no mínimo 11 px com contorno escuro, toque decidido pelo SDK, avisos `gameplayStart`/`gameplayStop` (em `step()`).
- Desenho e plano em `docs/superpowers/`.

## Testes
- Atuais, sem dependências (Node + Chrome instalado, por `tests/cdp.mjs`): `node tests/idioma.mjs` e `node tests/crazygames.mjs`; capturas com `node tests/crazygames.mjs fotos <pasta>`. Se mudar um texto em português de propósito, regravar a referência com `node tests/idioma.mjs --base index.html` e ajustar as diferenças esperadas no teste.
- Antigos: `tests/*.py` usam Playwright + Chrome sem tela. Eles geram `test.html` trocando as URLs de CDN por `tests/vendor/`.
- Os caminhos dentro dos scripts (`/home/claude/game`, `/home/claude/test`) são do ambiente antigo: ajustar antes de rodar.
- Sem Playwright, dá para testar com o Chrome instalado: abrir sem tela com `--remote-debugging-port` e comandar pelo protocolo DevTools usando o `WebSocket` do Node (sem dependências).
- Kit pronto em `tests/kit/` (Chrome sem tela, sem dependências): `tests/kit/run.sh replay` (replay tem de dar `firstDiff` -1), `run.sh eval <arquivo.js> [png]`, `run.sh bench "bench=1&t=20&sync=1&max=1"`. `KIT_PORT` muda as portas.
- Medição de desempenho: abrir o jogo com `?bench=1` roda um voo fixo de 60 s (`benchFly()`) e mostra FPS e tempo por quadro; `sync=1` inclui a placa de vídeo, `max=1` roda sem esperar a tela, `t=` muda a duração. Resultado em `window.__bench`.
- Ganchos de teste na página: `window.__noLoop`, `window.__noRender`, `window.__game` (step, startMission, P, K, state, rep), `window.__dbg` (camera, renderer, scene, H).

## Pendências e cuidados
- Desempenho no celular não foi medido depois das últimas melhorias de água, nuvens, terreno e árvores.
- Áudio nunca foi conferido de ouvido. Missões com inimigos não foram reequilibradas após o novo modelo de voo. Também não foram reequilibradas para o armamento limitado (no máximo 8 armas).
- Pouso aceita toque a até 135 m/s; os bocais do modelo não se movem; números de voo são calibrados, não dados reais.
