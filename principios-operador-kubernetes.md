# Princípios do operador Kubernetes previsível

Este arquivo expande, um por um, os 22 princípios do mapa no
[README.md](README.md). Cada princípio traz o enunciado, a explicação
do porquê, a prática recomendada e o erro mais comum.

A confiança indicada é a nota declarada na fonte, em escala de 0 a 1.
Ela serve para ordenar a leitura: princípios com nota alta são os
que mais evitam incidente em produção.

## 1. Construa com Kubebuilder e controller-runtime

Confiança declarada: 0,90

O `Kubebuilder` gera a estrutura do projeto, os marcadores de RBAC,
o esqueleto do controller e os alvos de make. O `controller-runtime`
oferece o manager, o cache, a fila de trabalho e o tratamento de
erro já testados em produção por muita gente.

### Na prática

- Gere o projeto com o Kubebuilder e aceite as convenções dele.
- Use o manager do controller-runtime para cache e leader election.
- Estenda o esqueleto gerado. Trocar o motor por baixo do projeto é retrabalho.

### Erro comum

Escrever informer próprio e fila própria. O resultado costuma ser
duas implementações do mesmo comportamento, com a sua cheia de
detalhes que a biblioteca já resolveu: retry, métrica, shutdown.

## 2. Operador só quando há lógica de ciclo de vida

Confiança declarada: 0,85

Operador é código rodando sem parar assistindo o cluster. Esse custo
só se paga quando existe lógica de ciclo de vida para executar:
ordem de criação, reação a mudança de spec, limpeza externa na
deleção, progresso reportado em condições.

### Na prática

- Desenhe o ciclo de vida no papel antes de escrever código.
- Se o trabalho é só montar YAML com valores, use Helm ou Kustomize.
- Se o trabalho é reagir a eventos e corrigir desvio, é operador.

### Erro comum

Vestir um renderizador de template com nome de operador. O time
herda um processo, um Pod e um pedido de suporte para fazer o que
um `kubectl apply -k` já fazia sem ninguém acordar de madrugada.

## 3. spec é desejo, status é fato observado

Confiança declarada: 0,95

A `spec` pertence ao usuário: é a intenção declarada na CRD.
O `status` pertence ao operador: é o fato observado no cluster.
Escrever intenção no status apaga a referência do que foi pedido e
quebra qualquer comparação honesta entre desejo e realidade.

### Na prática

- Usuário escreve somente em `spec`.
- Operador escreve em `status` e nos objetos filhos que ele possui.
- O reconciliador lê os dois e converge o real para o desejado.

### Erro comum

Guardar em status o valor que o usuário escreveu na spec, só para
"facilitar" a leitura no controller. Quando a spec muda, ninguém
mais sabe qual dos dois valores manda no comportamento.

## 4. Versione a CRD desde o começo

Confiança declarada: 0,85

Comece em `v1alpha1`. Promova para `v1beta1` quando o desenho
estiver estável o bastante para prometer compatibilidade. Promova
para `v1` quando a API puder ser mantida por anos.

### Na prática

- Nunca mude o significado de um campo em silêncio.
- Campo novo entra como opcional, com default documentado.
- Antes de mudar significado, crie a versão nova.
- Adicione webhook de conversão entre as versões servidas.

### Erro comum

Mudar o formato de um campo na mesma versão e esperar que todo
cluster atualize junto. Cluster em versão antiga lê o campo novo,
interpreta errado e age sobre um valor que ninguém pediu.

## 5. Valide com schema e CEL antes de webhook

Confiança declarada: 0,85

Marcadores de schema do Kubebuilder viram validação OpenAPI na CRD.
Regras CEL expressam relação entre campos sem código extra rodando
no caminho de escrita. Os dois mecanismos barram valor inválido na
porta de entrada, com erro legível para quem escreveu a CRD.

### Na prática

- Use marcadores para limite mínimo, limite máximo e padrão.
- Use CEL para regra que compara um campo com outro campo.
- Marque campo imutável onde a troca não tem volta segura.

### Erro comum

Pular direto para um admission webhook próprio, com lógica, teste e
ponto único de falha, para validar uma regra que uma linha de CEL
resolvia na hora da escrita.

## 6. Reconcile idempotente, sempre

Confiança declarada: 0,95

