# Lançamento básico na CrazyGames: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gerar um `.zip` do Céu de Aço pronto para o lançamento básico da CrazyGames, em inglês e português, sem mudar o site próprio.

**Architecture:** O jogo continua em `index.html`. Os textos passam por `T(pt,en)`, avaliado na carga. `tools/build-cg.mjs` extrai o script para `game.js` e o carrega depois de `tools/cg-boot.js`, que inicia o SDK e publica `window.__cg`; sem `window.__cg`, o jogo é o do site próprio.

**Tech Stack:** HTML/JS puro, Three.js r128, CrazyGames SDK v3, Node 26 sem dependências, Chrome sem tela por CDP.

**Spec:** `docs/superpowers/specs/2026-12-30-crazygames-design.md`

## Global Constraints

- Nenhum `git commit`, `git push`, publicação ou dependência nova sem pedido do usuário. Cada tarefa termina com `git diff --stat`, não com commit.
- Um arquivo só para o jogo; comentários em português; mudanças pequenas.
- Sorteio que muda o jogo usa `grnd()`; estado novo da simulação é zerado em `startMission()`.
- Pacote: até 20 MB, caminhos relativos, nenhuma URL externa além de `https://sdk.crazygames.com/crazygames-sdk-v3.js`.
- Pacote: texto de no mínimo 11 px, legível em 800×450; nenhum botão de tela cheia.
- Temporários de teste ficam na pasta de rascunho da sessão; encerrar Chrome e servidor pelo PID.

## Review Focus

1. SDK bloqueado por adblock ou sem resposta: o menu aparece em até 4 s (tarefa 3).
2. Notebook com tela de toque: sem controles de toque quando `device.type` é `desktop` (tarefa 3).
3. `localStorage` bloqueado: o jogo abre e o idioma segue o navegador (tarefa 1).
4. Ajuda aberta, replay e fim da missão: um só aviso de parada, sem aviso repetido a cada quadro (tarefa 3).
5. Replay de partida jogada em inglês: `REP.bad` continua falso (tarefa 1).

## Arquivos

| Arquivo | Papel |
|---|---|
| `index.html` | jogo, `T(pt,en)`, pontos de leitura de `window.__cg` |
| `tools/cg-boot.js` | inicia o SDK, publica `window.__cg`, carrega `game.js` |
| `tools/build-cg.mjs` | monta `dist-cg/` e `dist-cg.zip` |
| `tests/cdp.mjs` | servidor + Chrome + CDP para os testes |
| `tests/idioma.mjs`, `tests/crazygames.mjs` | testes |
| `.gitignore` | `dist-cg/`, `dist-cg.zip` |

---

### Task 1: Dois idiomas

**Files:** Create `tests/cdp.mjs`, `tests/idioma.mjs`. Modify `index.html`.

**Interfaces:**
- Produces: `open({root, page, lang, init, width, height}) -> {ev(js), key(code, mods), shot(path), errors, close()}` em `tests/cdp.mjs`; `root` é a pasta servida, `init` é JS executado antes da página, e as URLs de CDN são atendidas por `tests/vendor/`.
- Produces em `index.html`: `LANG` (`'pt'|'en'`), `T(pt,en) -> string`, `LOC` (`'pt-BR'|'en-US'`), `dec(s) -> string` (vírgula decimal só em português), `setLang(l)` (salva `ceudeaco_lang` e recarrega).
- Ordem do idioma: `ceudeaco_lang` salvo, `window.__cg?.locale`, `navigator.language`. Começa com `pt` = português; qualquer outro = inglês.

- [ ] **Step 1: Escrever `tests/cdp.mjs`** com `WebSocket` e `fetch` nativos do Node.
- [ ] **Step 2: Guardar a referência em português.** `tests/idioma.mjs --base <arquivo>` roda um roteiro fixo com `Math.random` semeado e guarda todo texto de `fillText` e o `innerText` das telas. Roteiro: menu com configurações e controles abertos, ajuda; em cada missão, briefing, armamento, 20 s de voo com todas as câmeras, pausa, vitória, derrota e replay. Rodar na versão atual, antes de editar.
- [ ] **Step 3: Escrever os testes**

