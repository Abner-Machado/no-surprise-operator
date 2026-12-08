# Operador Kubernetes que não surpreende ninguém

![no-surprise-operator](docs/banner.png)

Guia prático, em português, para construir operadores com
`Kubebuilder` e `controller-runtime` que se comportam do mesmo jeito
na primeira execução e na centésima.

Este repositório reúne o gosto de um engenheiro de plataforma que quer
reconciliadores previsíveis: dado o estado desejado escrito na CRD e o
estado atual dos objetos, o operador calcula a diferença, aplica só o
necessário e volta. Sem estado escondido, sem efeito colateral
surpresa, sem estado guardado na memória do processo.

## Para quem é este guia

- Quem está escrevendo o primeiro operador em Go.
- Quem já tem um operador e quer revisar o desenho da CRD.
- Quem revisa PR de reconciliador e precisa de um critério objetivo.
- Times que operam em produção e não podem pagar por comportamento
  criativo do controlador às três da manhã.

## A ideia em uma frase

crd guarda intenção. status guarda fato. O reconciliador lê os dois,
compara com o cluster e fecha a diferença com o menor número de
mudanças possível.

Se rodar duas vezes seguidas sobre o mesmo estado, a segunda execução
não muda nada. Essa é a régua que atravessa todo o guia.

## Quando escrever um operador

Escreva um operador quando o recurso tem lógica de ciclo de vida de
verdade: criar filhos em ordem, reagir a spec nova, limpar recurso
externo na deleção, reportar progresso com condições.

Se o problema é só renderizar configuração, use `Helm` ou `Kustomize`.
Menos código, menos superfície de erro, manutenção mais barata.
Operador para escrever `ConfigMap` com valor diferente é exagero.

## Mapa dos princípios

Confiança é a nota declarada na fonte deste guia, de 0 a 1.

| Nº | Princípio | Confiança |
| ---- | ----------- | ----------- |
| 1 | Kubebuilder e controller-runtime, sem filas manuais | 0,90 |
| 2 | Operador só quando há lógica de ciclo de vida | 0,85 |
| 3 | spec é desejo, status é fato observado | 0,95 |
| 4 | Versione a CRD desde o começo e converta com cuidado | 0,85 |
| 5 | Valide com schema e CEL antes de webhook | 0,85 |
| 6 | Reconcile idempotente: ler, comparar, aplicar | 0,95 |
| 7 | Nada de estado na memória entre reconciles | 0,90 |
| 8 | Dono em todo objeto filho, via owner reference | 0,90 |
| 9 | Finalizer só para o que fica fora do cluster | 0,90 |
| 10 | Server-side apply com field manager próprio | 0,80 |
| 11 | Conditions padrão com observedGeneration | 0,90 |
| 12 | Erro volta com backoff; requeue programado é exceção | 0,85 |
| 13 | Observe filhos com Owns e filtre ruído | 0,80 |
| 14 | Events do Kubernetes só para o que importa | 0,75 |
| 15 | Leader election ligada, mínimo de duas réplicas | 0,85 |
| 16 | RBAC mínimo, gerado por marcadores e revisado | 0,90 |
| 17 | Teste com envtest e suíte e2e em kind | 0,85 |
| 18 | Métricas do controller e contadores por tipo | 0,80 |
| 19 | Log estruturado, sem valor de segredo no log | 0,90 |
| 20 | Caminho de upgrade sem quebrar CR antiga | 0,85 |
| 21 | Documente cada campo da spec com exemplo | 0,75 |
| 22 | Poucas CRDs boas, sem dezena de botões opcionais | 0,70 |

Texto completo, um por um, em
[principios-operador-kubernetes.md](principios-operador-kubernetes.md).

## Estrutura do repositório

```text
.
|-- README.md
|-- principios-operador-kubernetes.md
|-- checklist-de-revisao.md
|-- exemplos/
|   |-- crd-webapp.yaml
|   |-- rbac-minimo.yaml
|   `-- snippets-reconciler.go
`-- .github/
    `-- pull_request_template.md
```

## Como usar este guia

1. Leia os princípios de 1 a 6. Eles definem o desenho da CRD e o
   comportamento básico do reconciliador.
2. Aplique os princípios de 7 a 16 no código. Eles cuidam de dono,
   limpeza, condições, permissões e alta disponibilidade.
3. Feche com os princípios de 17 a 22: teste, métrica, log, upgrade
   e documentação voltada para quem usa `kubectl explain`.
4. Antes de abrir o PR, rode o
   [checklist-de-revisao.md](checklist-de-revisao.md) item por item.

Os arquivos em `exemplos/` são referências de leitura. O
`crd-webapp.yaml` mostra a separação entre spec e status com schema e
CEL. O `snippets-reconciler.go` mostra o esqueleto de um
reconciliador idempotente. O `rbac-minimo.yaml` mostra o tamanho de
uma permissão enxuta, limitada a um recurso.

## Conceitos que sustentam tudo

### spec e status

`spec` é a intenção do usuário, escrita na CRD. `status` é o fato
observado pelo operador, escrito pelo operador. Misturar os dois é a
fonte mais comum de surpresa: o usuário perde a referência do que
pediu e o operador perde a referência do que encontrou.

### Idempotência

Idempotente é a operação que pode rodar N vezes com o mesmo
resultado. No reconciliador, isso significa: ler o estado atual,
montar o estado desejado, aplicar a diferença e retornar. Se a
diferença é zero, nenhuma escrita acontece.

### Termos técnicos mantidos

Este guia usa os termos do ecossistema sem traduzir nome próprio:
`spec`, `status`, `reconcile`, `owner reference`, `finalizer`,
`conditions`. Na primeira menção, cada termo vem explicado em
português. Depois disso, o nome técnico vale como está.

## Autoria e licença

Autor: Abner Machado, <https://github.com/Abner-Machado>

Publicado sob a [Licença MIT](LICENSE). Este texto foi preparado para
publicação direta no GitHub, sem etapa de build.
