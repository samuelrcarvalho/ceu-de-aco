# Lançamento básico na CrazyGames: desenho

**Tamanho:** mudança pequena/média. **Aprovado em conversa:** 2026-12-30 ("bora"); os itens marcados "decisão minha" surgiram depois, ao ler o código.

## Por quê
Colocar o jogo no lançamento básico da CrazyGames (7 a 21 dias, público limitado, sem anúncios). O lançamento completo só interessa se o jogo for selecionado.

## Objetivos
- Um só `index.html` para os dois sites. Português para navegador em português, inglês para os demais, com troca no menu.
- Pacote `.zip` gerado por um comando, com Three.js dentro e só caminhos relativos.
- SDK v3 só no pacote; avisa quando o voo começa ou volta e quando para. Replay não conta como jogo.
- `raptor.tomzin.com.br` sem dependência do SDK, com os mesmos textos em português.

## Fora do escopo
Anúncios, módulo de dados (progresso na conta), `muteAudio`, início com um clique, reequilíbrio de missões, capas, vídeos e envio.

## O que não pode acontecer
- SDK bloqueado ou fora do ar impedir o jogo de abrir.
- A tradução mudar a simulação ou o replay.

## Regras
- P é a tecla de pausa indicada; Esc não faz nada no pacote (fecha a tela cheia). No site próprio continua pausando.
- A trava do freio passa de Ctrl+B para Shift+B nos dois sites.
- No pacote a bomba é a desenhada por código; `gbu32/` e o crédito dela não entram.
- Nome em inglês: "Steel Sky" (o usuário pode trocar).
- Decisão minha: no pacote, texto do HUD com no mínimo 11 px (exigência deles; hoje chega a 7 px em 800×450).
- Decisão minha: no pacote, os controles de toque seguem `systemInfo.device.type`, como pedem, e não a detecção de toque.
- Decisão minha: trocar o idioma recarrega a página; por isso o botão só aparece no menu, não na pausa.

## Abordagens
1. **Escolhida: um código, com o pacote gerado por script.** Uma correção vale para os dois sites. Custo: um script de montagem.
2. Cópia separada para a CrazyGames: simples no começo, mas cada correção teria de ser feita duas vezes.
3. SDK direto no `index.html` com checagem de domínio: sem montagem, mas o site próprio passaria a carregar código deles.

## Fica com quem constrói
Redação das traduções além do glossário do plano e organização interna dos testes.
