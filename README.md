# Botanarede SDK — Hello World

Consumidor vivo, playground e canário do **Botanarede SDK**
(`botanarede/sdk`, produto principal, com clientes já em produção).

Este repositório existe para:

1. **Customizar e testar** os recursos da SDK como um consumidor real faria —
   só `site.json` declarativo, sem atalhos internos.
2. **Expor** o resultado de forma segura como site estático (GitHub Pages
   primeiro, depois Cloudflare Pages e Netlify; ver
   [docs/DEPLOY-STUDY.md](docs/DEPLOY-STUDY.md)).
3. **Propor novos recursos** da SDK a partir de fricção real de uso, via issue
   e PR em `botanarede/sdk` — nunca mexendo na SDK a partir daqui.

## Como funciona

- O conteúdo vive em `site.json` (documento do tenant): a SDK valida, resolve
  os componentes e renderiza uma pasta estática `out/` pela CLI `botanarede`.
- O motor de render embute React/react-dom (render no servidor + hidratação no
  navegador). O projeto consumidor declara só `@botanarede/sdk` e `zod`.
- A versão da SDK é **pinada exatamente** (hoje `0.1.3`, commit
  `147f15b`). Bump de SDK é PR separado e revisável, para o canário apontar
  regressões com precisão.

## Estado da distribuição (importante)

O pacote `@botanarede/sdk` ainda é `private: true` e não está publicado em
registry nenhum. O fluxo suportado é tarball vendorado com SHA-256 comitado
neste repositório (sem GitHub Packages, sem npm dist-tag, sem tag `v*`):

```bash
# 1. instalar e buildar o site (o tarball já está em vendor/)
corepack pnpm install --frozen-lockfile
corepack pnpm build   # botanarede build -> out/ + out/version.json
corepack pnpm smoke   # verifica artefatos mínimos + hash do tarball
corepack pnpm dev     # serve localmente para customizar
```

**Origem do tarball**: SDK commit `147f15bf767df6d15923e05e3df01e095b652eb8` (versão 0.1.3), empacotado no repositório `botanarede/sdk` com: `pnpm install --frozen-lockfile && pnpm build && pnpm pack`, e o `botanarede-sdk-0.1.3.tgz` resultante renomeado para `botanarede-sdk-0.1.3-147f15b.tgz`. SHA-256 do tarball: `58f7e10205446b0b3c636a7dd2100b743127566d6bd7e1b793c4963c6085fbac`.

Requisitos: Node >= 22.12, pnpm 10.13.1 (via corepack).

## Governança

- `main` protegida: mudanças entram por PR com CI verde e revisão humana.
- Agentes contribuidores trabalham em branches `agent/<issue>-<slug>`, abrem
  PR e **nunca** fazem merge nem deploy; o merge é do mantenedor.
- Deploy é artefato imutável por SHA, publicado com aprovação; rollback é
  republicar a release anterior.
- Nenhum segredo neste repo: tokens vivem no ambiente/CI, com escopo mínimo.

Detalhes em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) e o protocolo de
delegação em [docs/AGENT-PROTOCOL.md](docs/AGENT-PROTOCOL.md).
