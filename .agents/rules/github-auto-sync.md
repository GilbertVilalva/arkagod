---
trigger: always_on
---

# ArkaGod — Sincronização Automática com GitHub

- Repositório oficial: `https://github.com/GilbertVilalva/arkagod` (`origin`, branch `main`).
- Sempre que finalizar alterações de código ou assets no projeto **ArkaGod** (após validar testes e `npm run build` sem erros), execute também o fluxo de versionamento e envio ao GitHub:
  1. Verifique `git status -s` para garantir que nenhum segredo, `.keystore`, `.env`, `node_modules/` ou pasta de build temporária esteja sendo incluído.
  2. Faça `git add -A` e `git commit -m "<tipo>(<escopo>): <resumo conciso>"`.
  3. Faça `git push origin main` (em comando separado fora do sandbox se necessário para credenciais HTTPS).
- Informe ao usuário o hash curto do commit e confirme o envio para `GilbertVilalva/arkagod`.
