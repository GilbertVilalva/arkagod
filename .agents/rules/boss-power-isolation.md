---
trigger: always_on
---

# GodBreaker — Isolamento e Presença de Superpoderes de Chefe Final

- **Regra 1 (Proibição em Subchefes):** **Os subchefes (`sub_boss`) NUNCA podem ter o superpoder ou a mecânica de domínio do chefe final do seu panteão** (nem de qualquer outro chefe final).
- **Regra 2 (Presença Obrigatória no Chefe Final):** **Todo superpoder/mecânica de domínio do chefe final que aparece nas fases normais (`phase`) do panteão DEVE obrigatoriamente aparecer também na batalha do chefe final (`final_boss`)!**
- Aplicação nos panteões:
  - **Grécia:** Raios do céu de Zeus (`zeusHazard`) aparecem nas fases normais (`phase`) **E** na batalha final contra **Zeus** (`final_boss`); **nunca** em Íris, Hades, Poseidon ou Atena (`zeusHazard: null`).
  - **Mesopotâmia:** Reordenação de blocos aparece nas fases normais (`random_shuffle`, priorizando aleatoriedade) **E** na batalha final contra **Marduk** (`marduk_self_protect`, priorizando autodefesa); **nunca** em Pazuzu, Ishtar, Gilgamesh ou Tiamat.
  - **Aethel e futuros panteões:** Toda mecânica de domínio do chefe final aplicada às fases normais deve também existir na luta contra o chefe final (ex.: *Relógio de Coroa* de Archon Solis), e **nunca** em encontros `sub_boss`.
- Sempre validar ambas as regras em testes automatizados ao adicionar novos panteões, subchefes ou chefes finais.
