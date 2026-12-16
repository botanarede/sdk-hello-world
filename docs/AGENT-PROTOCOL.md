# Protocolo de delegação para agentes

Como uma issue vira implementação delegada sem perder governança.
Vale para o Hermes (conta `ralecabgames`) e qualquer agente futuro.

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
2. Agente nunca faz merge, nunca aprova o próprio PR, nunca altera `main`
   direto, nunca recebe segredo em prompt/log.
3. Acesso é mínimo e temporário: só o repo da tarefa, removido ao fim quando
   não houver delegação recorrente combinada.
4. PR aberto pelo agente é revisado por humano (ou pelo Muse a pedido do
   Carlos) com diff e testes conferidos antes de qualquer merge.
5. Recurso novo da SDK nasce como issue em `botanarede/sdk` com a fricção
   observada aqui; implementação na SDK segue o mesmo protocolo, com nota de
   compatibilidade para os clientes do legado.
6. Todo run registra issue, branch, SHA, tempo, custo e resultado, para a
   decisão de delegar ser empírica, não impressão.
