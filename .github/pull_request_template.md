## O que muda

Descreva a mudança em uma ou duas frases, começando pelo efeito no
cluster e não pelo nome do arquivo.

## Tipo da mudança

- [ ] Nova CRD ou nova versão de CRD
- [ ] Mudança de comportamento do reconciliador
- [ ] Novo campo de spec
- [ ] Correção de bug
- [ ] Documentação

## Checklist do operador

- [ ] Passei pelo checklist-de-revisao.md item por item
- [ ] spec e status continuam separados
- [ ] reconcile continua idempotente
- [ ] RBAC continua mínimo e o diff foi revisado
- [ ] conditions têm observedGeneration
- [ ] teste contra API server real cobre o caminho alterado

## Risco e reversão

Descreva o que quebra se esta mudança estiver errada e como voltar
atrás: deploy anterior do controller, versão anterior da CRD ou
conversão de volta, conforme o caso.
