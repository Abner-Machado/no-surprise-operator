# Checklist de revisão do operador

Use este arquivo antes de abrir o PR e de novo na revisão.
Item sem resposta "sim" é item para corrigir, não para justificar.

## Desenho da CRD

- [ ] spec guarda só intenção do usuário
- [ ] status guarda só fato observado pelo operador
- [ ] versão da CRD segue v1alpha1, v1beta1, v1 com plano de promoção
- [ ] mudança de significado de campo vem com versão nova e conversão
- [ ] validação de campo está em schema ou CEL, antes de webhook
- [ ] todo campo da spec tem descrição com exemplo para `kubectl explain`
- [ ] CRD tem poucos campos e cada campo tem caso de uso real

## Comportamento do reconciliador

- [ ] reconcile roda duas vezes sem mudar nada na segunda
- [ ] nenhum estado necessário vive em variável de pacote ou mapa
- [ ] objeto desejado é montado completo antes de qualquer escrita
- [ ] escrita em filho usa server-side apply com field manager próprio
- [ ] erro retornado volta para backoff, sem requeue fixo disfarçado
- [ ] `RequeueAfter` aparece só onde existe checagem periódica planejada

## Dono, limpeza e deleção

- [ ] todo filho tem owner reference para o recurso pai
- [ ] finalizer existe apenas para limpeza fora do cluster
- [ ] recurso externo "não encontrado" remove o finalizer mesmo assim
- [ ] deleção do pai remove filhos pelo garbage collector

## Status, eventos e logs

- [ ] conditions seguem o padrão Ready, Progressing e Degraded
- [ ] toda condition tem `observedGeneration` preenchido
- [ ] evento do Kubernetes só em mudança visível ou falha acionável
- [ ] log é estruturado, com namespace, nome e generation
- [ ] nenhum valor de segredo aparece em log, evento ou status

## Permissão, escala e operação

- [ ] RBAC foi gerado de marcadores e o diff foi revisado neste PR
- [ ] nenhuma permissão usa curinga sem justificativa escrita
- [ ] leader election está ligada no manager
- [ ] deployment do operador roda com no mínimo duas réplicas
- [ ] métricas do controller estão expostas no endpoint padrão

## Teste e upgrade

- [ ] teste de reconcile roda contra API server real via envtest
- [ ] teste cobre criação, ajuste por mudança de spec e deleção
- [ ] suíte em kind exercita a CR criada pela versão anterior
- [ ] release notes descrevem mudança de comportamento entre versões
