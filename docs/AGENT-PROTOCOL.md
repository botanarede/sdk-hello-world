# Protocolo de delegação para agentes

Como uma issue vira implementação delegada sem perder governança.
Vale para qualquer agente contribuidor, atual ou futuro.

## Pacote da tarefa (autossuficiente)

Cada run começa uma conversa nova, sem memória. O pacote enviado inclui:

- Repo, branch base e branch de trabalho `agent/<issue>-<slug>`.
- Issue com critério de aceite verificável e comandos de teste exatos.
- Escopo fechado: o que pode tocar, o que não pode, e o que fazer se travar
  (parar e reportar, nunca improvisar acesso ou segredo).
- Formato do retorno: resumo, arquivos alterados, testes rodados com saída,
  riscos e o que ficou de fora.

## Regras

1. Aprovação humana antes de cada run e antes de cada passo consequente
   (push, abrir PR, deploy). A aprovação mostra o diff/comando exato.
2. Mudanças entram só por PR. Agente nunca faz merge, nunca aprova o próprio
   PR, nunca altera `main` direto, nunca recebe segredo em prompt/log. O
   merge é do mantenedor.
3. Acesso é mínimo e temporário: só o repo da tarefa, removido ao fim quando
   não houver delegação recorrente combinada.
4. PR aberto pelo agente é revisado por humano (ou por um revisor
   independente a pedido do mantenedor) com diff e testes conferidos antes de
   qualquer merge.
5. Recurso novo da SDK nasce como issue em `botanarede/sdk` com a fricção
   observada aqui; implementação na SDK segue o mesmo protocolo, com nota de
   compatibilidade para os clientes existentes.
6. Todo run registra issue, branch, SHA, tempo, custo e resultado, para a
   decisão de delegar ser empírica, não impressão.

## Final de cada revisão

Toda revisão de PR termina com este bloco, nesta ordem:

```text
VERDICT: <SHIP | REVISE | REJECT>
REVIEWED HEAD: <sha do commit revisado>
CI: <estado dos checks nesse sha>
MUST-FIX: <itens que bloqueiam o merge, ou none>
MAY-FIX: <sugestões que não bloqueiam, ou none>
TRIGGER: <NONE | PLAN <path> | IMPLEMENT <path> | MERGED <sha>>
```

O mantenedor só faz merge quando `REVIEWED HEAD` é o head atual do PR, o CI
está verde e `MUST-FIX` está vazio.

### TRIGGER

`TRIGGER` é o sinal de início que o mantenedor dá ao agente contribuidor.
Valores:

| Valor | Significado |
|---|---|
| `NONE` | Nada novo pode começar. |
| `PLAN <path>` | Escrever o artefato de planejamento em `<path>`. |
| `IMPLEMENT <path>` | Implementar a story aprovada em `<path>`. Exige a story já mergeada com `Status: approved`. |
| `MERGED <sha>` | O PR entrou em `<sha>`. O agente pode começar o próximo passo da lista combinada. |