Idempotência é a propriedade central do reconciliador. Ler o estado
atual, montar o desejado, comparar, aplicar só a diferença e
retornar. Rodar de novo sobre o mesmo estado não pode mudar nada.

### Na prática

- Monte o objeto desejado completo antes de qualquer escrita.
- Compare campo a campo com o objeto que já existe no cluster.
- Se não há diferença, retorne sem escrever nada.
- Trate erro de escrita como erro de reconcile, sem estado parcial
  escondido na memória.

### Erro comum

Incrementar contador, anexar item em lista ou gerar nome novo a
cada execução. O segundo reconcile vira uma mudança real, e o
operador passa a produzir efeito a cada volta do loop.

## 7. Nada de estado na memória entre reconciles

Confiança declarada: 0,90

A única fonte de verdade durável do operador é a API server.
Variável de pacote, mapa global e cache manual morrem junto com o
processo e divergem quando há mais de uma réplica rodando.

### Na prática

- Tudo que o reconcile precisa ler deve estar em spec, status ou
  nos objetos filhos já gravados no cluster.
- Informação derivável é recalculada a cada reconcile.
- Cache de cliente do controller-runtime é cache de leitura, não
  fonte de verdade para decisão.

### Erro comum

Guardar o último valor aplicado em um mapa do processo para
"evitar uma leitura". Na troca de réplica líder, o mapa zera e o
operador reaplica tudo como se fosse novidade.

## 8. Dono em todo objeto filho

Confiança declarada: 0,90

Owner reference liga o filho ao pai. Quando o pai é apagado, o
garbage collector do Kubernetes apaga os filhos junto. Sem esse
vínculo, objeto órfão fica para sempre no namespace.

### Na prática

- Defina o dono com `controllerutil.SetControllerReference`.
- Marque controller e block owner deletion conforme o caso de uso.
- Confira no cluster: filho sem dono é bug, não detalhe.

### Erro comum

Criar Deployment, Service e ConfigMap filhos sem dono e contar com
o finalizer para lembrar de apagar cada um na mão. O caminho feliz
funciona. O caminho de deleção interrompida deixa resíduo.

## 9. Finalizer só para o que fica fora do cluster

Confiança declarada: 0,90

Finalizer existe para executar limpeza que o Kubernetes não sabe
fazer sozinho: apagar bucket, remover registro em DNS externo,
fechar conta em provedor. Limpeza dentro do cluster já tem dono e
garbage collector cuidando dela.

### Na prática

- Adicione o finalizer antes de criar o recurso externo.
- Na deleção, execute a limpeza externa, depois remova o finalizer.
- Se o provedor externo responder "não encontrado", trate como
  sucesso e remova o finalizer do mesmo jeito.
- Nunca segure o objeto para sempre por causa de um erro externo
  que não deixa de acontecer.

### Erro comum

Deixar o finalizer preso porque a chamada externa continua
falhando. O objeto fica em `Terminating` para sempre, o namespace
não fecha, e o usuário perde a confiança no operador.

## 10. Server-side apply com field manager próprio

Confiança declarada: 0,80

Server-side apply grava no servidor a intenção declarada para um
conjunto de campos, sob um field manager nomeado. O servidor
resolve conflito campo a campo. Acaba a era do ciclo
leia-modifique-grave feito na mão.

### Na prática

- Escolha um nome de field manager e use só ele neste operador.
- Monte o objeto desejado completo e aplique com `client.Apply`.
- Deixe o servidor decidir dono de campo em conflito de escrita.
- Não acumule `client.Update` sobre objeto lido antes.

### Erro comum

Manter o par get-modify-update em objeto compartilhado com outro
controller. Dois escritores, um campo, e o último a gravar vence
em silêncio, sem ninguém ter pedido esse comportamento.

## 11. Conditions padrão com observedGeneration

Confiança declarada: 0,90

Conditions são o vocabulário comum de progresso no Kubernetes.
`Ready` diz se o recurso atende o desejo. `Progressing` diz se há
trabalho em andamento. `Degraded` diz se algo quebrou no caminho.
`observedGeneration` liga cada condição à geração da spec que ela
responde.

### Na prática

- Escreva as condições em status a cada mudança de estado.
- Preencha `observedGeneration` com a generation da spec lida.
- Revele a razão em texto curto, sem frase longa de log.
- Ferramenta de GitOps e `kubectl wait` entendem esse padrão.