```js
eq(coleta('pt-BR'), base);                               // português idêntico; única diferença aceita: o botão de idioma
const en=coleta('en-US').join('\n');
no(en, /[ãõçáéíóúâêôàÁÉÍÓÚÃÕÇÂÊÔ]/);
no(en, /\b(ALVO|ARMA|TREM|POT|COMB|FREIO|FOGO|PAUSA|TRAVADO|SEM|VOLTAR|SAIR|DECOLAR|pouse|Voo)\b/);
eq(ldRecDasMissoes('en-US'), ldRecDasMissoes('pt-BR'));  // [0,0,2,0,2]
eq(replay('en-US').bad, false);
eq(semLocalStorage('en-US').erros, []);
eq(idiomaSalvo('pt', 'en-US'), 'pt');
```

- [ ] **Step 4: Rodar** `node tests/idioma.mjs`. Esperado: falha nos testes de inglês.
- [ ] **Step 5: Criar `LANG`, `T`, `LOC`, `dec`, `setLang`** no começo do script e trocar todo texto visível. O HTML fixo (botões de toque, barra do replay, ajuda, `aria-label`) recebe `data-en`, aplicado na carga; `<html lang>` e `<title>` acompanham. `KEYS`, `CAMS`, `WEAP`, `LD_ROWS`, `LD_PRE`, `MISSIONS`, nomes dos alvos, mensagens de queda, telemetria e `toLocaleString('pt-BR')` entram.
- [ ] **Step 6: Tirar a lógica que depende de texto.** `ldRec` testa `/solo|naval/` em `type`, o que quebra em inglês: criar `surf:true` em Martelo de Sal e Maré Negra e usar esse campo.
- [ ] **Step 7: Botão de idioma** em Configurações, só com `state==='menu'`: `PORTUGUÊS` / `ENGLISH` (`data-lang`).
- [ ] **Step 8: Rodar** `node tests/idioma.mjs`. Esperado: tudo passa. Ver capturas do menu e do HUD em inglês.

**Glossário:**

| Português | Inglês |
|---|---|
| Céu de Aço | Steel Sky |
| Céu Aberto / Vigília do Amanhecer | Open Sky / Dawn Watch |
| Martelo de Sal / Fio de Prata / Maré Negra | Salt Hammer / Silver Thread / Black Tide |
| Porto Âmbar | Port Amber |
| VESPA / LANÇA / ARPÃO | WASP / LANCE / PIKE |
| Cargueiro Gaivota | Cargo plane Seagull |
| Corveta Áspide / Corveta Naja | Corvette Asp / Corvette Cobra |
| POT / COMB / TREM / FREIO | THR / FUEL / GEAR / BRAKE |
| TRAVANDO… / TRAVADO | LOCKING… / LOCKED |
| PC, PÓS-COMB. | AB |

### Task 2: Teclas

**Files:** Modify `index.html` (`keydown`, `ACTMAP`, `repKey`, `KEYS`, ajuda), `CLAUDE.md`. Test `tests/idioma.mjs`.

**Interfaces:**
- Consumes: `T`, `open().key`.
- Produces: com `window.__cg` presente, `Escape` é ignorado em voo, ajuda e replay.

- [ ] **Step 1: Testes:** Shift+B liga `brakeLock` e repetir desliga; Ctrl+B não liga a trava; Esc pausa sem `window.__cg` e não pausa com ele; P pausa nos dois; a ajuda não cita Ctrl em nenhum idioma nem Esc quando há `window.__cg`. Expor `brakeLock` em `__game.info()`.
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar** e ajustar a comparação com a referência: a linha do freio na ajuda muda de propósito.
- [ ] **Step 4: Rodar e ver passar.**

