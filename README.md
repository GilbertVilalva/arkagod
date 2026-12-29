# ⚡ ARKAGOD — Destruidor de Deuses

Jogo estilo **Arkanoid** com temática mitológica grega desenvolvido em **TypeScript + HTML5 Canvas + Capacitor** para **Android** e **Web**.

## Estrutura de Fases

### Fase I — Domínio de Zeus (33 Níveis)
- **32 Níveis Únicos (12 colunas)** com progressão crescente de velocidade, densidade de blocos e formações temáticas (Portões do Olimpo, Asas da Águia, Raio Partido, Coroa do Olimpo, Labirinto Celeste, Olho da Tempestade, etc.).
- **Mecânica Exclusiva de Zeus (Níveis 1–32)**: raios aleatórios caem das nuvens com aviso visual e sonoro — se o raio atingir a barra Égide, o jogador perde **1 vida**. A frequência, velocidade de aviso e chance de raios duplos aumentam gradualmente até o nível 32.
- **Nível 33 — Chefão Final: ZEUS, Senhor dos Raios**: batalha épica contra Zeus (sem raios aleatórios do céu — Zeus possui mecânicas próprias de escudos orbitais, orbes de trovão e lanças divinas).
- **Fundo Temático de Zeus**: céu tempestuoso do Monte Olimpo, nuvens em movimento, silhueta do templo grego, colunas dóricas e relâmpagos ambientes.
- **Power-ups Balanceados e Raros**: taxa de drop reduzida e limite máximo por nível para manter o desafio estratégico.

## Como rodar no navegador

```bash
npm install
npm run dev
```

## Como gerar o projeto Android (APK) com Capacitor

```bash
npm run build
npm run cap:sync
npm run cap:open:android
```