### Erro comum

Inventar campo texto livre tipo `state: "quase pronto"` em status.
Ninguém fora do seu código entende o valor, e automação nenhuma
consegue esperar por uma string inventada.

## 12. Erro retorna para backoff; requeue é exceção

Confiança declarada: 0,85

Reconcile que retorna erro entra na fila de volta com backoff
exponencial do controller-runtime. Atraso cresce, pressão no
servidor cai, e o erro transitório se resolve sozinho com o tempo.

### Na prática

- Retorne o erro nu quando a ação falhou e deve ser tentada de novo.
- Use `RequeueAfter` só para checagem periódica planejada, com
  prazo escrito no código e no log.
- Não mascare erro retornando sucesso com requeue curto fixo.

### Erro comum

Trocar todo erro por `RequeueAfter: 5 * time.Second`. O loop vira
martelo batendo na API server sem pausa, e o erro real some por
trás de um retorno limpo que mente para a fila.

## 13. Observe filhos com Owns e filtre ruído

Confiança declarada: 0,80

`Owns()` registra o filho no manager para que mudança nele volte
disparando o reconcile do pai. Predicado de geração filtra evento
que não muda spec nem status relevante, como heartbeat de objeto
que o próprio operador acabou de gravar.

### Na prática

- Registre cada tipo filho com `Owns()` no builder do controller.
- Use `GenerationChangedPredicate` onde evento de status gera
  reconcile em cadeia sem mudança de intenção.
- Teste o mapa de filho para pai com objeto de exemplo.

### Erro comum

Observar filho sem `Owns()` e depender de requeue periódico para
descobrir desvio. O cluster fica minutos fora do desejado até o
relógio acordar o controller, tempo suficiente para incidente.

## 14. Events do Kubernetes só para o que importa

Confiança declarada: 0,75

Event é comunicação com o usuário do recurso, não log. Ele merece
evento quando algo muda de estado de forma visível ou quando uma
falha pede ação dele. Reconcile normal não é notícia.

### Na prática

- Elicite evento de aviso em falha que exige intervenção humana.
- Elicite evento normal em criação concluída ou troca de versão.
- Inclua o motivo curto no campo reason do evento.

### Erro comum

Emitir evento a cada reconcile. O `kubectl describe` vira museu de
ruído, o evento real afoga no meio, e ninguém olha mais para a aba.

## 15. Leader election ligada, réplicas de verdade

Confiança declarada: 0,85

Produção pede disponibilidade. Com leader election ligada, uma
réplica trabalha e as outras ficam de prontidão. Sem ela, duas
réplicas executam o mesmo reconcile e disputam a mesma escrita.

### Na prática

- Ligue leader election no manager em ambiente de produção.
- Rode no mínimo duas réplicas do operador.
- Dimensiona lease e tempo de renovação com folga para o nó cair.

### Erro comum

Subir duas réplicas "para ter alta disponibilidade" com leader
election desligada. As duas tentam escrever ao mesmo tempo e
disputam cada objeto que aparece.

## 16. RBAC mínimo, gerado por marcador e revisado

Confiança declarada: 0,90

Marcador `kubebuilder:rbac` ao lado do controller vira regra no
manifesto gerado pelo projeto. Permissão nasce pequena, nasce
documentada no código e cresce por PR revisado, nunca por
`cluster-admin` colado na pressa.

### Na prática

- Declare verbo e recurso no marcador, um escopo de cada vez.
- Revise o diff de RBAC em todo PR, como revisa código.
- Nada de curinga em verbo ou recurso sem justificativa escrita.

### Erro comum

Dar `*` em tudo para o teste passar rápido. O operador entra em
produção com chave mestra, e um bug de reconciliador vira incidente de
segurança. O estrago sai do tamanho de um erro comum de aplicação.

## 17. Teste o reconciliador contra API server real

Confiança declarada: 0,85

Mock de cliente esconde o comportamento que mais importa: schema
da CRD, default, erro de validação, conflito de escrita. O pacote
`envtest` sobe uma API server de verdade e exercita o reconciliador
contra ela, no processo de teste.

### Na prática

- Teste criação do recurso pai e dos filhos esperados.
- Teste mudança de spec gerando o ajuste correto nos filhos.
- Teste deleção do pai limpando filhos e finalizer.
- Mantenha suíte pequena em `kind` para o caminho de upgrade.

