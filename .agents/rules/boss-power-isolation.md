---
trigger: always_on
---

# GodBreaker — Isolamento de Superpoderes de Chefe Final

- **Regra obrigatória:** **Os subchefes NUNCA podem ter o superpoder ou a mecânica de domínio do chefe final do seu panteão** (nem de qualquer outro chefe final).
- A mecânica de domínio/ameaça do chefe final pode existir **apenas** nas **fases normais (`phase`)** do panteão (em versão balanceada/aleatória para não ficar apelativa) e no **próprio chefe final (`final_boss`)**:
  - **Grécia:** Raios de Zeus apenas nas fases normais (`zeusHazard`) e em Zeus; **nunca** em Íris, Hades, Poseidon ou Atena (`zeusHazard: null`).
  - **Mesopotâmia:** Reordenação de blocos apenas nas fases normais (`random_shuffle`, priorizando aleatoriedade) e em Marduk (`marduk_self_protect`, priorizando autodefesa); **nunca** em Pazuzu, Ishtar, Gilgamesh ou Tiamat.
  - **Aethel e futuros panteões:** O poder exclusivo do chefe final (ex.: *Relógio de Coroa* de Archon Solis) **nunca** pode ser ativado em encontros `sub_boss`.
- Sempre validar essa regra em testes automatizados ao adicionar novos panteões, subchefes ou chefes finais.
