# Changelog

Toda mudança relevante do no-surprise-operator é registrada neste
arquivo. O formato segue o Keep a Changelog.
As versões seguem o Semantic Versioning.

## [1.0.0] - 2026-12-08

### Adicionado

- 22 princípios de operador Kubernetes previsível, com prática e erro
  comum em cada um, em `principios-operador-kubernetes.md`.
- Checklist de revisão para desenho de CRD, reconciliador, RBAC e
  upgrade, em `checklist-de-revisao.md`.
- Exemplo de CRD com separação entre `spec` e `status`, schema e
  validação CEL, em `exemplos/crd-webapp.yaml`.
- Exemplo de RBAC mínimo, limitado por recurso, em
  `exemplos/rbac-minimo.yaml`.
- Esqueleto de reconciliador idempotente em
  `exemplos/snippets-reconciler.go`.
- Gerador do banner do repositório em TypeScript, sem dependência,
  em `tools/banner.ts`.
- Integração contínua com lint de markdown e parse dos manifestos.

### Notas

- Os exemplos são referência de leitura. O arquivo Go usa os pacotes
  do `controller-runtime` e não traz `go.mod`, então ele não compila
  sozinho fora de um projeto de operador.
- Publicado sob a Licença MIT.