### Erro comum

Testar só a função que monta o objeto desejado, sem nunca aplicar
nada. O teste passa verde enquanto o schema da CRD rejeita o objeto
em cluster de verdade.

## 18. Métricas do controller e contagem por resultado

Confiança declarada: 0,80

O controller-runtime já expõe métricas de reconcile no endpoint
padrão. Em cima disso, contador por tipo de recurso e por resultado
responde a pergunta que importa na madrugada: quanto do erro é
transitório e quanto é defeito nosso repetindo.

### Na prática

- Mantenha o endpoint de métricas do manager ligado.
- Conte sucesso, erro retornado e requeue programado por recurso.
- Jogue as métricas no Prometheus junto do restante da plataforma.

### Erro comum

Operar no escuro, sem contador nenhum, e descobrir a taxa de erro
do reconciliador pelo volume de log no terminal do Pod.

## 19. Log estruturado, sem segredo no log

Confiança declarada: 0,90

Log do operador é lido por máquina e por gente cansada. Campo
estruturado com namespace, nome e generation permite filtrar o
reconcile exato sem adivinhar formato de frase. Valor de segredo
lido da spec ou de objeto filho nunca entra no log.

### Na prática

- Use `logr` com campos nomeados em toda chamada relevante.
- Registre namespace, nome e generation no início do reconcile.
- Redija segredo na fonte: nem monte a string com o valor.

### Erro comum

Imprimir o objeto inteiro com `fmt.Printf` para depurar. No meio do
objeto vai junto o campo com token, e o log vira o lugar mais
compartilhado do incidente.

## 20. Upgrade sem quebrar CR antiga

Confiança declarada: 0,85

Atualizar o controller não pode exigir migração manual de cada CR
no cluster. O caminho de upgrade faz parte do desenho: versão nova
convive com a antiga, conversão está testada e o rollback é um
deploy anterior, não um script de socorro.

### Na prática

- Teste a suíte em `kind` com CR criada pela versão anterior.
- Mantenha a versão antiga servida durante a transição planejada.
- Escreva no release o que muda de comportamento entre versões.

### Erro comum

Lançar controller novo que remove campo da spec sem conversão.
Cluster atualizado continua de pé, mas toda CR antiga vira leitura
quebrada ou comportamento silenciosamente diferente.

## 21. Documente cada campo da spec com exemplo

Confiança declarada: 0,75

A descrição da CRD aparece em `kubectl explain`. Campo sem
descrição útil vira suporte repetido no canal do time. Exemplo
curto dentro da descrição responde a pergunta no lugar onde a
dúvida nasce.

### Na prática

- Descreva unidade, valor padrão e efeito de cada campo.
- Inclua exemplo mínimo válido no comentário da CRD.
- Revise a descrição quando o campo muda de comportamento.

### Erro comum

Manter descrição gerada vazia do tipo "spec do recurso". O usuário
abre o `kubectl explain`, não entende nada e chama o time dono do
operador para uma pergunta que a CRD devia responder sozinha.

## 22. Poucas CRDs boas, sem botões demais

Confiança declarada: 0,70

Cada campo opcional multiplica combinação de teste e caminho de
erro. CRD enxuta, com poucos campos que o usuário precisa decidir,
envelhece melhor do que CRD gigante tentando prever todo caso de
uso de uma vez.

### Na prática

- Separe recurso com ciclo de vida próprio em CRD própria.
- Recuse campo especulativo sem caso de uso em produção.
- Agrupe configuração comum em perfil, não em botão por campo.

### Erro comum

Modelar um sistema inteiro numa CRD só, com dezenas de chave
opcional. Ninguém usa metade, todo mundo teme mexer em qualquer
parte, e cada mudança arrisca quebrar o caminho que funciona.

## Ordem de aplicação em um projeto novo

Comece pelo desenho da CRD com a separação entre spec e status.
Depois monte o reconciliador idempotente com dono, condições e
permissão mínima. Feche com teste contra API server real e com a
documentação de campo visível no `kubectl explain`.

Operador bom é o que o time esquece que existe: o cluster converge
sozinho, o log conta a história certa e ninguém é acordado por um
comportamento que saiu do trilho sem avisar.
