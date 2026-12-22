# Documentação Técnica e GDD — Sobrevivência Zumbi 2.5D

> **Referência observada:** [Sobrevivência Zumbi 2.5D](https://jogo-de-zumbi-2-5d.ai.studio/)  
> **Escopo:** Especificação de produto, design de jogo (GDD) e arquitetura técnica recomendada para recriar um jogo web de sobrevivência por ondas em perspectiva **2.5D top-down**, compatível com **PC** e **Celular/Tablet**.

---

## 1. Visão Geral

| Atributo | Especificação |
| :--- | :--- |
| **Título** | Sobrevivência Zumbi 2.5D *(aba: Jogo de Zumbi Sobrevivência 2.5D)* |
| **Gênero** | Ação / Shooter Top-Down / Sobrevivência por Ondas (Horda) |
| **Perspectiva** | 2.5D Top-Down (piso em grade plana com obstáculos extrudados e sombras projetadas) |
| **Plataformas** | Navegador Web — Desktop (PC) e Mobile (Celular/Tablet) |
| **Objetivo** | Sobreviver às ondas de zumbis, acumular pontos e dinheiro, evoluir equipamentos na loja e alcançar o maior tempo/pontuação possível |
| **Modo de jogo observado** | Sobrevivência individual por ondas/horda em setores modulares |

---

## 2. Fluxo de Telas e UI/UX

### 2.1 Tela Inicial — Seleção de Plataforma
Ao abrir o aplicativo, deve ser exibido um modal centralizado sobre fundo escuro:

- **Selo superior (destaque vermelho):** `SOBREVIVÊNCIA ZUMBI 2.5D`
- **Título:** `ESCOLHA SUA PLATAFORMA`
- **Subtítulo:** *"Selecione onde você está jogando para carregar os controles ideais."*
- **Cartões de seleção:**
  1. **Celular / Tablet** (`JOGAR NO CELULAR →`)
     - Joystick Virtual (mão esquerda)
     - Botão Tiro + Mira Auto
     - Toques rápidos para esquiva e recarga
  2. **Computador (PC)** *(pré-selecionado por padrão — `JOGAR NO PC →`)*
     - Teclas **WASD** para andar
     - **Mouse** para mirar e atirar (mira livre em 360°)
     - **[Espaço]** esquiva • **[R]** recarga
- **Faixa informativa (destaque verde):**
  - *"Coleta Automática de Munição: Em ambos os modos, aproxime-se das caixas de munição caídas para pegá-las automaticamente!"*
- **Rodapé:**
  - Checkbox (marcado por padrão): `Lembrar preferência (pode trocar a qualquer hora)`
  - Botão principal (destaque azul): `INICIAR NO COMPUTADOR →` *(dinâmico conforme a plataforma escolhida)*

### 2.2 HUD em Partida
Aviso transitório ao iniciar cada onda: **`ONDA X INICIADA!`**

| Região da Tela | Elementos Exibidos | Valores Iniciais Observados |
| :--- | :--- | :--- |
| **Topo Esquerdo (Horda / Mapa)** | Onda atual, bots vivos/total, abates, setor atual | `ONDA 1`, `BOTS: 5 / 25`, `ABATES: 0`, `GERAÇÃO MODULAR: Setor [+0, +0]` |
| **Topo Central (Ameaça)** | Nível da ameaça zumbi, nome do arquétipo, barra de progresso e meta | `AMEAÇA ZUMBI: NV. 1 / 8 — Zumbi Errante` (*"faltam 250 pts p/ Nv.2"*, `0%`) |
| **Topo Direito (Economia e Ações)** | Dinheiro, botão da loja, indicador de plataforma, pontos, ajuda e áudio | `$ 200`, `LOJA [B]`, `PC`, `PONTOS: 0`, ícone `?`, ícone de alto-falante |
| **Inferior Esquerdo (Status e Habilidades)** | Barra de vida, blindagem/colete, cooldown de habilidades e granadas | `VIDA: 100 / 100`, `BLINDAGEM [SEM COLETE]: 0 / 0`, `SALTO (NV. 1) [ESPAÇO] PRONTO`, `EMP (NV. 1) [Q] PRONTO`, `GRANADA (2) [G]` |
| **Inferior Direito (Arma e Munição)** | Arma equipada, modo de disparo, munição (pente/reserva), recarga e slots | `Pistola 9mm` (*Semi-automático*), `12 / 48` (`PENTE / RESERVA`), `[R]`, slot `1 Pistola 12/48` |

### 2.3 Tela de Fim de Jogo (Game Over)
Exibida quando a vida chega a `0`:

- **Título:** `VOCÊ FOI ELIMINADO`
- **Subtítulo:** *"A horda de zumbis foi implacável. Confira suas estatísticas de combate:"*
- **Estatísticas exibidas:**
  1. Ondas sobrevividas
  2. Zumbis mortos
  3. Precisão de tiro (`%`)
  4. Itens coletados
  5. Tempo de sobrevivência (`Xm YYs`)
  6. Pontuação total
- **Ação principal (botão vermelho):** `Jogar Novamente`

---

## 3. Controles e Entrada

| Ação | Computador (PC) | Celular / Tablet |
| :--- | :--- | :--- |
| **Movimentação** | `WASD` *(opcional: setas direcionais)* | Joystick virtual (mão esquerda) |
| **Mira e Tiro** | Mouse (mira livre 360° + clique esquerdo) | Botão de tiro + mira automática no zumbi mais próximo |
| **Salto / Esquiva** | `[Espaço]` | Botão de toque rápido (esquiva) |
| **Recarregar** | `[R]` | Botão de toque rápido (recarga) |
| **EMP** | `[Q]` | Botão dedicado na HUD mobile |
| **Granada** | `[G]` | Botão dedicado na HUD mobile |
| **Abrir Loja** | `[B]` ou clique em `LOJA [B]` | Toque em `LOJA` |
| **Trocar Plataforma** | Botão `PC` / `Mobile` no topo direito | Botão `Mobile` / `PC` no topo direito |
| **Áudio / Ajuda** | Botões no topo direito (alto-falante e `?`) | Botões no topo direito |

---

## 4. Mecânicas Principais

### 4.1 Cenário e Geração Modular
- O mapa é dividido em setores identificados por coordenadas (`Setor [x, y]`), iniciando em **`Setor [+0, +0]`**.
- Piso escuro em grade com marcações sutis e rótulo do setor renderizado no centro da arena.
- Obstáculos 2.5D (caixas e contêineres em laranja/marrom, azul e verde-oliva) com **colisão sólida** para jogador, inimigos e projéteis, além de projeção de sombras escuras para dar sensação de profundidade.

### 4.2 Sistema de Ondas e Ameaça Zumbi
- Cada onda possui um total alvo de inimigos (ex.: na Onda 1, `BOTS: 5 / 25` — 5 simultâneos/restantes de um ciclo de 25).
- A dificuldade global escala em **8 níveis** (`NV. 1 / 8` até `NV. 8 / 8`) com base na pontuação acumulada (ex.: *250 pts* para avançar de `Nv. 1 — Zumbi Errante` para `Nv. 2`).
- *Sugestão de progressão (não observada além do Nv. 1):* aumentar gradualmente velocidade, vida, dano e introduzir variantes de zumbis nos níveis 2 a 8.

### 4.3 Combate, Arma Inicial e Habilidades
- **Arma inicial:** `Pistola 9mm` (modo semi-automático, pente de `12` balas, reserva inicial de `48` balas).
- **Mira laser:** linha vermelha contínua do cano da arma até o cursor (ou até o primeiro obstáculo/inimigo atingido via *raycast*).
- **Vida e Blindagem:** `VIDA` começa em `100 / 100` (barra verde). O jogador inicia sem colete (`BLINDAGEM [SEM COLETE]: 0 / 0`); ao comprar colete na loja, o dano recebido pode ser absorvido primeiro pela blindagem.
- **Habilidades / Itens táticos iniciais:**
  - `SALTO` (`NV. 1`, `[ESPAÇO]`): esquiva rápida com tempo de recarga (*cooldown*).
  - `EMP` (`NV. 1`, `[Q]`): pulso de área para desacelerar ou atordoar zumbis próximos *(efeito exato sugerido)*.
  - `GRANADA` (`2` unidades iniciais, `[G]`): explosivo de área arremessado na direção da mira.

### 4.4 Coleta Automática de Itens no Chão
Caixas com brilho visual no cenário são coletadas automaticamente quando o jogador se aproxima (sem exigir tecla de interação):

| Item | Cor Visual Observada | Tipo de Recurso |
| :--- | :--- | :--- |
| **`9mm`** | Azul | Munição de pistola / submetralhadora |
| **`12G`** | Vermelha | Munição de espingarda |
| **`7.62`** | Amarela | Munição de fuzil / arma pesada |
| **`+HP`** | Verde | Kit médico para recuperação de vida |

### 4.5 Economia, Loja (`[B]`) e Ajuda (`?`)
- O jogador começa com **`$ 200`** e **`0` pontos**, ganhando dinheiro e pontos ao eliminar zumbis e sobreviver às ondas.
- **Nota sobre escopo observado:** não foi possível inspecionar o interior dos modais **`LOJA [B]`** e **`?`** na referência ao vivo.
- **Sugestão de implementação para a Loja (`[B]`):**
  - Pausar o jogo automaticamente ao abrir o modal.
  - Abas ou seções: **Armas** (ex.: Espingarda `12G`, Fuzil `7.62`), **Defesa** (Colete / Blindagem, Kit `+HP`), **Munição & Consumíveis** (`9mm`, `12G`, `7.62`, `+HP`, Granadas) e **Melhorias** (upgrade de `SALTO` e `EMP` do `NV. 1` em diante).
  - Validar saldo (`$`) antes da compra e atualizar o inventário/HUD em tempo real.
- **Sugestão para o modal de Ajuda (`?`):** resumo visual dos controles atuais (PC ou Celular), legenda dos ícones de munição/vida e explicação rápida do sistema de ameaça.

---

## 5. Direção Visual e Áudio

- **Paleta de UI:** fundo escuro (`#0B101B` a `#111827`), cartões com cantos arredondados e bordas sutis, destaques em **azul** (PC / ação principal), **vermelho** (selo do jogo, perigo e combate) e **verde** (vida e coleta automática), **amarelo** (loja e munição `7.62`).
- **Personagem:** silhueta azul estilizada vista de cima, envolta por um círculo tracejado, com braços/arma orientados para a mira e feixe laser vermelho.
- **Inimigos:** zumbis verdes vistos de cima com braços estendidos e etiqueta de nível acima da cabeça (`Nv.1`).
- **Efeito 2.5D no Canvas:** desenhar cada obstáculo em 3 camadas:
  1. Sombra deslocada em direção fixa (ex.: `dx = +8, dy = +10`) com opacidade reduzida.
  2. Faces laterais com tom mais escuro (efeito de altura/extrusão).
  3. Face superior levemente deslocada para cima/esquerda em relação à base.
- **Áudio (Web Audio API ou Howler.js):** efeitos sonoros curtos para disparo, recarga, impacto, coleta de item, pulso EMP, explosão de granada, início de onda e fim de jogo, com botão de mudo no topo direito.

---

## 6. Arquitetura Técnica Recomendada

### 6.1 Stack Sugerida
- **Frontend / UI:** React + TypeScript + Vite + Tailwind CSS (para os modais, HUD responsiva, Loja e Tela de Game Over).
- **Motor do Jogo:** HTML5 `<canvas>` 2D com loop desacoplado do React (`requestAnimationFrame` + cálculo de `dt` limitado a `0.05s` para evitar saltos de física ao trocar de aba).
- **Persistência local:** `localStorage` para salvar:
  - Preferência de plataforma (`pc` ou `mobile`) quando *"Lembrar preferência"* estiver marcado.
  - Estado de áudio (ligado/mudo).
  - Recordes pessoais (maior pontuação, maior onda, maior tempo).

### 6.2 Estrutura de Pastas
```text
src/
├── main.tsx
├── App.tsx                     # Orquestra estado de tela (menu, jogo, loja, gameover)
├── game/
│   ├── types.ts                # Tipos de entidades, armas, itens e HUD
│   ├── constants.ts            # Balanceamento (armas, custos, níveis de ameaça)
│   ├── engine.ts               # Loop principal, física, colisões e spawns
│   ├── renderer.ts             # Desenho 2.5D (grade, sombras, obstáculos, laser, FX)
│   ├── input.ts                # Teclado/mouse (PC) e joystick/botões (Mobile)
│   ├── mapGenerator.ts         # Geração modular de setores (Setor [x, y])
│   ├── audio.ts                # Efeitos sonoros e controle de mute
│   └── collision.ts            # Colisão círculo-AABB, círculo-círculo e raycast
└── components/
    ├── PlatformModal.tsx       # Modal "ESCOLHA SUA PLATAFORMA"
    ├── HudOverlay.tsx          # HUD dos 4 cantos + barra de Ameaça Zumbi
    ├── MobileControls.tsx      # Joystick virtual e botões touch
    ├── ShopModal.tsx           # Menu LOJA [B]
    ├── HelpModal.tsx           # Menu de ajuda (?)
    └── GameOverModal.tsx       # Tela "VOCÊ FOI ELIMINADO"
```

### 6.3 Modelos de Dados Base (TypeScript)
```ts
export type PlatformMode = 'pc' | 'mobile';
export type AmmoType = '9mm' | '12G' | '7.62';

export interface Weapon {
  id: string;
  name: string;
  ammoType: AmmoType;
  fireMode: 'semi' | 'auto';
  damage: number;
  fireRateMs: number;
  magSize: number;
  magCurrent: number;
  reserveAmmo: number;
  reloadMs: number;
  spreadRad: number;
  pellets?: number;
}

export interface Player {
  x: number;
  y: number;
  angle: number;
  radius: number;
  speed: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  money: number;
  score: number;
  kills: number;
  grenades: number;
  jumpLevel: number;
  jumpCooldown: number;
  empLevel: number;
  empCooldown: number;
  weapons: Weapon[];
  activeWeaponIndex: number;
}

export interface Zombie {
  id: string;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  level: number;
  attackCooldown: number;
}

export interface LootItem {
  id: string;
  x: number;
  y: number;
  kind: AmmoType | 'hp';
  amount: number;
}

export interface MatchStats {
  wavesSurvived: number;
  zombiesKilled: number;
  shotsFired: number;
  shotsHit: number;
  itemsCollected: number;
  survivalSeconds: number;
  totalScore: number;
}
```

### 6.4 Ciclo de Atualização (Game Loop)
1. **Ler entrada** (`WASD` + mouse ou joystick virtual + auto-aim).
2. **Atualizar jogador** (movimento com colisão contra obstáculos 2.5D, cooldown de `SALTO` e `EMP`, recarga de arma, disparo).
3. **Atualizar projéteis e explosões** (detecção de colisão com zumbis e caixas, contagem de `shotsFired` / `shotsHit` para precisão).
4. **Atualizar zumbis** (spawn da onda, perseguição ao jogador, separação entre inimigos para não empilharem, ataque ao encostar).
5. **Processar coleta automática** (verificar distância entre jogador e `LootItem`; se menor que o raio de coleta, aplicar recurso e incrementar `itemsCollected`).
6. **Atualizar progressão** (verificar se os pontos atingiram o próximo nível de `AMEAÇA ZUMBI` `Nv. 1 → 8` e se a onda foi concluída).
7. **Renderizar frame** no `<canvas>` e enviar snapshot resumido da HUD para o React (evitar `setState` a 60 FPS; atualizar em ~10–15 Hz ou apenas quando valores mudarem).

---

## 7. Roadmap de Implementação (MVP)

1. **Fase 1 — Núcleo jogável:** tela de seleção de plataforma, `<canvas>` com grade `Setor [+0, +0]`, obstáculos 2.5D com sombra, movimentação `WASD`, mira laser vermelha e tiro com `Pistola 9mm`.
2. **Fase 2 — Combate e ondas:** spawn de zumbis `Nv. 1`, dano, morte, queda de loot (`9mm`, `12G`, `7.62`, `+HP`), coleta automática, onda 1 (`BOTS`) e barra de ameaça (`NV. 1 / 8`).
3. **Fase 3 — Habilidades e HUD:** `SALTO [ESPAÇO]`, `EMP [Q]`, `GRANADA [G]`, HUD completa nos 4 cantos e topo central, tela de Game Over com estatísticas e botão `Jogar Novamente`.
4. **Fase 4 — Economia e Mobile:** modal `LOJA [B]`, modal de ajuda `?`, controles touch (`MobileControls.tsx`) com mira automática, áudio com mute e persistência no `localStorage`.
5. **Fase 5 — Polimento e expansão:** transição entre setores modulares adjacentes, variantes de zumbis até `Nv. 8`, feedback de impacto (*hit flash*, partículas, leve tremor de câmera) e balanceamento de preços.

---

## 8. Checklist de Verificação / QA

- [ ] Preferência de plataforma (`PC` / `Mobile`) é salva e pode ser alternada a qualquer momento durante a partida.
- [ ] Mira laser vermelha para corretamente ao atingir obstáculos 2.5D ou zumbis.
- [ ] Coleta automática funciona ao aproximar-se de `9mm`, `12G`, `7.62` e `+HP`.
- [ ] Cooldowns de `SALTO`, `EMP` e contagem de `GRANADA` refletem corretamente na HUD.
- [ ] A taxa de precisão (`%`) no Game Over calcula corretamente `shotsHit / shotsFired * 100` (evitando divisão por zero).
- [ ] Desempenho estável em 60 FPS no desktop e boa usabilidade por toque em telas menores.
