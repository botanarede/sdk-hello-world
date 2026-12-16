# Botanarede SDK — Hello World

Consumidor vivo, playground e canário do **Botanarede SDK**
(`botanarede/sdk`, produto principal, com clientes rodando no projeto legado).

Este repositório existe para:

1. **Customizar e testar** os recursos da SDK como um consumidor real faria —
   só `site.json` declarativo, sem atalhos internos.
2. **Expor** o resultado de forma segura (site estático atrás de Cloudflare
   Tunnel + Access, enquanto for playground).
3. **Propor novos recursos** da SDK a partir de fricção real de uso, via issue
   e PR em `botanarede/sdk` — nunca mexendo na SDK a partir daqui.

## Como funciona

- O conteúdo vive em `site.json` (documento do tenant): a SDK valida, resolve
  os componentes e renderiza uma pasta estática `out/` pela CLI `botanarede`.
- O motor de render embute React/react-dom (render no servidor + hidratação no
  navegador). O projeto consumidor declara só `@botanarede/sdk` e `zod`.
- A versão da SDK é **pinada exatamente** (hoje `0.1.2`, commit
  `e9759ca1374393ce13e51b24ed4b49d0e86b7504`). Bump de SDK é PR separado e
  revisável, para o canário apontar regressões com precisão.

## Estado da distribuição (importante)

O pacote `@botanarede/sdk` ainda é `private: true` e não está publicado em
registry nenhum, e o repo da SDK não tem script `prepare` — ou seja,
dependência git direta **não** builda. Até a publicação (alvo: GitHub Packages
privado, a partir da CI da SDK em tag de release), o fluxo suportado é:

```bash
# 1. checkout irmão da SDK, no commit pinado, build + pack
git clone https://github.com/botanarede/sdk.git ../sdk
git -C ../sdk checkout e9759ca1374393ce13e51b24ed4b49d0e86b7504
(cd ../sdk && corepack pnpm install --frozen-lockfile && corepack pnpm build && corepack pnpm pack --pack-destination ../sdk-hello-world/vendor)

# 2. instalar e buildar o site
corepack pnpm install
corepack pnpm build   # botanarede build -> out/ + out/version.json
corepack pnpm smoke   # verifica artefatos mínimos
corepack pnpm dev     # serve localmente para customizar
```

Requisitos: Node >= 22.12, pnpm 10.13.1 (via corepack).

## Governança

- `main` protegida: mudanças entram por PR com CI verde e revisão humana.
- Agentes (Hermes, conta `ralecabgames`) trabalham em branches
  `agent/<issue>-<slug>`, abrem PR e **nunca** fazem merge nem deploy.
- Deploy é artefato imutável por SHA, publicado com aprovação; rollback é
  voltar o symlink para a release anterior.
- Nenhum segredo neste repo: tokens vivem no ambiente/CI, com escopo mínimo.

Detalhes em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) e o protocolo de
delegação em [docs/AGENT-PROTOCOL.md](docs/AGENT-PROTOCOL.md).
