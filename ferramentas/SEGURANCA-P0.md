# Segurança P0 — identidade do App do Aluno

O código de 4 dígitos localiza o cadastro, mas não autoriza acesso. O acesso privado depende do UID anônimo do Firebase, aprovado individualmente pela Gestão depois de confirmação externa com o aluno (por exemplo, WhatsApp).

A implementação preserva a arquitetura modular atual: `app-gestao/index.html` continua leve e a lógica fica em `app-gestao/lib/app-gestao.js`.

## Caminhos
```text
jvtenis-app-publico/       # compartilhado, sem cadastro individual
aluno_vinculos/<uid>/      # UID autorizado -> aluno
alunos_privados/<uid>/     # dados privados daquele UID
fila_vinculos/<uid>/       # solicitação de novo aparelho
```

A grade compartilhada contém apenas ocupado/bloqueio e, quando aplicável, o motivo controlado `chuva`. Nome, código, categoria pessoal e motivo livre ficam fora.

## Migração controlada do PR #332

No cadastro fiscal, a Gestão preserva o perfil privado e cria o cadastro sem autorizar o UID. O aluno recebe o código da academia e solicita um vínculo; a Gestão confirma a identidade por canal externo antes de autorizar.

A versão 2026-12-31-1 elimina a leitura do legado no Aluno. Para abrir o painel privado é preciso confirmar o vínculo online. A Gestão publica em uma atualização atômica o resumo, os blocos por aparelho e uma cópia antiga sem cadastros. Se falhar a leitura dos vínculos, permanece a publicação anterior, que pode ainda ser a versão antiga com dados pessoais. Atualizar os arquivos do site sozinho não saneia o banco.

1. Antes do lançamento, guardar em local privado uma exportação do Realtime Database e das regras em uso. Verificar a restauração em projeto de teste. Não versionar a exportação.
2. Conferir em Segurança e dados o total de ativos, vínculos, ausentes e pedidos. Confirmar externamente cada aparelho atual. Não inferir uso recente por uma aprovação antiga. Conferir duplicatas, códigos inválidos e inativos. Testar primeiro uma conta de ensaio e uma troca de celular.
3. Após validar o PR, atualizar todas as instalações da Gestão com permissão de publicar e fechar abas antigas. Confirmar a sincronização antes de republicar. Conferir que a cópia legada tem zero alunos e que os aparelhos aprovados veem apenas o próprio saldo e agenda. O ranking ainda exibe nomes esportivos dos participantes para registrar resultados. Verificar essa finalidade antes da liberação.
4. A regra estrita requer validação em emulador e confirmação de cobertura em aparelhos reais. Comparar com a regra vigente antes de publicar. Testar leitura cruzada negada, revogação, agendamento, cancelamento, sincronização e ranking.
5. Em caso de falha, suspender novas publicações, preservar o banco e corrigir a versão por PR. Não voltar a usar um publicador que envie o cadastro completo. Se necessário restaurar a regra salva somente depois de garantir que a cópia antiga está saneada e que nenhum cliente antigo pode regravá-la. Não restaurar saldos sobre lançamentos novos.

## App Check — ativação preparada, chave pendente

O código aceita a chave pública reCAPTCHA v3 e ativa a proteção antes do
acesso ao banco, inclusive na instância anônima do teste de conexão.
Os campos ainda estão vazios. A ativação no console e a emissão de tokens
válidos não foram confirmadas nesta etapa.

Siga [APP-CHECK.md](APP-CHECK.md). Comece em monitoramento. A exigência depende
também de adaptar o site público e a leitura REST do teste de conexão.
App Check não substitui aprovação de aparelho, login nem regras de acesso.

## Verificação
```sh
bash ferramentas/checar-tudo.sh
```
A suíte mantém os testes locais, inclusive multi-professor e casos P0. Ela não consulta nem comprova as regras publicadas no Firebase.