### Task 3: Pacote e SDK

**Files:** Create `tools/cg-boot.js`, `tools/build-cg.mjs`, `tests/crazygames.mjs`, `.gitignore`. Modify `index.html`.

**Interfaces:**
- Consumes: `T`, `LANG`, `open`.
- Produces: `window.__cg = {locale: string|null, touch: boolean|null, play(on: boolean): void}`, definido antes de `game.js`. `touch` é verdadeiro quando `device.type` não é `'desktop'`; nulo sem SDK, e aí vale a detecção atual.
- Produces: `node tools/build-cg.mjs` cria `dist-cg/` (`index.html`, `game.js`, `cg-boot.js`, `vendor/`, `f22/`) e `dist-cg.zip`, com `index.html` na raiz. O script para com erro se não achar os trechos que substitui.

- [ ] **Step 1: Testes** sobre `dist-cg/`, com SDK falso que registra chamadas:

```js
eq(urlsExternas(), ['https://sdk.crazygames.com/crazygames-sdk-v3.js']);
ok(tamanhoZip < 20*1024*1024); no(arquivosDoZip, /gbu32|tests|docs/);
eq(eventos.menu, []);
eq(eventos.voo, ['start']);                              // depois de 60 quadros, ainda uma vez só
eq(eventos.pausaEVolta, ['start','stop','start']);
eq(eventos.ajudaAberta.at(-1), 'stop');
eq(eventos.replay.at(-1), 'stop');
eq(eventos.fimDaMissao.at(-1), 'stop');
eq(toque({device:'desktop', maxTouchPoints:10}), false);
eq(toque({device:'mobile'}), true);
ok(menuVisivelEm({sdk:'erro'}) < 4000); ok(menuVisivelEm({sdk:'nunca responde'}) < 4000);
eq(idioma({locale:'pt-BR', navegador:'en-US'}), 'pt');
ok(menorFonteHud(800,450) >= 11);
```

- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Escrever `tools/cg-boot.js`:** espera `SDK.init()` por no máximo 3 s, trata erro e ambiente `disabled` como "sem SDK" e então insere `game.js`. `play` chama `gameplayStart()`/`gameplayStop()` dentro de `try`.
- [ ] **Step 4: Escrever `tools/build-cg.mjs`** (arquivo `.zip` pelo `/usr/bin/zip`).
- [ ] **Step 5: Ligar no jogo.** Em `step()`, calcular `state==='play'&&!paused&&!REP.on` e chamar `play` só quando o valor muda. `isTouch` usa `__cg.touch` se não for nulo. `loadBombModel` e o crédito da bomba ficam fora com `__cg`. `txt` usa no mínimo 11 px com `__cg`.
- [ ] **Step 6: Rodar** `node tools/build-cg.mjs && node tests/crazygames.mjs && node tests/idioma.mjs`. Esperado: tudo passa.

### Task 4: Conferência final

**Files:** Modify `CLAUDE.md` (idiomas, montagem, testes). Test `tests/crazygames.mjs`.

- [ ] **Step 1: Física a 60 e 144 Hz:** decolar e voar 20 s com os mesmos comandos por tempo; comparar instante da decolagem, velocidade e altitude. Limite: 5% de diferença. Se passar disso, relatar com os números e parar; mudar a física é decisão do usuário.
- [ ] **Step 2: Capturas** de menu, briefing, armamento, HUD normal, câmera HUD e fim, em 800×450 e 1366×768, nos dois idiomas. Corrigir texto cortado ou sobreposto, principalmente pelo mínimo de 11 px.
- [ ] **Step 3: SDK real em `localhost`:** conferir ambiente `local` e os avisos de início e parada no console.
- [ ] **Step 4: Rodar tudo de novo** e mostrar `git status` e o tamanho do `.zip`. Sem commit e sem envio.
