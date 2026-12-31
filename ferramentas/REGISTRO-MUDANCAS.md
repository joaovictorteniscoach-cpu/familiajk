# Registro de mudanças — Gestão e App do Aluno

- Gestão: Fechamento usa um seletor nativo e mostra só o aluno escolhido. O total do mês, os dados e as ações de emissão não mudam.

- Gestão: confirmação de presença e uso da quadra na Agenda, mensalidade com formulário único e locação por minuto na Caixa. A primeira hora é o mínimo; a duração e o valor ficam visíveis antes de confirmar. Saldo só se escolhido, com estorno conjunto.

- Cadastro no modo só créditos: três escolhas principais (particular, grupo e locação); formatos ficam no detalhe. O link de MFit não é editável aqui; valores já guardados e saldos antigos não são apagados. Opções de reposição do modelo anterior ficam fora dos controles de cadastro e agenda deste modo.

Diário do que foi publicado, por quem, o que substituiu o quê e o que ficou
pendente. Mais de uma inteligência trabalha neste repositório (Claude Code e
Codex): **leia este arquivo antes de começar e acrescente uma entrada ao
terminar**, para uma não desfazer o trabalho da outra sem saber.
Sem nomes reais de alunos ou de familiares aqui (o repositório é público).

---

## 2026-12-31 · Codex: reconhecimento direto de voz no Família JK

- Família JK bloqueava por user agent iOS em modo instalado, mesmo se a API
  de fala estivesse disponível. O botão agora tenta reconhecimento diretamente
  no toque, sem esperar saudação falada, sem focar teclado automaticamente.
- Tratamento de permissão negada, ausência de API, resultado final duplicado,
  timeout, cancelamento e fim da escuta. Resposta por voz continua disponível.
  Nenhum novo serviço pago ou gravação de áudio; lançamento segue confirmação.
- Teste `testar-microfone-familia.cjs` com voz/DOM simulados aprovado.
  O microfone físico no iPhone precisa de validação depois da publicação.
- Base main `38ddfd5`; ramo `codex/jk-voz-direta-20261231`.
- Cache proposto: `jk-familia-black-gold-20261231-voz-direta`.
- Estado: preparado após publicação do relatório; depende de CI.

---

## 2026-12-31 · Codex: Família JK — exportação por categoria e ano

- Base main `ed71551`; ramo `codex/jk-export-categorias-20261231`.
- Modo anual explícito (jan–dez), total geral, gastos pessoais por titular, compartilhados/casa e empresa, e totais de entradas e saídas por categoria
  no período, por ano e por mês, com contas fixas consolidadas à parte.
  Lançamentos vêm antes dos resumos de categorias, com moradia detalhada e duplicatas por ID excluídas; coincidências sem vínculo e pagamentos sem cadastro ficam sinalizados. Faturas de cartões ficam à parte, nunca somadas novamente aos extratos. PDF, XLSX e CSV usam as mesmas tabelas; empresa e exclusões não entram
  no total familiar; histórico de controle anual não é somado ao extrato.
- Nenhuma leitura/gravação de dados reais, sem mudança na sincronização.
- Testes sintéticos de conciliação em centavos e `checar-tudo.sh` aprovados
  localmente. Teste da interface em CI antes de publicação.
- Estado: atualização preparada; publicação depende de validação do PR.
  Versão do cache proposta: jk-familia-black-gold-20261231-export-categorias.

---

## 2026-12-22 · Claude: aluno sem acesso ao app — cópia aberta volta a levar todos

O João: um aluno "não está conseguindo mais acessar o aplicativo… fala que ele não tem acesso
ainda, mas não aparece o pedido do celular dele". Versão **2026-12-22-1**.

- Causa: a mudança de 17/12 (cópia legada só com quem espera aprovação, PR #318). O aluno
  contava como "com aparelho aprovado" (algum vínculo ativo apontava para o cadastro dele) e
  saiu da cópia aberta; o celular que ele usa não abria pelo caminho seguro e, sem a cópia,
  ficou sem saída. Como o sistema já o via como aprovado, não havia pedido novo para o João.
  Não foi possível ver os dados reais daqui (Firebase fora da rede da sessão): a causa exata
  do caminho seguro falhar nesse celular não foi confirmada.
- Correção: interruptor `LEGADO_SO_PENDENTES=false` no `doPublish`; a cópia `jvtenis-app-aluno`
  volta a ser gravada com todos os alunos, sem valores, exatamente como até 17/12 (não depende
  mais da lista de aparelhos). O modo reduzido continua no código e testado, para religar só
  junto com a etapa 4 e com autorização do João. App do aluno sem mudança.
- **Efeito colateral avisado ao João:** a cópia aberta volta a ter nome, código, saldo e
  situação de todos os alunos (o risco de antes de 17/12), até a regra final.
- Teste: `testar-legado-so-pendentes-browser.cjs` (desligado = todos na cópia, sem ler a lista;
  ligado = comportamento de 17/12).

---

## 2026-12-19 · Claude: Família JK — investimentos por pessoa no Painel (pedido do João)

O João: "no total não mostrou o meu somado com o da Kassiana e quanto foi aportado por cada um".

- Painel dos investimentos, quadro "Por pessoa" (`#h-pessoas`, `invPorPessoa`/`renderPessoasInv`):
  hoje e aplicado de cada um, com ganho/perda; a soma dos dois (+ "sem dono marcado") é o Total
  investido. Global em reais pelo dólar do app; dólar parado na global vai para o dono dos ETFs
  (se for um só); aporte "fora dos saldos" vai para quem aportou ("Conjunto" meio a meio); sem
  aplicado informado, conta o valor de hoje. Substitui a linha "Nacional por pessoa" (`nacPorDono`).
- Dono ("de quem?") também na Global e na Binance (`selDono`/`setDonoInv`); `[ De quem ]` do texto
  da carteira vale para as três contas. Botão "São de: João · Kassiana" para os sem dono
  (`marcarSemDono`: pergunta com a lista e guarda versão antes).
- O quadro "Total aportado" (histórico da aba Aportes) continua como estava.
- Teste `testar-extratos-familiajk.cjs`: 81 verificações (dados fictícios).

---

## 2026-12-19 · Claude: Família JK — "[ Carteira completa ]" no texto da carteira (pedido do João)

O João: "só tenho esses ativos; o restante vendi". A importação só perguntava pelos ativos sem
dono; os marcados (B3), as outras contas, o saldo parado na global e os aportes "fora dos
saldos" continuavam somando.

- Linha `[ Carteira completa ]` no texto (`r.completa` em `lerBlocoRegras`): a pergunta "estes
  não aparecem" lista **todos** os ativos que não vieram (qualquer dono e conta, inclusive conta
  que nem veio no texto); pergunta zerar o saldo parado na global quando o texto não traz; e
  pergunta marcar os aportes "fora dos saldos" como "já na carteira" (o histórico fica). Tudo só
  depois de confirmar, com versão guardada antes (`guardarVersao`). Sem a linha, nada muda.
- Teste `testar-extratos-familiajk.cjs`: 77 verificações (dados fictícios).

---

## 2026-12-19 · Claude: Família JK — atualizar a carteira por arquivo (pedido do João)

**Pedido explícito do João para o `app-familia/`:** atualizar o app com os prints da carteira
(XP Brasil e Global, caixinhas, Binance) e a reserva em dinheiro em casa.

- Os dados reais **não** entram no código (é público): o Claude montou um arquivo de
  atualização entregue só ao João, fora do repositório, que ele abre no app.
- `leAtivoDoBloco` aceita, depois do valor, partes opcionais `| Classe | aplicado N | qtd N |
  símbolo X | de Nome`, e a seção `[ De quem ]`; quantidade e símbolo deixam a cotação
  automática seguir. Botão "📄 atualizar a carteira por arquivo" na Carteira (o mesmo
  `pickBlocoRegras` de antes). Depois de aplicar, chama `atualizarCotacoes(false)`.
- `casarCarteira`: cada ativo do app casa com uma linha só do arquivo (antes "Nubank Caixinha
  investimentos fixos" casava com a "Caixinha Turbo" recém-entrada e apagava o valor dela;
  a pergunta "estes não aparecem no arquivo" usa o mesmo casamento). O que tem dono diferente
  (ex.: posição da B3 da outra pessoa) não entra nessa pergunta. Item de exemplo casado ganha o
  nome de verdade.
- Comentários antigos do código tinham quantidades que batiam com a carteira real (exemplos
  da leitura de foto): trocados por números inventados. Continuam no histórico do Git.
- **Colar em vez de arquivo** (o João não conseguiu escolher o .txt no iPhone): botão "📋 colar a
  atualização da carteira" abre `#cartColarModal` (`abrirCarteiraColada`/`aplicarCarteiraColada`,
  mesmo `aplicaBlocoRegras`); o seletor de arquivo perdeu o filtro de tipo.
- Teste `testar-extratos-familiajk.cjs`: 76 verificações (dados fictícios).

---

## 2026-12-17 · Claude: voz do João no app do aluno (preparada, desligada) e cópia legada só com quem espera aprovação

Pedido: "Sim falando com minha voz . Sim quero a comparação . As mais criticas".
Versão **2026-12-17-1**, branch `claude/academia-app-cleanup-ayvphe`.

- **Servidor da voz** (`servidor-voz/`, Worker `jv-voz` na Cloudflare, plano grátis):
  recebe o texto da resposta, confere no Firebase se o aparelho está aprovado
  (`aluno_vinculos/<uid>/ativo` lido com o token do próprio aluno), pede o áudio à
  ElevenLabs com a voz clonada do João e devolve o mp3. Frase repetida sai guardada (não
  gasta crédito). Limites por dia: 40 por aluno e 300 no total (`wrangler.toml`); falha da
  ElevenLabs não conta. Chave e voz só como segredos (`VOZ_CHAVE`, `VOZ_ID`), nunca no
  código; registros da Cloudflare desligados (`observability`). Publicado pela Action
  `voz-cloudflare` **só quando os 4 segredos existirem**; até lá, nada vai ao ar.
- **App do aluno** (`voz-aluno.js`, bloco "Voz do João"): só liga com `VOZ_PROFESSOR_URL`
  preenchido no `index.html` (hoje **vazio = tudo como antes**). Ligado: "Voz do João" vira
  a primeira opção de "Voz deste celular", com nota de que a resposta vai pela internet;
  escolher uma voz do celular não envia nada. Reserva: sem resposta em 5 s, sem crédito,
  chave recusada, sem internet ou texto longo → voz do celular, sem travar.
  O "Fala natural" não mudou (continua igual nos dois arquivos). Gestão não usa a voz do João
  (decisão do João: só no app do aluno).
- **Item crítico de segurança (P0):** a cópia legada `jvtenis-app-aluno` (que qualquer
  aparelho com login anônimo consegue ler enquanto a regra `etapa3` vale) passa a levar só os
  alunos que **ainda esperam aprovação** (`publicacaoLegadaEnxuta(pub, aprovados)`,
  `codigosComAppAprovado`, `gradeLegadaSoPendentes`); horários dos aprovados viram "ocupado"
  sem nome nem código, e nenhuma lista de códigos vai junto. Se a Gestão não conseguir ler
  os vínculos na hora (leitura direta, não a guardada), **não grava** a cópia aberta (fica a
  anterior) e avisa uma vez (`avisarLegadoAdiado`); nunca volta a levar todos (revisão do PR
  #318). Vínculo revogado não conta como aprovado.
  **Efeito colateral avisado:** aluno já aprovado que trocar de celular vê "Não achei este
  código. Se você já usa o app em outro celular, este aparelho pediu acesso: aguarde o João
  aprovar…" (`soPendentes` + `VINCULO_ESTADO` no `entrar()`), em vez de entrar pela cópia aberta. Regras do Firebase não mudaram; `etapa4` continua esperando o João.
- Privacidade (`app-aluno/privacidade.html` e `site/privacidade.html`): Cloudflare e
  ElevenLabs citados como serviços usados.
- Passo a passo do João: `ferramentas/VOZ-DO-JOAO.md` (conta, gravação, chave com limite,
  segredos, rodar a Action, amostra antes de ligar). `SEGURANCA-P0.md` atualizado.
- Ainda dependem do João: chave do App Check, liberar a regra `etapa4`, decisão sobre o
  repositório público.
- Testes novos (no `validar-pr`): `testar-servidor-voz.mjs` (12), `testar-voz-do-joao-browser.cjs`
  (8), `testar-legado-so-pendentes-browser.cjs` (6). O servidor também rodou no workerd local.

---

## 2026-12-16 · Claude: voz mais natural no assistente da Gestão e do aluno (pedido do João)

Pedido: "voz muito mais natural para o botão, tanto para o aluno quanto para a gestão;
se possível, na minha voz". Versão **2026-12-16-1**, branch `claude/academia-app-cleanup-ayvphe`.

- **Bloco "Fala natural"** igual, letra por letra, em `acoes-voz.js` e `voz-aluno.js`
  (`testar-fala-natural.cjs` confere e testa; está no `validar-pr`). Substitui o
  `escolherVoz`/`ajustarVoz` do Codex de 04/12 mantendo a regra dele: só vozes do
  aparelho, nada de voz da internet, tom 1 e ritmo 0,94.
  - `textoFalado`: muda só o que é falado. Corrige "R$ 170." → "170. reais" (o ponto
    final ia junto), "07 horas", "21 do 10", "25 OUT 2026"; horas viram "8 e meia",
    lista de horas "7, 8 e 9 horas", data "quarta, 21 de outubro", parênteses e ";"
    viram pausa, emojis e aspas saem. Contador "2/4" não vira data (só dd/mm).
  - `pedacosDaFala`: acima de 200 letras fala por frase.
  - `escolherVoz`: premium > aprimorada > comum; as vozes robóticas do iPhone (Eddy,
    Reed, Rocko, Grandpa, Flo, Sandy, Shelley, "eloquence") perdem para a Luciana.
    **Efeito colateral avisado ao João:** a preferência por voz masculina (20/10)
    continua só entre vozes de mesma qualidade; no iPhone sem voz masculina boa, a
    automática passa a ser a Luciana. Ele pode escolher outra em "Voz deste celular".
  - "Voz deste celular" (`#voz-voz` dentro de um `details` na Gestão; `#va-voz` no aluno,
    classes `va-voz`): lista as vozes instaladas, "Ouvir" toca uma amostra; a escolha
    fica só no aparelho (`jv-fala-voz`, a mesma nos dois apps).
- Gestão: o aviso "Claro, João. Só um minuto." continua o primeiro de cada conversa e
  varia nos pedidos seguintes (`AVISOS_ENTENDI`); "obrigado"/"bom dia" têm resposta
  curta (`conversaCurta`). Saudação "Olá, Coach João!" não mudou.
- Aluno: "quanto tenho de crédito?" respondia com o preço (agora saldo); "como pago?"
  não era entendido; "oi"/"obrigado" caíam em "não sei responder"; "Horários livres em
  amanhã" e "Em amanhã, …" viraram "Horários livres amanhã, …"/"Amanhã, …" (`emDia`).
- Nada de dados, regras do Firebase, créditos ou agendamento mudou.
- **Voz do João (clonada):** não feita. Precisa de serviço pago (conta, gravação dele,
  limite de gasto) e de um servidor com a chave (Worker separado). Fica para decisão dele.
- Testes: `testar-fala-natural.cjs` (12, novo), `testar-voz-conversa-browser.cjs` (26),
  `testar-voz-aluno-browser.cjs` (14), `testar-voz-perguntas-browser.cjs` (8); dois
  textos de fala atualizados ("1260 reais", "9 horas").

---

## 2026-12-08 · Claude: Família JK — cotação automática dos investimentos (pedido do João)

**Pedido explícito do João para o `app-familia/`:** usar o valor cotado hoje de cada
investimento (dólar, criptos e o resto), sem atualizar valor à mão; ele só mantém o que tem.

- `atualizarCotacoes` (Carteira → "Cotação automática"): dólar pela AwesomeAPI
  (`economia.awesomeapi.com.br`), criptos pela tabela pública de preços da Binance
  (`api.binance.com`, reserva `data-api.binance.vision`; par em R$, senão USDT × dólar);
  ações/FIIs/ETFs daqui pela brapi.dev e ETFs dos EUA pela finnhub.io **só com chave grátis**
  guardada no celular (`jk-cot-chaves` no localStorage, fora da base, do backup e da nuvem).
  Valor = quantidade × preço. Renda fixa não tem cotação (fica o valor da B3/XP do mês).
- Roda ao abrir, ao voltar ao app e a cada 15 min, mas só cota de novo após 1 hora, e a hora da
  última cotação vai na nuvem (`D.invest.cotacao.*Em`) — o outro celular não cota em cima, para
  não haver conflito. Espera a nuvem terminar de sincronizar. Sem internet: não mexe em nada.
- Quantidade e código: campos novos `qtd`/`sym` (Binance) e `tk`/`qtd` (Nacional); a posição
  da B3 já traz código e quantidade das ações/FIIs/ETFs; a foto da Binance passa a guardar a
  quantidade. Cada ativo cotado mostra "cotado hoje hh:mm · preço".
- Não foi possível testar os serviços reais neste ambiente (bloqueado): testes com respostas
  simuladas no formato documentado de cada um. Se um serviço mudar, o app mantém o último valor
  e avisa no quadro.
- Feito depois de #312 (proteger a importação da B3, que exige escolher o titular, não tira
  nada sozinho e deixa linha ambígua para conferir): mantido como está; só acrescenta código
  e quantidade (`tk`/`qtd`) às posições prontas.
- Teste `testar-extratos-familiajk.cjs`. Base da família idêntica.

---

## 2026-12-08 · Claude: Gestão — ✓ sumido com o desconto ainda no extrato (versão 2026-12-08-1, pedido do João: "Corrigir")

Achado da revisão de #296–#310 (só lista), corrigido a pedido do João.

- **Problema:** quando a marca da aula some (cópia antiga da nuvem, por exemplo) e o "−1"
  continua no extrato, a Agenda recusava o ✓ desde #308 (para não descontar de novo), a
  conferência dizia "sem descontar crédito… marque o ✓" (errado: já tinha descontado) e o
  Fechamento contava a aula como não feita. O dinheiro estava certo; faltava o caminho de volta.
- **Agora** (`togglePresencaUm` → `refDoDescontoSemMarca`/`marcaDoDesconto`/`recolocarMarcaDescontada`):
  tocar no ○ pergunta "já foi descontada no extrato em DD/MM… OK = recolocar o ✓ sem descontar
  de novo". OK guarda versão antes (`guardarVersoes`; se falhar, nada muda), põe a marca igual à
  que o ✓ normal gravaria (tipo, custo, `partes`, `bancoRef`/`marcasRefs` da aula conjunta) mais
  `religada:<data>`, e mostra "desfazer" (`desfazerMarcaRecolocada`, tira só a marca). Nenhum
  saldo e nenhuma linha do extrato mudam. Tirar o ✓ depois devolve uma vez, como sempre.
  Cancelar não muda nada. Torneio fica de fora (não desconta).
- **Conferência** (`achadosDoAluno` + `descontoAtivoDaAula`, só lista): separa "já descontada no
  extrato, mas sem ✓ (toque no ○: o app recoloca sem descontar de novo)" de "sem ✓ nem falta,
  sem descontar crédito".
- **Botão "desfazer" dos avisos (achado ao montar a prévia):** em toda a Gestão ele não
  respondia ao toque (`.toast` tem `pointer-events:none` e o botão herdava) e, no celular, o
  aviso comprido passava da tela e escondia o botão. Agora `.toast.show button` recebe o toque
  só enquanto o aviso aparece (escondido não pega toque) e `toastDesfazer` põe `tst-desfazer`
  (quebra a linha dentro da tela; `toast()` tira). Vale para todos os avisos com desfazer
  (aula registrada, saldo compartilhado, ligar horário…): o que eles desfazem não mudou.
- Testes: `testar-protecao-presencas.cjs` atualizado (antes esperava a recusa) e agora roda no
  `validar-pr` (não rodava em lugar nenhum); novo `testar-religar-marca-browser.cjs` (12
  verificações: cancelar, confirmar, desfazer, versão que falha, e a marca recolocada igual à do
  ✓ normal em aula, grupo, reposição, meia reposição + extra, horário de reposição e locação).
- Não houve entrada aqui para #303, #305 e #310 (Codex/Claude, 04–06/12); o resumo de cada uma
  está no próprio PR.

---

## 2026-12-08 · Claude: Família JK — posição da B3 por pessoa e conferir lançamentos (pedido do João)

**Pedido explícito do João para o `app-familia/`:** revisar os últimos lançamentos (o que
falta e o que está certo) e um jeito mais prático de sincronizar os investimentos das duas contas.

- **Conferir lançamentos** (Categorias → 🔎; `achadosLancamentos`/`renderConferir`): **só lista**
  — possível repetido salvo (mesmo dia/valor, nome parecido), gasto em Outros agrupado pelo
  nome, Pix entre os dois somando, fora da soma que parece compra, conta do mês paga no
  extrato e aberta no app (`linhaEhConta`), lançamento sem data. "ver na lista" só preenche a busca.
  Os dados reais ficam nos celulares e na nuvem da família; o Claude não tem acesso a eles.
- **Posição da B3** (Carteira → 🏦; `pickB3`/`posicoesB3`/`planoB3`/`aplicarB3`): lê todas as
  abas do Excel da Área do Investidor (ações, FII, ETF, Tesouro, renda fixa; valor na curva,
  vencimento no nome), pergunta de quem é o arquivo e atualiza só os ativos daquela pessoa
  (`id` `b3:<dono>:<nome>`, `dono`, `fonte:'b3'`, `inst`). Ativo de antes sem dono só vira
  dela/dele se o nome bater de verdade (`nomesB3Batem`; exemplos nunca). O que sumiu da B3
  aparece listado e sai só com a caixa marcada; `guardarVersao` antes. Sem senha, sem conexão
  com a B3 (é o arquivo que eles baixam). Dono editável na Carteira (`setDonoNac`); Painel mostra
  "Nacional por pessoa" (`nacPorDono`). ETF nos EUA e Binance seguem como antes.
- Formato exato do Excel da B3 não pôde ser conferido num arquivo real: leitura por nome de
  coluna, com tolerância. Se um arquivo real não ler, ajustar `posicoesB3`.
- Teste `testar-extratos-familiajk.cjs`: 52 verificações (dados fictícios). Base da família
  idêntica; nada muda sozinho em lançamento salvo.

---

## 2026-12-06 · Codex: fechamento mensal sem dupla conferência

- Gestão candidata `2026-12-06-1`: uma lista pesquisável abre o cartão de
  mensalidade, créditos vigentes, presenças realizadas e próximas aulas.
- O valor definido para a competência tem precedência; para o mês atual,
  o cadastro vigente preenche quando não existe valor específico. Meses
  anteriores sem registro não reutilizam a mensalidade de hoje.
- A lista soma mensalidades, não recebimentos. O cartão identifica saldo
  compartilhado uma vez e exclui aulas sem confirmação do bloco de realizadas.
- Baixar imagem e abrir WhatsApp ficam visíveis na prévia do professor.
  Compartilhar é opcional e não envia sozinho. As proteções de sincronização,
  destinatário, pagamentos ambíguos e anotações antigas conflitantes continuam.
- Sem migração, lançamentos de cobrança ou alterações de saldo, agenda e caixa.

## 2026-12-05 · Codex: preservar presenças na leitura da nuvem

- Candidata `fix/gestao-proteger-presencas-20261205` sobre `bb796ad`, versão
  `2026-12-05-1`. A publicação depende da validação do PR e do Pages.
- Detecta a presença ausente com débito ainda ativo ao abrir ou retomar o
  Gestão. A leitura não troca a cópia silenciosamente. Uma contagem igual
  não esconde o problema, e cancelamentos com estorno seguem normais.
- O ✓ não repete um débito ativo quando a marca da mesma aula sumiu.
  A marca de outro participante do mesmo saldo compartilhado continua
  permitindo a confirmação sem nova cobrança. Nenhum estorno automático.
- Exportar backup atualiza apenas o lembrete do aparelho; não grava o
  banco nem tenta enviar uma nova versão. Sem mudança em regras Firebase.
- Validação: checagem geral, teste de fumaça no Chromium, regressões de
  retomada (inclui desaparecimento e cancelamento legítimo), conflitos,
  extrato, saldo compartilhado e exportação, usando dados fictícios.

---

## 2026-12-04 · Codex: escolha explícita no conflito da Gestão

- Candidata local `fix/jv-escolher-copia-20261204`, base `058376a`, versão `2026-12-04-5`. Não publicada.
- Em “Confira as duas versões”, a conta da academia pode escolher carregar a nuvem no aparelho ou substituir a nuvem pela cópia do aparelho. Nada é mesclado. Exportar qualquer uma das duas cópias não altera os dados.
- Antes de substituir a nuvem, o app guarda e relê as duas cópias em “Versões salvas”. O banco confirmado e a cópia conferida precisam continuar iguais durante a operação; se houver mudança, o envio para e volta à conferência. Não muda regras do Firebase nem inicia cobranças ou avisos.
- Regressão com dados fictícios cobre as duas direções, cópias baixadas, concorrência, cancelamento e erro de gravação. Sem operação no banco real.

---

## 2026-12-04 · Codex: voz mais natural na Gestão e no Aluno

- Candidata `codex/jv-voz-local-20261204`, sobre `7780056`. A síntese
  prioriza a voz pt-BR disponível no aparelho, com preferência por vozes
  aprimoradas. Não seleciona entradas explicitamente remotas. Tom natural
  e ritmo levemente mais calmo, sem imitar ou copiar outra voz.
- Não muda reconhecimento, comandos, confirmação, escrita de dados ou
  regras do Firebase. Atualiza a reserva offline e regenera o demo isolado.
- Candidata conjunta `2026-12-04-4`. A síntese por voz foi simulada no
  Chromium; o timbre efetivo depende do aparelho. Publicação não realizada.

---

## 2026-12-04 · Codex: bases realistas na apostila e ficha da Gestão

- Candidata `codex/jv-visuais-aprovados-20261204`, sobre a amostra pública JV Pro.
- Compara a orientação do atleta parado a 0°, 45° e 90°, com a rede
  como referência; diferencia a demonstração de base da imagem de um golpe.
  As fichas usam ilustrações por exercício identificado, evitando imagem de
  forehand em ficha de backhand. Atualiza o cache da apostila.
- Na Gestão, suaviza a separação das seções da ficha e preserva a cor do tema.
  Não muda agenda, créditos, valores, permissões ou o conteúdo da amostra pública.
- Candidata Gestão/Aluno: versão 2026-12-04-3; publicação sujeita à validação.

---

## 2026-12-04 · Codex: site da JV Tênis alinhado ao saldo de créditos

- Página pública, perguntas frequentes, metadados e configuração: mensalidade ativa obrigatória para usar o saldo, mínimo de 3 aulas, validade de 6 meses a partir do mês de entrada. Aula cancelada dentro da regra deixa o crédito no saldo. Sem alteração de valores, registros ou aplicativos.

---

## 2026-12-04 · Codex: organização do Gestão por assunto

- Opção 1 escolhida: Início e barra inferior preservados; sem acrescentar seções recolhíveis.
- Alunos reúne cadastro, avaliações, pacotes, acessos ao App do Aluno, aviso e termo. Financeiro mantém Resumo, Caixa, Cobranças e Fechamento, com tela de preços e pagamentos. Agenda concentra as ferramentas de grade e relatórios.
- Segurança, equipe, indicadores da academia e torneio permanecem em Mais. Esta revisão só reorganiza a interface: nenhuma regra, dado real ou automatização de cobrança foi alterada. Candidata 2026-12-04-2, validada antes da publicação.

---

## 2026-12-04 · Codex: retomada mais segura da sincronização

- Candidata `2026-12-04-1` em branch separado, após a correção de fechamento. Na tela Início, reconexão ou retorno confere o banco principal com uma leitura por vez. Adota a revisão só quando a cópia atual corresponde à base anterior, não há formulário, edição local ou conflito e a cópia de segurança foi confirmada.
- Ligar a conexão não equivale a confirmar o banco. Timeout de consulta secundária deixa de contaminar o estado do banco principal. Nenhum dado é enviado à nuvem pela releitura; a transação de gravação mantém a checagem de concorrência.
- O conflito existente continua exigindo conferência. Nenhuma regra Firebase, dado de alunos ou lançamento foi alterado; otimização do peso do histórico de backups fica separada.

---

## 2026-12-04 · Claude: Família JK — de quem é, repetido entre formatos e escolha na prévia (pedido do João)

**Pedido explícito do João para o `app-familia/`:** ler PDF, OFX, CSV e print de todos os
bancos e dividir bem: de quem é o gasto, se já foi contado ou está repetido, e a categoria.

- **Repetido entre formatos:** `txMatch(a,b,estrito)` com `nomesParecidos`/`palavrasDoNome`:
  mesmo valor + mesma data + nome parecido = "possível repetido" (o mesmo extrato em PDF e
  depois em OFX passava como novo). Só a mesma data. Dentro do mesmo arquivo continua estrito
  (duas corridas iguais em dias diferentes entram). Origens diferentes não bloqueiam mais a
  comparação. A prévia diz com qual lançamento parece repetido (`dupCom`). Novo campo
  `formato` (pdf/ofx/csv/texto/foto) nos lançamentos novos; os antigos não mudam.
- **De quem é:** coluna Portador/Titular da fatura em planilha (XP) e bloco de cada cartão na
  fatura em PDF ("NOME - CARTÃO FINAL 1234", `pesDoNome`) definem o dono da linha; o que vocês
  ensinaram continua valendo primeiro. "PIX KASSIANA" no meio do extrato da conta não troca dono.
- **Prévia:** categoria e dono escolhidos linha a linha antes de salvar (`exSetLinha`, ensina
  como a aba Categorias — `aprenderCat`/`aprenderPes`); resumo de quanto é de cada um; aviso
  quando a linha é uma conta fixa do mês (`linhaEhConta`: COPEL = Luz, SANEPAR = Água, só para
  Moradia). "✓ Marcar contas pagas" também reconhece esses apelidos (continua no botão).
- Teste `testar-extratos-familiajk.cjs`: 46 verificações (dados fictícios). Base da família
  idêntica; lançamentos já salvos não mudam.

---

## 2026-12-04 · Claude: Família JK — leitor de extratos, categorias, parcelas, agenda, busca e comparação (pedido do João)

**Pedido explícito do João para o `app-familia/`:** "faça todas as correções sugeridas e
complete o que está faltando". Bancos da família: Itaú, XP, Nubank, Porto Seguro, Bradesco.

- **Leitor (CSV):** acha o cabeçalho mesmo com linhas antes (Inter, Bradesco); entrada e
  saída em colunas separadas (C6, Bradesco) e nunca usa a coluna de saldo; junta tipo +
  nome (Banco do Brasil, Inter, C6); fatura em planilha (Nubank `date,title,amount`, XP
  `Estabelecimento/Portador/Parcela`) com compra positiva lida como gasto.
- **Fatura:** o sinal da maioria é o da compra; o contrário (pagamento, estorno) fica fora
  da soma. "Pagamento de fatura" no extrato da conta não transforma mais o arquivo em fatura
  (o Pix de aluno virava gasto). Pagamento mínimo/total do resumo não entram como compra.
- **Texto/PDF/foto:** menos tipográfico (−) e "-R$" (XP, Nubank); data por extenso no nome
  ("01 NOV"); REM:/DES: do Bradesco; nome na linha de cima do valor (foto do app do banco).
- **Categorias:** LCA/LCI/CDB/RDB só como palavra inteira ("CALÇADOS", "DULCINÉIA" saíam da
  soma como aplicação); "das" e "das mei" não pegam "Casa das Carnes"/"meias"; maquininha
  (PagSeguro, Stone, MP *…) cede ao nome do comércio; Uber Eats, AmazonPrime, praia/raia,
  Ceará/C&A, Delight, Metrópole, água mineral, panificadora, açaí, calçados; boleto da fatura
  pago de outro banco (Nu Pagamentos sem Pix, Portoseg, Itaucard, Bradescard) fica fora da soma.
- **Lançamentos já salvos não mudam sozinhos.** Os que saíram da soma por engano aparecem num
  aviso (só lista) em Categorias; o João decide trocando a categoria.
- **Novo:** "Parcelas que ainda vão cair" na aba Cartões (só mostra, das faturas importadas);
  "📅 Lembrar na agenda do celular" nos Próximos pagamentos (.ics, só nome e dia, aviso na
  véspera e no dia); busca nos lançamentos (nome, categoria, pessoa ou valor); comparação de
  cada categoria com o mês anterior.
- `REVISAO-FUNCIONAL.md`: instalação pelo Pages (o ZIP do Netlify não vale mais) e bancos conferidos.
- Teste novo no CI: `ferramentas/testar-extratos-familiajk.cjs` (33 verificações, só dados
  fictícios: 154 categorias, 16 formatos de banco, parcelas, agenda, busca, comparação, aviso).
  Base da família idêntica à versão anterior; nenhuma regra do Firebase ou app da academia.

---

## 2026-12-04 · Claude Code: conferência e merge do #293; registro alinhado

- Pedido do João: analisar o que foi feito pelo chat (Codex, #292 e #293), fazer o merge e deixar tudo alinhado.
- Conferido no #293 antes do merge: o que já estava publicado continua igual (Financeiro e suas abas, aluno inativo,
  só créditos, aula a mais, Conferir números com a passagem). A nova `dentroDoPrazo` usa `diasAteVencer` recalculada
  pelo vencimento do próprio mês (`dataVencimentoAluno`, sem o "+30" antigo): folga até o vencimento e trava depois,
  como o João decidiu em 28/11. Proteção de dados: só age no "Carregar a versão da nuvem" do conflito; exige cópia
  local confirmada e reconfere a nuvem antes de trocar. CI verde (WebKit e emulador); aqui, `checar-tudo` e 10
  testes (só créditos, inativo, Financeiro, barra fixa, atalhos, renovação, clareza, pagamentos, cópia da nuvem,
  fumaça). Texto do aluno: "Em dia" passa a "Pagamento confirmado" (teste do inativo ajustado pelo Codex).
- Merge do #293 (`558b9a3`). O Pages falhou três vezes no próprio GitHub ("Fetching artifact metadata failed"; ao
  refazer na mesma execução, "Multiple artifacts"), sem erro no app. Nova execução manual em 04/12 00:02 UTC deu certo.
- **Publicado: 2026-12-03-3** (#293). Monitor confirmou a versão na Gestão Pages, Aluno Pages e Aluno Netlify.
- Registro alinhado: publicações de 12-03-1 e 12-03-2 confirmadas abaixo (o #292 dizia "não é versão disponível",
  mas foi publicado). O branch do Codex tem o mesmo conteúdo do main (merge com squash).

---

## 2026-12-03 · Codex: conferência de envios e clareza no App Aluno

- Base: `512012a`. Branch: `codex/revisao-envio-aluno-20261203`. Mudança aprovada em 03/12, após revisão dos apps.
- Gestão: prévia separada da abertura do WhatsApp; registrar envio só após confirmação manual. Conferência e comprovante
  distinguem competência, recebimentos, valor oficial e anotação local. Valores não confirmados ou divergentes ficam fora
  do envio. Aulas passadas sem presença não viram realizadas. Nenhuma renovação, cobrança ou alteração de saldo automática.
- Nuvem: comparação distingue registros do aparelho e do servidor; revalida se a versão mudou e exige cópia local
  confirmada. Nenhuma mesclagem automática. Se houver conflito real, a revisão dos registros continua sendo manual.
- App Aluno: saldo/validade separados do pagamento, vencimento coerente com a agenda, custo previsto na confirmação
  e distinção entre pedido, cancelamento e pagamento confirmado. Sem adiantamento sem competência identificada.
- Validação e publicação: separar os testes com dados fictícios da conferência em produção. Nenhum dado real no repo.

## 2026-12-03 · Codex: Fechamento com conferência individual (versão 2026-12-03-2)

- Proposta de Fechamento aprovada pelo João em 03/12. Branch `codex/fechamento-conferencia-20261203`,
  baseado no Financeiro do #291 (`c00488a`) para preservar suas abas e a navegação.
- Implementado: combinado por mês, pago por competência, a receber confirmado e despesas pelo caixa.
  Valores sem confirmação ou recebimentos legados sem valor ficam sinalizados, não estimados.
  Inativos e pausas ficam fora da cobrança na conferência; dependentes não são somados em dobro.
- Conferência individual com filtros, busca e prévia de pacote habitual, mínimo de 3 aulas ou pausa,
  com valor informado e confirmação manual. Anotações ficam apenas no aparelho; não alteram lançamentos,
  cadastro, créditos, validade, horários, WhatsApp ou fluxo de renovação. Comprovante e fila mantidos.
- Testado com dados fictícios: `checar-tudo.sh`, fumaça no Chromium e conferência em 320/390 px.
- Publicação: aguarda validação no GitHub e integração do #291. Não é uma versão já disponível.
- **Publicado: 2026-12-03-2** (#292, merge `512012a`); monitor do GitHub confirmou (anotado pelo Claude Code em 04/12).

## 2026-12-03 · Claude Code: Financeiro numa aba só na Gestão (versão 2026-12-03-1)

- **Publicado: 2026-12-03-1** (#291, merge `0c927a3`, com OK do João após a prévia). Monitor confirmou a versão na
  Gestão Pages, Aluno Pages e Aluno Netlify.

- Pedido do João (03/12), depois da prévia "Menos erros, menos botões": mudar só a Gestão; o nome da aba é
  **Financeiro** (não "Dinheiro"); tudo reunido lá; não mudar números nem ícones já decididos; no app do aluno, Torneio
  continua visível e a barra de baixo fica sempre fixa. As propostas de tela do aluno ficam como estão (não feitas).
- Gestão: o botão "Caixa" da barra virou "Financeiro" com o mesmo ícone (`navcash`). Por dentro, 4 abas no mesmo
  segmento de Gráficos: Resumo (`pg-fin`), Caixa (`pg-lanc`), Cobranças (`pg-cobr`, nova: a mesma lista das Cobranças
  pendentes do Início, com os mesmos botões) e Fechamento (`pg-fech`). O Financeiro lembra a última aba. Atalhos que já
  levavam ao Caixa/Resumo acendem "Financeiro" na barra. Financeiro e Fechamento saíram do Mais (9 → 7 itens) e o
  botão Fechamento repetido saiu de Segurança e dados. Nenhuma conta, número ou ícone mudou.
- `checar-design-premium.py` atualizado para a decisão nova (barra com Financeiro; Financeiro/Fechamento fora do Mais).
- App do aluno: a barra já era fixa; teste novo garante que, em cada aba e rolando até o fim, ela fica no rodapé, com
  todos os botões livres para tocar e o Torneio nela (Chromium aqui; WebKit, o motor do iPhone, no CI).
- Testes: `testar-financeiro-abas-browser.cjs` (novo), `testar-barra-fixa-aluno-browser.cjs` (novo),
  `testar-atalhos-gestao-browser.cjs` (destinos do Financeiro).
- Teste de fumaça (`.claude/skills/publicar-versao/fumaca.cjs`) falhava desde 1º/12 também no main ("Renovar o mês
  abre"): sem a passagem, em dezembro, Renovar abre a passagem (`precisaPassagem`, comportamento certo). Os dados do
  teste passam a ter a passagem feita, como a academia (30/11); a verificação continua a mesma.
- Pelo mesmo motivo (data), `testar-renovacao-manual-browser.cjs` falhava desde 1º/12 também no main: ele cobre a
  renovação do modelo antigo e passa a deixar a trava da passagem de fora (`precisaPassagem=()=>false`; a trava é
  testada em `testar-so-creditos`). `testar-premium-browser.cjs` abre o Caixa, o Resumo e o Fechamento pelo Financeiro.
- Pendente, à espera do João: ficha do aluno em abas (sugestão 2) e as 5 regras da conta do mês.

---

## 2026-11-30 · Claude Code: conferência das mudanças — aula a mais e alarme falso da passagem (versão 2026-11-30-1)

- Pedido do João (30/11): conferir as mudanças publicadas e os valores dos últimos 2 meses.
- **Publicado: 2026-11-30-1** (#290, merge `739927b`, com OK do João). Monitor confirmou a versão na Gestão Pages,
  Aluno Pages e Aluno Netlify, antes da renovação de dezembro.
- Achado na conferência do código (#288): a "aula a mais" da renovação olhava o crédito guardado só no momento de
  renovar. Renovando depois de algumas aulas do mês, o guardado que pagou essas aulas sumia da conta e o app sugeria
  cobrar uma aula a mais que o aluno não devia (ex.: 2 guardados + pacote 4, 5 terças, 2 já feitas → sugeria 1 a mais).
  Corrigido: `usadoNoMesAntesDaRenovacao` soma de volta o que as aulas DESTE mês já gastaram (refs `data|hora|aluno`
  do mês; devolução desconta; aula de outro mês marcada agora não entra). Só muda a sugestão; nada é gravado sozinho.
- Achado com a cópia de 30/11 (o João fez a passagem nesse dia, 36 alunos, 12 correções com motivo): o "Conferir
  números" acusava "devolução que não fecha" em quase todo aluno que passou, porque a passagem grava tudo com a mesma
  chave (`passagem-…`: reposição −N e crédito +N). Só mostrava (nenhum botão desfaz), mas eram 16 alarmes falsos em
  vermelho, também no relatório em PDF. Corrigido em `devolucoesTortas` (ignora a chave da passagem; devolução torta de
  verdade continua aparecendo).
- Testes: dois casos novos em `testar-so-creditos-browser.cjs` (19 verificações); cada um falha sem a sua correção.
- Conferência dos valores de outubro e novembro com a cópia de 30/11: só leitura, fora do repositório; o resultado foi
  passado ao João na conversa (nada foi alterado nos dados).

---

## 2026-11-28 · Claude Code: aluno inativo não agenda nem usa crédito (versão 2026-11-28-2)

- Pedido do João (28/11): "ele só vai poder usar os créditos se ele pagar a mensalidade e ele estiver ativo".
- **Publicado: 2026-11-28-2** (#289, merge `9c643ac`, com OK do João após a prévia). Monitor confirmou a versão na
  Gestão Pages, Aluno Pages e Aluno Netlify. Locação e torneio também travados para o inativo (mostrado na prévia).
  Escolhas dele: pagamento = **manter a folga até o vencimento** (nada mudou nessa regra); inativo = **travar**.
- Gestão: `alunoPublicado` manda `inativo:1` só para quem o João marcou como inativo (`arquivado===true`). Quem só
  joga torneio ou só aluga a quadra, sem plano, continua 0 (o `ehAtivoAluno` contaria como inativo).
- App do aluno: inativo não abre horário, não agenda aula, torneio nem locação, não entra em lista de espera e não
  renova pelo app; pode sair de lista em que já estava e cancelar aula que já tinha. Aviso no topo: "Seu cadastro está
  inativo. Fale com o João para voltar. Seus créditos ficam guardados no seu cadastro." O saldo não é tocado. Quando o
  João reativa, o app avisa "Cadastro reativado"; a partir daí vale a regra de pagamento de sempre.
- Aba Créditos do inativo: saldo e validade continuam à vista; some "Agendar aula a mais"; Situação = "Cadastro
  inativo"; o bloco de pagamento ("Adiantar a próxima mensalidade"/"Pagar") some e o atalho de pagar mostra o aviso
  (se ficou algo para acertar, é com o João).
- Teste novo `testar-inativo-aluno-browser.cjs` (no CI). Nenhuma regra do Firebase, nenhum dado real.

---

## 2026-11-28 · Claude Code: só créditos — passagem acionada pelo João (versão 2026-11-28-1)

- Pedido do João (decisões de 13/11, prazo 1º/12). Base `c93345b` (main com #287 publicado).
- **Publicado: 2026-11-28-1** (#288, merge `fc8db3e`, com OK do João). Monitor confirmou a versão na Gestão Pages, Aluno
  Pages e Aluno Netlify. Entra desligado: nada muda até o João tocar em "Passar para só créditos".
- **Passar para só créditos** (`abrirPassagem`/`passarParaCreditos`/`desfazerPassagem`): sobra do pacote continua como
  crédito com o mês em que entrou; aulas antigas guardadas viram crédito do tipo delas com a data original; o que passou
  de 6 meses sai; correção com motivo; tipo das antigas para quem faz particular + grupo. Versão salva antes, mesma chave
  no extrato, desfazer. Nada muda sozinho: a marca `DB.creditosUnicos` só existe depois que o João confirma.
- Em dezembro, antes da passagem, Início avisa e Renovar/virar o mês só abrem a passagem (evita a sobra virar reposição).
- Depois da passagem: renovação soma o pacote ao que sobrou; virada só tira o crédito com mais de 6 meses; ✓ tira o
  vencido antes de gastar; compactação não resume crédito pós-passagem; ficha e app do aluno sem reposição, com o
  próximo vencimento ("Agendar aula a mais"); assistente de voz do aluno responde em créditos.
- **Pacote é o que o aluno escolheu (João, 28/11):** a renovação cobra o pacote (ex.: 4 aulas), nunca o total de
  créditos (ex.: 6 com 2 guardados) nem a contagem de aulas do calendário do mês (5 semanas). No só créditos, "Renovar o
  mês" sempre usa o pacote do cadastro; se a agenda tiver outra frequência (2x/semana com pacote 4) aparece só uma dica;
  a "diferença agenda × valor" não se aplica (`difSilenciada`). Auxiliar `vezesPorSemana`.
- **Aula a mais no mês (João, 28/11):** se a agenda do mês tem mais aulas do que o pacote (5ª semana, aula marcada a
  mais) e o crédito guardado não cobre, a renovação já cobra a aula a mais pelo valor de 1 aula do pacote (mensalidade ÷
  aulas; no particular + grupo, o valor da aula de cada tipo) e dá o crédito dela. Só o valor deste mês muda
  (`valoresMensais`); a mensalidade do cadastro fica. No lote dá para "Não cobrar agora"; no individual o app pergunta.
  Família fica de fora (o João acerta). `aulasAMaisDoMes`, `gravarValorDoMesComExtra`, `rmExtra`.
- Testes: `testar-so-creditos-browser.cjs` (17 verificações, dados fictícios); `testar-preservacao-extrato` e
  `checar-familia-runtime` recebem os auxiliares novos. Nenhuma regra do Firebase, nenhum dado real.
- **Próximo:** tirar dos apps tudo de reposição e desconto depois da passagem (pedido do João em 28/11); renovação
  sozinha; 4/8/12 e locação no cadastro; "Meus horários fixos".

---

## 2026-11-25 · Codex: retomar alterações do aparelho após reabrir sem nuvem

- Base `7115af0eec45c0c83c4b648c965b35f8bc7bfb52`; branch `codex/retomar-pendencias-nuvem-2026-11-25`.
- **Problema reproduzido:** a marca persistente de edição sem confirmação era lida na abertura, mas a fila `cloudPending` não era restaurada quando as leituras falhavam. Ao reconectar, não havia tentativa de envio e o selo podia indicar "salvo na nuvem". O aparelho permanecia com dados mais atuais.
- **Implementado em preparação:** restaurar a fila pela marca já existente; impedir confirmação no selo enquanto houver leitura não conferida, prazo esgotado ou erro. Sem mudar o conteúdo dos bancos, a comparação de bases, a transação atômica ou a resolução explícita de conflitos.
- **Testado antes do PR:** reprodução com as funções reais no V8 falha na base e passa na correção; quatro cenários (pendência, somente leitura, conflito e leitura não conferida sem outro erro), sem alterar créditos fictícios nem publicar dados. Fontes compilam. Acrescentadas três regressões de navegador em cada motor (Chromium/WebKit) ao teste de abertura existente; execução completa e emulador dependem do CI do head final.
- Versão **candidata** `2026-11-25-1`, cinco carimbos e demo atualizados. **Publicado até esta entrada:** `2026-11-13-2`. CI/publicação desta correção serão registrados no PR.
- **Publicado: 2026-11-25-1** (#287, merge `c93345b`, em 28/11 com OK do João). Monitor confirmou a versão na Gestão Pages, Aluno Pages e Aluno Netlify.
- Não modifica regras ou configuração do Firebase, não ativa App Check, não restaura banco e não recalcula saldos. Não foi possível consultar os registros de conexão do aparelho; falhas de rede/permissão ainda devem ser distinguidas pelo aviso no próprio app. PR #273 preservado.

---

## 2026-11-13 · Claude Code: decisões do João para "só créditos" a partir de dezembro

- Conferência pedida pelo João (só lista): a troca para "só créditos" **não estava feita**; o calculador da #275 segue
  fora dos apps. Desde a #282 nenhuma conta de crédito mudou (#284–#286 só telas, ícones e funções sem uso);
  16 testes de crédito passaram na versão publicada 2026-11-13-2. Nenhum dado alterado.
- Decisões do João registradas em `CREDITOS-FIXOS-IMPLANTACAO.md`: 4 créditos (ou 8 pelo dobro), validade de 6 meses,
  reposições viram créditos contando da data original, fim do desconto de 25%, família = 1 crédito do pacote por aula
  junta, cancelamento como hoje, início em dezembro por ferramenta acionada por ele (prévia, versão salva, desfazer).
- Depois: pacotes com locação ("2 aulas + 2 locações", tipo das aulas no cadastro; "3 aulas em grupo" a confirmar),
  cada crédito no seu tipo, hora de locação extra pela tabela.
- Depois: pacote fixo por aluno (4/8/12 e combinados) que se repete todo mês; créditos entram quando o aluno toca em
  Manter ou o João registra o pagamento; o aluno muda os horários fixos e vê pacote/valor na hora (vale no mês seguinte,
  ou no corrente se for no começo e ainda não pago); preço combinado vai para o João aprovar.
- Prévia visual das telas publicada para o João (página privada, alunos fictícios). Simulação com o backup de 13/11 feita
  só em leitura, fora do repositório; o backup foi apagado. Decisão: quem tem pacote fora de 4/8/12 fica como está.
- Próximo: OK do João nas telas e implementação atrás de chave, publicada desligada.

---

## 2026-11-13 · Claude Code: apps mais leves (escolhas do João na página "Peso dos apps")

- Medido ao abrir (390 px, sem cache): Gestão 2.622 → 2.487 KB; aluno 1.406 → 1.283 KB.
- **Ícones (2):** `jv-icone-gestao-360.webp`/`jv-icone-aluno-360.webp` (WebP **sem perda**, 360 px, para 118 px ×3) na
  tela; favicon `-64.png`; avisos e push com o `-192.png` que já existia. Fotos dos ícones antes × depois iguais a olho
  (PSNR 36–40 dB nas grandes). O `.png` de 512 px continua no repositório e no PDF do Fechamento; ícones de instalação
  (`-180/-192/-512/-mask`) não mudaram. `checar-premium-runtime` espera o `-192.png` no push.
- **Limpeza (3):** SDK do App Check sai do `<script>` fixo nos dois apps e só baixa quando `APPCHECK_SITE_KEY` tiver
  valor (`carregarAppCheckDepois`; +4 verificações em `testar-appcheck-runtime`). Apagadas 14 funções sem chamada e a
  janela antiga `#ov-evolucao` (inalcançável; a aba Evolução usa `renderEvolucaoPage`). `cobrancaDoMes` e
  `abrirAulasDeHoje` ficam (usadas por testes).
- **Pacote único (5):** botão escondido em Segurança e dados enquanto desligado; volta sozinho se estiver ligado
  (`go('seg')`). Texto da tela Pacotes atualizado. Teste novo em `testar-telas-leves`.
- **Ficam por escolha do João:** os dois estilos de tema ao abrir (1), Professores (4, sem resposta), Arquivar antigos
  (6) e tudo que ele usa (7–12: voz, avaliações/Evolução, Escritório JV, relatório PDF, voz do aluno, lista de espera).
- Versão 2026-11-13-2. Nenhum dado, crédito ou regra do Firebase mudou.
- **Publicado: 2026-11-13-2** (#286, merge `7115af0`). Monitor confirmou a versão na Gestão Pages, Aluno Pages e
  Aluno Netlify, e o site acessível.

---

## 2026-11-13 · Claude Code: Início da Gestão volta ao visual de antes

- Pedido do João: "Desfaça tudo que fez no visual da página inicial, e deixe ela como estava antes."
  Na pergunta de escopo ele escolheu **só o Início da Gestão**. Gráficos em abas, bloco "Preços, Pix e
  avisos" do Financeiro e as mudanças do app do aluno (avisos por aba, Créditos) continuam publicados.
- `#pg-dash` do `index.html` copiado de volta do commit `f01df6c` (antes do #284); saem
  `prepararNumerosInicio`, `jh-atv-qtd` e as regras `#pg-dash .jh-atv-resumo/.jh-atencao/.jh-numeros`.
  `abaGraficos` e `irParaValores` ficam. Foto do Início (390 px, dados fictícios) idêntica à de antes do
  #284, pixel por pixel.
- Testes: `testar-telas-leves` troca as 3 verificações do Início novo por uma que confere o Início antigo
  (anéis, quadrinhos e financeiro à vista, sem bloco recolhido); `testar-detalhe-inicio` e
  `testar-aulas-agenda-aluno` voltam ao que eram. Versão 2026-11-13-1.
- **Não reorganizar o Início sem o João pedir.** A chave `jv-inicio-numeros` que ficou em aparelhos não é
  mais lida por nada.
- **Publicado: 2026-11-13-1** com o OK do João ("quero a aba do início apenas ela, igual estava antes"): PR #285,
  merge `4a2d45a`, CI 43354330958 verde; monitor 43394135934: Gestão Pages, Aluno Pages e Aluno Netlify em 2026-11-13-1.

---

## 2026-11-12 · Claude Code: telas mais leves (itens 1, 2, 4, 5, 6 e 7 da revisão)

- Pedido do João após a revisão das 22 telas (página "Revisão das telas JV"): "Sim", menos o item 3
  (Início do aluno com 4 quadros). Itens 8, 9 e 10 não entram. Só muda o lugar: cor, letra, ícone e
  botões são os mesmos; nada foi apagado.
- **Aluno (1):** avisos do topo por aba (`body[data-aba]`): Início todos; Agenda e Minhas aulas os de
  aula; Créditos o do fim do mês; Evolução, Perfil e Torneio nenhum. O de segurança do aparelho em todas.
- **Aluno (2):** Créditos sem "Ações rápidas" (o Pix já está em "Pagar minha mensalidade"); "Minhas aulas"
  em uma linha (`cred-page-mes`) e "Falar com a academia" como linha (`cred-page-falar`).
- **Gestão (4, 5):** Início com o que é de hoje em cima (atividades com o resumo dos anéis, confirmar
  amanhã, as duas listas de atenção juntas, cobranças, compromissos) e "Números do mês" recolhido
  (anéis, comparativo, gráfico, quadrinhos, financeiro do mês e "+ Lançamento"; o app lembra se ficou
  aberto). 3,5 → 1,8 telas. Todos os 75 ids do Início preservados.
- **Gestão (6):** Gráficos em 3 abas (Dinheiro, Alunos e aulas, Quadra); lembra a última. 6,5 telas →
  Dinheiro 3,5 (a estimativa da revisão era 2 a 3), as outras abas menos.
- **Gestão (7):** Financeiro com "Preços, Pix e avisos" fechado; `irParaValores` abre. 3,8 → 1,9 telas.
- Testes: novo `testar-telas-leves-browser.cjs` (17 verificações, inclusive negativos); ajustados
  `testar-detalhe-inicio`, `testar-3-pedidos`, `testar-aulas-agenda-aluno` (lê o número com o bloco
  fechado) e `testar-inativar-reposicoes` (abre a aba Alunos e aulas). Versão 2026-11-12-5.
- Prévia antes × depois enviada ao João antes de publicar. Nenhum dado, crédito ou regra do Firebase mudou.
- **Publicado: 2026-11-12-5** com o OK do João ("Pode publicar as telas"): PR #284, merge `0876226`, CI 43344257902
  verde (inclusive WebKit); monitor 43347481684: Gestão Pages, Aluno Pages e Aluno Netlify em 2026-11-12-5.

---

## 2026-11-12 · Claude Code: #279 (saldos conferidos) junto da agenda publicada e do #281

- Responsável: Claude Code, a pedido do João ("dê seguimento por aqui"; o Codex ficou sem créditos).
  Branch `claude/academia-app-cleanup-ayvphe`: main `71015ce` + #281 (`620aa4a`) + merge de
  `codex/conciliacao-saldos-2026-11-12` (#279, base antiga `66a4559`, sem o #278).
- **Junção:** conflitos só em carimbos de versão, `podarMovs` e `moverEntrada`. `podarMovs` mantém as
  duas proteções: movimentos e datas de reposição (#281) e referências em uso por presença/banco (#279).
  `moverEntrada` mantém a troca barrada no domingo (#278) e a aula conjunta (#279). Conferido linha a linha:
  fora carimbos, nada da main saiu além do que o #279 tirava de propósito. Demo e tema gerados de novo.
- **Correções sobre o #279:** aviso do ✓ dizia "(1 de aula)" (CI do #279 vermelho em
  `testar-presenca-sem-credito`): `qtdAulaTxt` → "1 aula", "½ aula", "2 aulas", "45 min de aula".
  `salvarBancoSaldo` não grava com conflito de outra sessão (`_conflitoNuvem`), nem quando a nuvem
  ficou instável (`_nuvemMuda`) ou a sessão trocou durante a cópia: mesma regra de `copiarAntesDoCadastro`.
  Dois testes negativos em `testar-conciliacao-saldos-browser.cjs` (conferidos tirando a trava: falham sem ela).
  `testar-preservacao-extrato.cjs` (#281) passa a carregar `titularSaldo`/`bancoSaldo` (o #279 mudou
  `lotesRepos`/`reposPorIdade`) e ganhou o caso "participante vê a validade do titular após compactar" (11 casos).
- **Publicado: 2026-11-12-4** com o OK do João: PR #282, merge `01962b7`, head validado `b084b70`
  (CI validar 43309099628 verde, inclusive WebKit e emulador). Pages 43316822749 e monitor 43316912784:
  Gestão Pages, Aluno Pages e Aluno Netlify em 2026-11-12-4. O #281 entrou junto (marcado como merge);
  o #279 foi fechado como substituído.
- **Testado aqui:** `checar-tudo.sh` 0 falhas (avisos idênticos aos da main); conciliação 48/48;
  presença sem crédito 14/14; preservação do extrato 11/11; bateria do CI: ver o PR (o WebKit não existe
  neste contêiner; a metade WebKit roda no CI).
- Nenhuma regra do Firebase, migração de saldo, importação de JSON ou dado real. A prévia do #279 foi aprovada
  pelo João na sessão do Codex; as correções acima não mudam tela. **Pendente (só se o João quiser):** a
  conferência do JSON privado (fora do repositório) antes de qualquer importação. Nenhum saldo compartilhado
  é ligado sozinho: só quando o João configurar no aluno.

---

## 2026-11-12 · Codex: preservar validade e estornos ao compactar o extrato

- Responsável: Codex. Base `71015ce7c7c53c95bea24c279d98184b87df4507`; branch `codex/preservar-validade-extrato-2026-11-12`.
- Problema reproduzido com dados fictícios: uma reposição de junho passava de vencida a válida em novembro quando a compactação lhe atribuía a data de movimentos de outubro.
- Correção preparada: preservar todos os movimentos de reposição, suas datas, ordem e referências; manter também referências ainda usadas por presenças/estornos. Compactar apenas os demais movimentos elegíveis, mantendo a soma por campo.
- Dez regressões passaram no V8 com as funções reais: validade, FIFO, desfazer anotação, estorno, referência de banco conjunto, outro aluno, compactação repetida, soma por campo e origem desconhecida. A primeira falha no código anterior, como esperado. CI completo ainda será conferido no head final.
- **Versão candidata: 2026-11-12-2. Publicação anterior confirmada: 2026-11-12-1** (#278). Estado final e referências de CI/publicação desta correção serão registrados no PR correspondente.
- Não recalcula saldos reais, não recupera datas já perdidas e não migra o modelo financeiro. Nenhuma tela ou regra do Firebase alterada; agenda Dia/Domingo, valores e ícones dourados preservados.
- PR #279 permanece separado: incorporar esta preservação junto da agenda publicada antes de revalidar a integração. Configuração de saldo compartilhado ainda precisa respeitar conflito de nuvem, conforme #275.

---

## 2026-11-12 · Codex: agenda publicada em Dia, com domingo para locações

- Responsável: Codex. Base `66a455948c42ce1906980ae48001b933a65e6246`; PR [#278](https://github.com/joaovictorteniscoach-cpu/familiajk/pull/278), branch `codex/creditos-unicos-implantacao-2026-11-12`.
- **Publicado: 2026-11-12-1**, merge `d94b48f469d699b69179951aed164b4f6f37736d`; head validado `d02eac54cf3d0ac4933e88fa233b05a488932ab2`. As prévias foram apresentadas antes de João pedir continuar.
- Agenda inicia em Dia nos dois apps. Semana, imagem e CSV incluem domingo. Novas aulas/torneios no domingo barrados no formulário, pedidos, voz e arraste; horários fechados e registros antigos preservados. Coluna mantém leitura em telas pequenas e ícones dourados continuam.
- **Testado:** CI completo [43200848720](https://github.com/joaovictorteniscoach-cpu/familiajk/actions/runs/43200848720) aprovado, incluindo checadores, demo, navegação/leitura e 17 casos com SDK Firebase e emulador. Testes específicos: 40 verificações da agenda; 28 cenários e 600 combinações do calculador isolado, sempre fictícios.
- **Publicação confirmada:** Pages [43240547784](https://github.com/joaovictorteniscoach-cpu/familiajk/actions/runs/43240547784) e monitor [43240646579](https://github.com/joaovictorteniscoach-cpu/familiajk/actions/runs/43240646579) aprovados. Gestão Pages, Aluno Pages e Aluno Netlify confirmados em 2026-11-12-1; site Netlify acessível.
- **Créditos reais:** nenhuma migração ou recálculo automático. Calculador em ferramentas não é carregado pelos apps. Integração e reconciliação seguem na [#275](https://github.com/joaovictorteniscoach-cpu/familiajk/issues/275); mensalidades e regras do Firebase preservadas.
- **Concorrência:** PR #279, de saldos compartilhados/minutos/acordos por mês, permanece separado e baseado na main anterior. Antes de integrar, incorporar esta agenda/Domingo, voz, carimbos, demo e testes e validar a combinação no head final. Preservar também o PR #273 de skill.
- Comparação com funções anunciadas pelo Atacante em `COMPARACAO-ATACANTE-2026-11.md`. Diretriz do João: facilitar tarefas de professor e aluno, reduzir ações repetidas e manter visual/ícones aprovados.

---

## 2026-11-12 · Codex: créditos fixos, agenda em Dia e comparação Atacante

- Base: `66a455948c42ce1906980ae48001b933a65e6246`; branch `codex/creditos-unicos-implantacao-2026-11-12`.
- Implementado em preparação: calculador isolado de mensalidade fixa, saldo acumulado só para extras, quinta aula ao valor unitário, modalidades separadas e pagador familiar único. Auditor lista pendências e não migra.
- Testado: 28 cenários matemáticos (mais 600 combinações), primeiro no V8 e depois em Node 22 no run 43182970403. Ajuste posterior do texto de auditoria de pagamentos parciais validado novamente no V8; validação completa do head final ainda pendente.
- Agenda preparada para 2026-11-12-1: inicia em Dia nos dois apps; semana inclui domingo nas telas e exportações; novas aulas/torneios no domingo barrados, locações mantidas. Guarda no formulário, pedido, voz e arraste. Marcações antigas preservadas.
- Comparação pedida: página pública do Atacante lida sem login ou contato. Recursos anunciados separados dos confirmados no código JV em `COMPARACAO-ATACANTE-2026-11.md`.
- Diretriz reforçada pelo João: facilidade para professor e aluno; preservar visual e ícones dourados; reduzir ações repetidas sem eliminar conferência financeira.
- **Publicado:** continua 2026-11-11-6. Nenhuma regra do Firebase, cadastro ou saldo real alterado.
- **Pendente:** testes completos e imagem da agenda; integração financeira de todos os caminhos e reconciliação de dados reais antes de ativar. O calculador NÃO é carregado pelos apps.

---

## 2026-11-12 · Codex: compatibilidade dos saldos conferidos — varredura concluída localmente

- Responsável: Codex. Branch local `codex/conciliacao-saldos-2026-11-12`, base
  `66a455948c42ce1906980ae48001b933a65e6246`. Main reconferida, ainda nesta base.
  PR #273 (skill para vídeos) não se sobrepõe. PR concorrente #278 prepara
  domingo/agenda em Dia e calculador isolado: toca agenda, voz, carimbos, demo,
  CI e este registro. Suas mudanças não foram incorporadas nem substituídas;
  quando integrar, preservar as duas linhas de testes e conciliar movimentos
  de aulas e carimbos a partir da main atualizada. Não ativar o calculador no app.
- **Implementado localmente:** banco de aulas/reposições e banco de locações,
  cada um com titular e participantes explícitos. Uso por presença ou uma única
  baixa por horário conjunto; extrato conserva o participante e o titular.
  Painéis contam o banco uma vez. Cobrança familiar continua independente.
- Configuração mostra os totais únicos antes de gravar, exige cópia anterior
  confirmada e permite desfazer enquanto não houver novos lançamentos. Nenhum
  vínculo ou saldo existente é migrado ao abrir o app.
- Tipo das reposições pode ser definido independentemente do pacote. Validade
  opcional do saldo inteiro: quatro meses corridos desde a última falta elegível,
  com ajuste de fim de mês. Origem desconhecida é preservada. Correções e viradas
  não reiniciam a data. A regra por lotes continua como padrão dos cadastros antigos.
- Duração por ocorrência em minutos, conservada ao mover a aula. Débito, estorno,
  fechamento e publicação preservam frações como 100 minutos, sem arredondar para
  meia aula. Estorno de aula anterior ao vínculo volta ao banco visível;
  desvincular e reutilizar um horário não mistura dois débitos. Mudança de dia
  conserva a referência conjunta; mover parte já confirmada exige desmarcar.
  Prévia e execução por voz usam o mesmo saldo, duração e baixa conjunta.
- Valor líquido explicitamente combinado por competência é preservado em
  `valoresMensais`; registrar pagamento captura esse valor. Alterar o cadastro
  atual não muda meses anteriores. Recebimentos confirmados sem dia podem ser
  representados por competência em `recebimentosSemData`, sem receita datada
  fictícia; referência de origem impede contar novamente ao localizar a data.
  Quitações manuais sem valor continuam quitadas mesmo após mudar o preço.
  Nenhum preço é inferido de um pagamento parcial ou migrado ao abrir o app.
- Cobrar pela agenda, desfazer a decisão e aceitar troca de plano atualizam o
  valor da competência atual, conservando o acordo anterior ao desfazer. Pedido
  de plano de participante não redefine o banco do titular.
- Publicação entrega somente o saldo efetivo e as regras do próprio aluno; não
  inclui IDs ou dados financeiros dos outros participantes do banco.
- Versão **candidata** `2026-11-12-3`: carimbos, caches e demo gerada sincronizados.
  PR #279. **Versão realmente publicada na abertura do PR: `2026-11-11-6`.**
  Nenhum merge, deploy de produção, escrita no Firebase ou JSON de importação
  realizado antes da aprovação completa do head pelo CI.
- **Testado localmente:** checadores de sintaxe/regras/P0/versão/tema; cadastro
  (70 verificações em Chromium/WebKit), contrato de saldos do aluno (48 nos dois
  temas e navegadores), créditos/estornos (13), plano família (15), presenças
  familiares (9), inativação/reposições (10), reposição/fixo (7). Teste novo de
  conciliação: 44 cenários em cada navegador, inclusive casos negativos de cópia,
  estornos, voz, mudança de horário, valor mensal e recebimento sem dia; incluído
  no CI. Regressões finais: pagamentos (38), renovação manual (20), fila (10),
  conversa por voz (25), cadastro (70), contrato do aluno (48), fumaça e checadores.
  O run inicial 43201149241 parou num teste antigo que alterava diretamente o
  preço após quitação zero; o cenário agora usa o cadastro real, conserva a
  exigência de cobrança atual e verifica também a quitação anterior. As 45
  verificações desse arquivo passaram localmente; validar novamente o head final.
  Varredura anterior por grupos cobrindo todas as telas: 1.379 toques,
  56 janelas percorridas (incluindo repetições entre grupos), zero erros. Somente dados fictícios, com rede externa bloqueada nos testes.
- Prévia aprovada pelo João nesta sessão; não repetir a aprovação.
- **Pendente:** publicação pelo fluxo de PR/CI no head exato,
  validação da versão publicada e, depois, preparação e
  conferência do JSON privado antes de qualquer importação. A conferência dos
  dados particulares permanece fora do repositório público.

---

## 2026-11-11 · Codex: validar o histórico Git no ambiente com navegadores

- O run 43044727731 iniciou a imagem oficial e passou nos checadores de apps,
  sintaxe e tema. Ao conferir a demo, Git reportou diretório não reconhecido
  como repositório dentro do volume montado.
- Registrar apenas o caminho físico do workspace como diretório confiável no
  container e validar checkout/HEAD/origin-main antes dos checadores. Sem wildcard,
  sem remover a conferência da demo ou de versão/histórico.
- Sem mudança nos aplicativos ou dados; validar novamente o head final. Prévias
  e proposta 2026-11-11-6 preservadas; resultado final fica no PR #277.

---

## 2026-11-11 · Codex: usar imagem oficial com navegadores preparados

- A rede para instalar dependências Ubuntu continuou impedindo o preparo no
  run 43042952777. A validação passa à imagem oficial Playwright 1.56.1 Noble,
  mesma versão do pacote e mesma base Ubuntu 24.04, com bibliotecas/navegadores
  preparados. Sem depender de apt na execução.
- Node 22/Python 3.12 preparados antes dos checadores; Java 21 preparado para o
  emulador Firebase. A etapa lança e fecha Chromium/WebKit para provar que
  ambos estão prontos. Os comandos de testes permanecem exatamente iguais.
- Limite de oito minutos mantido no preparo. Nenhum aplicativo, saldo ou regra
  financeira alterado. Proposta visual 2026-11-11-6, prévias já conferidas;
  aprovação/publicação depende do resultado completo do head final no PR #277.

---

## 2026-11-11 · Codex: alcançar também os mirrors indiretos do runner

- O log do run 43037733730 mostrou que a imagem usa `mirror+file:` e a lista
  `/etc/apt/apt-mirrors.txt` ainda escolhia Azure, mesmo com ubuntu.sources
  ajustado. DNS do mirror falhou e o preparo parou aos oito minutos.
- As duas listas indiretas do runner passam a apontar para os archives oficiais
  Ubuntu por HTTPS, incluindo segurança. Mantidas assinaturas, oito minutos e
  todos os testes. Nenhum arquivo de app ou regra de banco alterado.
- Estudo financeiro atualizado na issue #275 com a nova proposta 25%/mínimos,
  simulações fictícias e sequência de migração; nenhuma aplicação aos dados.
  PR #277 continua com proposta visual 2026-11-11-6 e depende da CI do head final.

---

## 2026-11-11 · Codex: corrigir mirror de instalação na máquina de testes

- Logs dos runs 43032962962 e 43036055179 mostram downloads Ubuntu do
  `azure.archive.ubuntu.com` repetidamente sem resposta; o segundo parou no
  limite de oito minutos, antes dos testes. Falha de infraestrutura de preparo,
  sem erro novo do aplicativo diagnosticado nesta etapa.
- A instalação usa o archive Ubuntu oficial por HTTPS na máquina descartável,
  mantendo distribuição, assinaturas e versões dos navegadores. Limite de oito
  minutos preservado. Nenhum teste é removido, ignorado ou relaxado.
- Nenhum arquivo dos aplicativos modificado; versão proposta 2026-11-11-6 e
  prévias de 0852c19101c21943566585a9bd5fb248d56896ee mantidas. Publicação
  continua dependendo da CI completa do head final; resultado no PR #277.

---

## 2026-11-11 · Codex: retomar validação e registrar nova proposta de créditos

- CI 43032962962 ficou mais de dez minutos na instalação dos navegadores, antes
  de executar os testes. A etapa recebe limite de oito minutos; nova execução
  em máquina limpa, com todos os testes preservados. Sem alteração nos apps,
  versão proposta continua 2026-11-11-6; resultado final no PR #277.
- João trouxe o resultado da enquete: uma única apresentação de créditos;
  aula realizada debita, aula não realizada preserva e saldo atravessa o mês.
  Estudar teto de 25% na mensalidade OU mínimos grupo R$270/particular R$480.
  Esta é a nova proposta em análise; não aplicar a orientação anterior de 50%
  automaticamente nem reabrir meses fechados. Centralizar estudo na issue #275.
- Simulação, origem/validade e migração exigem conferência separada. Nenhum saldo,
  cobrança, validade, crédito antigo ou dado real foi alterado por esta etapa.
  Pendentes: alcance dos mínimos, validade de quatro meses e cancelamento tardio.
  Sem novo acesso ao Firebase confirmado; estudo usa exemplos fictícios.

---

## 2026-11-11 · Codex: Torneio visível na barra do Aluno (complemento do PR #277)

- Pedido adicional explícito do João durante a validação: mostrar também o ícone
  do Torneio ao aluno. Mesmo responsável e branch; base deste complemento
  `4d0a7ab91095e5fb0008034ca2dbef43df1d9072`, ainda não publicada.
- Torneio passa do Perfil para a barra inferior, com o mesmo desenho da taça
  existente e acabamento dourado do Perfil. As seis abas anteriores permanecem.
  Badge transferido sem repetir ID; abrir Torneio por atalho/fala também seleciona
  a aba correta. Aluno Personal mantém a exclusão anterior do Torneio e seis abas.
- Layout reserva alvos de pelo menos 44 px e rótulos com pelo menos 12 px.
  Em até 369 px, sete opções em duas linhas para não encavalar os nomes;
  margem de conteúdo e posição padrão do microfone acompanham a altura. Ajustes somente nas folhas próprias de Aulas e Letras; fontes da
  Gestão e do gerador Saibro (CSS inline/visual-premium) não mudam.
- Teste de envios existente ampliado com navegação, indicador ativo, 320/390 px,
  largura dos rótulos/alvos, microfone sem sobreposição, Personal e saldos
  preservados, em Chromium/WebKit
  nos dois temas. Capturador agora espera o fechamento da ficha para a imagem da
  Gestão. CI e novas prévias deste head pendentes, conforme resultado final no PR.
- A primeira prévia de sete colunas falhou no WebKit de 320 px (rótulos maiores
  que seus botões); diagnóstico com fontes prontas confirmou o problema. Corrigido
  com duas linhas; em uma linha o espaçamento recebe ajuste de meio pixel
  para acomodar também os rótulos do Safari de 390 px. Matriz ampliada a 320/360/375/380/390 px.
- Os 48 cenários passaram no capturador 43030606959, head
  `95a6bb6349da9220663947ab8660422c01dbc85f`. A leitura das imagens no Safari
  revelou texto da página atravessando o vidro da barra: fundo tornado quase
  opaco, com o mesmo verde escuro existente, sem mexer nos ícones. Novas imagens
  e CI deste complemento precisam confirmar o resultado antes de publicar.
- CI completo 43031463891 interrompido por duas expectativas antigas no teste
  de locação: seis botões e Torneio selecionando Perfil. Alinhadas à nova aba
  pedida pelo João, preservando todos os cenários e cálculos de locação/aulas.
  Conferidos os 61 testes de navegador existentes para referências antigas da
  barra; não foi encontrada outra expectativa equivalente. Nenhum arquivo dos
  aplicativos alterado neste ajuste; as prévias de `0852c19101c21943566585a9bd5fb248d56896ee`
  continuam representando exatamente o código visual. Nova CI deve aprovar o
  head final; resultado final registrado no PR #277.
- Proposta **2026-11-11-6**, cinco carimbos e demo sincronizados. Sem mudança de
  regras, valores, fórmulas ou dados reais. O CI da proposta -2 pode ser
  substituído pela nova execução; não presumir aprovação por testes da base.

---

## 2026-11-11 · Codex: preservar os ícones dourados da barra inferior (PR #277)

- Pedido explícito do João após revisar as prévias: gostou da simplificação,
  mantendo o dourado original da Gestão nas barras inferiores.
- Responsável: Codex; mesmo branch `codex/auditoria-acoes-repetidas-2026-11-10`.
  Base desta alteração `7396ddd387c4707a4b13ff8e0d5d4ca821288aa2`;
  main conferida `c37a471dbe5b2dceedbe1d555d758c536269b2d1`.
- **Implementado no branch:** as seis abas do Aluno reutilizam os desenhos
  originais de `app-gestao/lib/icones.js`, sem redesenhar ou trocar os demais
  ícones do Aluno. As imagens decorativas ficam fora do nome acessível dos
  botões; rótulos, destinos e quantidade de abas preservados.
- A biblioteca de ícones, as cores e a barra inferior da Gestão não são
  alteradas. Regra registrada no DESIGN.md para preservar nas próximas mudanças.
  Não há alteração de CSS, regra do Firebase, valores, créditos ou dados reais.
- Pré-verificação em memória: compilação da biblioteca; igualdade exata dos
  seis desenhos com os originais da Gestão; demais ícones do Aluno idênticos.
  Captura existente da ficha preservada e captura de Alunos adicionada para
  mostrar a barra da Gestão sem janela sobreposta, com dados fictícios.
- Proposta **2026-11-11-2**, com cinco carimbos e demo sincronizados. A proposta
  -1 não foi publicada. O CI completo aprovou a base -1 no
  [run 42990783460](https://github.com/joaovictorteniscoach-cpu/familiajk/actions/runs/42990783460).
  Testes e revisão visual deste novo head pendentes; resultados finais ficam
  no PR #277. Nenhuma publicação é afirmada por este registro.
- Revisão financeira e acesso aos extratos reais continuam separados, conforme
  issue #275. Os saldos reais não foram modificados.

---

## 2026-11-11 · Codex: abertura da nuvem com consultas paralelas (extensão do PR #277)

- Pedido do João: buscar os dados sem anexos e melhorar a velocidade da nuvem.
  Mesmo responsável/branch do PR #277; base desta extensão
  `d2e7244780a7fc73aa3702bcc096539114ab6e01`, cujo
  [CI 42934799022](https://github.com/joaovictorteniscoach-cpu/familiajk/actions/runs/42934799022)
  aprovou as correções anteriores. Main publicada continua
  `c37a471dbe5b2dceedbe1d555d758c536269b2d1` (2026-11-10-2).
- **Implementado no branch, ainda não publicado:** a abertura inicia juntas as
  leituras da reserva e da v2, com os mesmos prazos, validação e comparação.
  `lerRetratoPartes` só obtém o snapshot; `lerPartes` confirma a base depois
  de ambas terminarem. Não adota v2 cedo enquanto a reserva ainda está pendente.
  Preservadas proteção contra cópia menor, edição offline, conflitos e falhas.
- Nenhuma redução de confirmação de gravação, troca de regra do Firebase,
  mudança de polling/reconexão, migração ou alteração de saldo/valor/validade.
  Só reduz espera em série; a quantidade de consultas permanece a mesma.
- **Verificado em memória, com trechos reais das funções:** latências fictícias
  500 ms + 700 ms → antes 1.200 ms, depois 700 ms. Snapshot chegando primeiro
  espera a reserva antes de confirmar a base; v2 recusada conserva a reserva.
  Não é medição da internet do iPhone nem promessa de velocidade fixa.
- Preparados 14 cenários de navegador em Chromium/WebKit: ordem das respostas,
  ausência de adoção/gravação antecipada, recusa em cada caminho, falha nas duas,
  prazo esgotado, cópia local preservada e v2 menor/mais antiga. Incluídos no
  começo do CI. Sintaxe dos arquivos alterados passou; CI completo deste novo
  head ainda pendente. Resultado final será registrado no PR #277.
- Demo atualizada. Proposta 2026-11-11-1 nos cinco carimbos; a proposta anterior
  2026-11-10-3 nunca foi lançada. Prévias anteriores preservadas; nenhuma tela ou
  estilo alterado por esta extensão.
- **Decisão financeira confirmada pelo João:** teto padrão de 50% vale para os
  meses atuais; houve descontos históricos maiores. Preservar pagamentos e
  acordos existentes e conferir cada exceção, sem criar dívida retroativa.
  Particular/grupo usam o valor do tipo da aula, conforme confirmação anterior.
  Detalhes e falha de resumo que muda idade dos créditos estão na issue #275;
  nenhuma dessas regras foi aplicada aos dados nesta etapa.
- **Busca dos dados:** GitHub não contém backup/relatório real; no Escritório JV
  foram encontrados somente dois resumos criptografados de 08/10, e nenhum
  extrato completo nas solicitações/eventos consultados. Sem sessão documental
  conectada. App do aluno no Netlify é estático; não há formulário com backups.
  Acesso ao projeto Firebase requer autenticação própria, independente do GitHub.
- Encontrado conector oficial Firebase disponível, com ferramenta de leitura do
  Realtime Database; sugestão de adicionar foi apresentada. Instalação/conexão
  **não confirmadas**. Só buscar dados reais após confirmar esse acesso, apenas
  leitura; jamais commitar backup, dados reais ou credenciais. Busca e preparação
  de desempenho continuam sem mudar ou publicar registros de alunos.
- **Publicado:** permanece 2026-11-10-2. Aprovação de publicação e revisão dos dados
  não são presumidas pela melhoria de desempenho; revisão financeira segue pendente.

---

## 2026-11-10 · Codex: envios confirmados e ações resumidas (PR #277; proposta 2026-11-10-3)

- Responsável: Codex; mesmo branch `codex/auditoria-acoes-repetidas-2026-11-10`
  do PR #277. Base publicada `c37a471dbe5b2dceedbe1d555d758c536269b2d1`;
  registro anterior preservado, pai `f2982389276e4ec3eedffe593a5c546d7b3647c5`.
  João pediu testar as propostas, revisar os números e levantar as dúvidas.
- **Implementado no branch, não publicado:** Pix e locação aguardam resposta antes
  de anunciar envio. Falha mantém a janela; botões barram toque repetido.
  Pedidos iguais em andamento compartilham um envio. Removido o laço de três
  `push`: o SDK já mantém/reenvia a mesma gravação pendente.
- Compras, planos, dinheiro/cartão, renovação e termo também aguardam o resultado.
  Renovação/termo não ganham marca local se a fila recusar. Aviso de pagamento
  continua em análise, sem marcar pago. O link real de cartão abre no toque,
  preservando o funcionamento no Safari.
- Eliminados atalhos repetidos de reposição no Início e em Créditos, mantendo
  saldo em destaque e ação no próprio painel. Removida a saída automática ao
  WhatsApp após ações enviadas; o contato explícito com a academia permanece.
  Locação mantém a notificação existente e aprovação manual; não vira reserva
  confirmada nem bloqueio automático do horário.
- Ficha da Gestão mantém aula/dinheiro/histórico/treino aparentes. Ajustes manuais,
  WhatsApp e cadastro ficam em "Mais ações", sem mudar a operação dos botões.
  Cores/fontes preservadas; demo sincronizada; proposta -3 e caches Aluno52/Gestão55.
- Janela única foi reavaliada: o fluxo já usa três ações (horário, atividade e
  confirmação). Juntar as janelas não elimina um desses toques. Recomendação desta
  etapa: preservar o fluxo validado e suas verificações, sem criar outra forma
  de agendar ou repetir o trabalho do PR #276.
- **Verificado antes do envio:** compilação dos scripts alterados e funções reais
  em memória. Reproduzido o Pix com sucesso/fechamento antes da nuvem na base;
  a correção espera, aceita R$435, barra o segundo toque e preserva a janela na falha.
  Sem execução local de shell/navegador disponível.
- Preparados 44 cenários de navegador (Chromium/WebKit × dois temas), incluindo
  falha/sucesso/sem nuvem, dependente, dois toques, outros tipos de pedido, vaga
  ocupada durante a leitura, cancelamento com quatro horas e invariância dos saldos.
  Teste incluído no começo do CI. **CI completo e revisão das imagens pendentes**;
  resultados do commit exato serão registrados no PR.
- **Revisão numérica somente com exemplos fictícios, usando a função publicada:**
  8 aulas/R$640/10 reposições → teto atual 25%, usa 2 e abate R$160.
  Dupla antiga e nova, 4 aulas/R$360/2 reposições → ambas usam 1 e abatem R$90.
  Misto 4+4/R$1.000/3 reposições → usa 2 e abate R$250 pelo valor médio atual.
  Isso não comprova a reconciliação de nenhum aluno real.
- Divergências identificadas, **sem alteração financeira**: teto publicado 25%,
  enquanto João definiu 50% (falta a data de vigência); arredondamento inteiro
  em `descReposInfo`: 1 de 4 aulas sobre R$735 vira R$184, em vez de R$183,75.
  A cotação de locação também arredonda reais inteiros: R$70/h por 75 min vira
  R$88, em vez de R$87,50. Registrar e corrigir numa etapa financeira com critério
  explícito; não reescrever valores históricos automaticamente.
- Para saldos reais falta o backup/extrato completo nesta conversa; arquivos enviados
  em outro chat não estão disponíveis. Ajustes sem justificativa não são presumidos
  errados. A issue #275 continua centralizando a regra financeira proposta.
- **Atualização em 11/11 UTC:** João confirmou desconto pelo **valor do tipo da aula**,
  sem média comum entre particular e grupo. Decisão acrescentada à issue #275.
  Ainda faltam a vigência de 50% e o backup/extrato completo.
- CI parcial: verificações estáticas e pacote público passaram; o run
  [42934249330](https://github.com/joaovictorteniscoach-cpu/familiajk/actions/runs/42934249330)
  concluiu os 44 cenários novos e parou depois no teste antigo de locação que ainda
  exigia abrir WhatsApp. Essa expectativa foi alinhada ao envio no app, mantendo
  a checagem de que as horas não são consumidas pelo pedido.
  Extrator do teste financeiro preserva `async`; relógio dos testes de Safari é
  instalado uma vez por contexto. Sem mudança adicional no código dos apps.
  CI completo do head final continua pendente; resultado ficará no PR #277.
- **Publicado:** permanece 2026-11-10-2. Dados reais, extrato, saldos, mensalidades,
  desconto, validade e regras do Firebase não foram modificados. Não integrar nem
  publicar a proposta -3 antes do CI e da revisão visual exigida em DESIGN.md.

---

## 2026-11-10 · Codex: conferência de ações repetidas e etapas dispensáveis (somente auditoria)

- Responsável: Codex; branch `codex/auditoria-acoes-repetidas-2026-11-10`;
  base main `c37a471dbe5b2dceedbe1d555d758c536269b2d1`.
  Pedido do João: verificar ações duplicadas/desnecessárias para deixar os apps mais resumidos.
- Estado: **propostas abaixo; nenhuma correção implementada ou publicada nesta auditoria**.
  Somente este registro é acrescentado. Não altera dados, saldos, pagamentos, reservas,
  regras do Firebase, versão, cache ou o PR #273 (banco de exercícios).
- Referência da versão em uso: PR #276 integrado; v2026-11-10-2.
  CI do head aprovado: [42892824012](https://github.com/joaovictorteniscoach-cpu/familiajk/actions/runs/42892824012);
  Pages: [42911412675](https://github.com/joaovictorteniscoach-cpu/familiajk/actions/runs/42911412675);
  monitoramento: [42911486971](https://github.com/joaovictorteniscoach-cpu/familiajk/actions/runs/42911486971).
  Esses resultados pertencem à entrega anterior, não a novos testes desta conferência.

Achados, por prioridade (linhas da base acima):

1. **Confirmação do envio antes do sucesso.** No aluno, `jaPagueiPix`
   (`app-aluno/index.html:4630`) chama `enviarPedido` sem aguardar e mostra
   "João avisado"; `enviarPedido:4744` não informa erro ao esgotar as tentativas.
   `confirmarLocacao:5678` só dispara a notificação genérica e abre o WhatsApp;
   `notificarJoao:2784` não aguarda a gravação e ignora falhas.
   Assim, o texto de sucesso pode aparecer sem confirmação do envio.
   Proposta: resultado explícito, aguardar gravação e mostrar falha/tentativa quando necessário.
   Pix continua sendo aviso de pagamento em análise; isso não comprova pagamento recebido.
   Locação continua dependendo da confirmação da academia. Não retirar o WhatsApp desse
   caminho antes de garantir o registro do pedido. Não foi constatada perda de pedidos reais.

2. **Reposição com duas entradas na mesma tela.** Início: cartão de reposições
   (:1975) e ação rápida "Solicitar reposição" (:2013) chamam `irMarcarReposicao`.
   Créditos: botão do painel (:2127, visível com saldo) e ação rápida (:2153)
   chamam a mesma função. As regras CSS consultadas não escondem essas ações rápidas.
   Proposta: manter o saldo bem aparente e um botão junto dele, retirando a repetição
   da mesma tela; preservar atalhos úteis entre telas e os estados sem saldo.

3. **Saída automática para o WhatsApp após pedido pelo app.**
   Reserva (:5795) e cancelamento (:2862) abrem WhatsApp depois de aguardar
   a gravação na fila. Proposta: manter o aluno no app, com status claro e
   contato opcional "Falar com a academia". Preservar aviso à Gestão, registro durável,
   limite de quatro horas, confirmação de cancelamento e releitura de disponibilidade.
   Não tratar notificação e fila de reserva como dois débitos ou duas reservas.

4. **Menos janelas para agendar.** Após tocar em Livre, a escolha da atividade
   leva a outra janela de agendamento. Avaliar uma janela com atividade,
   campos relevantes e uma confirmação final. Manter somente opções permitidas,
   capacidade 1/2/3/4, divisão por atividade, renovação segura e bloqueio de duplo envio.
   Não duplicar as melhorias de Livre/Ocupado já publicadas no PR #276.

5. **Ficha da Gestão mais curta.** Em `app-gestao/lib/app-gestao.js:8551–8594`,
   manter ações frequentes aparentes e avaliar recolher ajustes manuais e funções
   ocasionais em "Mais ações". Encurtar textos repetidos e usar "academia" nas
   mensagens institucionais pertinentes, sem substituir nomes/chaves/motivos do extrato
   globalmente. "Usar reposição" no alerta (:8548) e na seção Aula (:8556) são
   condicionais mutuamente exclusivos; não são dois botões simultâneos.
   "Registrar pagamento" também muda de seção conforme o estado; preservar essa lógica.

- Verificação realizada: leitura do código e CSS da base, conferência de main,
  PRs e issues abertos. Não houve execução nova de navegador nem acesso ao extrato real.
  Não se afirma auditoria financeira ou correção dos créditos.
- Próxima implementação deve testar envio com sucesso/falha/sem nuvem e toque repetido;
  saldo zero/positivo, dependentes e pacote misto; reservas exclusivas e compartilhadas;
  cancelamento no limite de quatro horas. Rever a imagem antes de publicar mudança de tela.
- A proposta financeira de unificação dos créditos permanece na issue #275 e não é
  duplicada por este registro. Correções de dados reais continuam retidas até reconciliação.

---

## 2026-11-10 · Codex: agenda do aluno com Livre/Ocupado e opções após toque (proposta 2026-11-10-2)

- Responsável: Codex; branch `codex/agenda-aluno-livre-ocupado-2026-11-10`; base main `9e8fbdea17188f8037be8acdbd2252e4e58d75f1`.
  Implementação do plano aprovado pelo João; sem publicação nesta etapa.
- Dia/Semana: "Livre" para qualquer atividade permitida; "Ocupado" sem vaga. As próprias
  aulas e pedidos preservam identificação/cancelamento; a lista de espera permanece.
  Passados continuam encerrados. Mês conta cada horário uma vez e identifica dia sem vaga.
- Removida a escolha prévia de atividade. Preferência antiga no aparelho não filtra mais.
  Toque mostra todas as opções permitidas; voz/atalhos com atividade explícita continuam.
  Horário só de locação/torneio não oferece reposição/aula. Confirmação relê a nuvem e
  recusa mudança de atividade, mantendo capacidades e reserva única existentes.
- Cores, fontes e estilos gerados preservados. Em coluna estreita "Ocupado" pode usar
  "Ocup." pelo ajuste de rótulos existente; o título mantém o texto completo.
- Preparados 64 cenários de navegador (Chromium/WebKit, dois temas), capturas em artefatos
  e regressões de semana, lista de espera, locação, letras e reservas exclusivas.
  Validação prévia: 19 verificações das funções reais em memória e sintaxe de três scripts
  inline, sem falhas. Ambiente de shell/navegador local indisponível; CI completo pendente.
- Proposta 2026-11-10-2: cinco carimbos, caches Aluno v51/Gestão v54 e demo sincronizados.
  Não houve mudança de saldos, cobrança, extrato, dados reais ou regras do Firebase.
- Regressão antiga de reposição em horário só de locação alinhada ao plano; a Gestão
  mantém suas ações manuais. Testes alterados rodam primeiro, sem duplicar chamadas.
  Log integral do navegador fica no artefato; console mostra final limitado, mantendo
  o código de erro original (evita falha de transporte ao consultar logs extensos).
- Pendente: validação completa do commit final e revisão das imagens. A publicação fica
  retida até aprovação visual do João, conforme DESIGN.md e o plano aceito. Resultado do
  CI e links das prévias serão registrados no PR; esta entrada não afirma publicação.

---

## 2026-11-10 · Claude Code: Gestão sem atualizar nem conectar (iPhone) — reconectar a nuvem (v2026-11-10-1)

**Pedido do João** (foto do iPhone às 05:07, v2026-11-09-3): "veja porque não está atualizando e
conectando… ou deixar visualmente menos carregado e mais funcional".

- Causa: no iPhone, app parado/em segundo plano perde a conexão do Firebase sem aviso; o SDK
  espaça as tentativas (até minutos). A gravação final (`transacaoConferida` → `ref.transaction`)
  não tinha prazo: com a conexão morta no meio do envio ela ficava esperando, e como
  `_salvamentoEmCurso` seguia ocupado, nenhuma outra tentativa começava — o quadro ficava em
  "Aguarde a confirmação da nuvem" até fechar o app. As regras do Firebase não recusam nada da
  v2 (só exigem a conta do dono).
- Agora `reacordarNuvem` (goOffline → goOnline, no máximo 1 a cada 15 s) faz o SDK reenviar a
  MESMA gravação: envio sem resposta em 20 s (vigia no `subirPartes` e no intervalo de 30 s),
  "Tentar salvar agora" (na hora), voltar ao app depois de 30 s parado, evento `online`.
  Não abandona a transação (evita conflito falso) nem grava duas vezes.
- Quadro diz o motivo (`motivoPendente`): conexão caiu no meio/reconectando, nuvem não respondeu,
  login a renovar (recusa), Firebase não carregou; mostra "Última tentativa". Datas numa linha só
  e botão "Baixar cópia" (mesma função) para os dois botões caberem lado a lado.
- **O app todo** (João: "não era apenas o aviso… e sim todo o app"): pedidos, vínculos,
  confirmações, cadastros, autoavaliações, mapa e agenda dos professores chegam por leituras a
  cada 30–45 s, e com a conexão morta todas falhavam juntas, sem aviso. `vigiarConexaoNuvem`
  ouve `.info/connected` (liberado no `caminhoPermitido` do modo professor: estado local, só
  leitura): desligado 20 s com o app na tela → selo "↻ Nuvem" e `reacordarNuvem`; ao voltar
  depois de 15 s fora, ao voltar ao app (30 s+) e no `online` → `atualizarDaNuvem` busca tudo
  na hora. Só lê; não grava.
- Teste `testar-nuvem-reconectar-browser.cjs` (8, nuvem simulada, no validar-pr).

## 2026-11-09 · Claude Code: CI vermelho do PR #272 (head 67869c2) — teste e sinal de nuvem preso

- CI `validar` falhou em `testar-contraste-fechamento-browser.cjs`: o teste chamava `saveAluno()`
  sem esperar (agora é assíncrono, com cópia confirmada). Passa a aguardar o resultado
  (`return saveAluno()`/`await`), inclusive nos dois saves seguidos pai → filho.
- Defeito real achado ao reproduzir: `copiarAntesDoCadastro` barrava o save sempre que
  `_nuvemMuda` estava ligado. Esse sinal fica `true` o resto do uso depois de UMA demora da
  nuvem na abertura (`comPrazo`), então um 4G lento ao abrir a Gestão travava todo cadastro com
  mensalidade/pacote/saldo ("A sessão ou a nuvem mudou durante a cópia"). Agora só barra se
  ele ligou DURANTE a cópia (`contexto.nuvemMuda`). Conflito de nuvem, troca de sessão e
  `_espacoTrocou` continuam barrando como o Codex fez.
- Teste novo no `testar-cadastro-simples-browser.cjs`: nuvem lenta na abertura salva; estouro
  durante a cópia não grava. Bateria local: 60 ok; 4 só do ambiente (WebKit ×3, simulador
  Firebase ×1). Demo regenerada; versão continua `2026-11-09-3`.
- Em aberto para o João: (1) dupla antiga com −1 solto — o aluno via 3 (certo) e com a leitura
  do Codex passa a ver "4 · outro saldo: −1 de grupo"; (2) a renovação pelo app do aluno agora
  cobra a mensalidade do cadastro, não a tabela.

## 2026-11-09 · Codex: cópia confirmada e proteção dos créditos no cadastro (PR #272)

- Responsável: Codex; branch `codex/protecao-creditos-pr272-2026-11-09`, incremento do
  [PR #272](https://github.com/joaovictorteniscoach-cpu/familiajk/pull/272), head de partida
  `caf6bd4c6b5005ae5bc313605062609a41040c14`; main `cd0c9e7579b42cfb7e6740a5a82cbf8932a18ad4`.
  Proposta `2026-11-09-3`; não publicada nesta etapa de implementação.
- A V2 de leitura foi aprovada no CI completo
  [42611029813](https://github.com/joaovictorteniscoach-cpu/familiajk/actions/runs/42611029813):
  48 cenários de pacote em Chromium/WebKit e dois temas; capturas revisadas.
  O merge foi retido por uma falha concreta: saveAluno iniciava a cópia, mas
  movia os saldos sem esperar nem conferir sucesso.
- Corrigido: alterações de pacote, saldo, mensalidade ou família exigem
  confirmação booleana true da cópia original antes de mover ou sobrescrever.
  Uma cópia por operação, antes também da mudança de metadados. Falha/rejeição/
  ausência de resposta em 8 s preservam cadastro e extrato e liberam a tela.
- Duplo envio bloqueado. Banco substituído/alterado, sessão/conflito mudando,
  campos editados, janela fechada ou outro aluno aberto invalidam a operação.
  Cadastro que ficou antigo enquanto estava aberto exige nova conferência.
  Não é usado comPrazo: prazo local não marca falsamente a nuvem como falha.
- saveAluno retorna Promise; testes/callers de renovação, família e pagamentos
  aguardam o resultado. Mocks só confirmam cópia quando retornam true.
- Teste de cadastro ampliado para 68 verificações em Chromium/WebKit: originais
  e falhas de backup, espera, duplo toque, resposta tardia, alterações de base,
  correção manual, juntar, família, soma do misto, saldo fracionário/negativo,
  estorno no saldo original e pacote único sem duplicação ao salvar de novo.
  Leitura do app-aluno (48) permanece intacta. CI final precisa confirmar tudo.
- Demo regenerada, cinco carimbos/caches sincronizados. Nenhuma alteração
  visual, regra Firebase, dado real ou acerto automático de crédito.
  A aprovação/publicação só será avaliada após CI do commit final, revisão
  das evidências e conferência de main/PRs concorrentes. Resultado final,
  versão entregue e monitor serão registrados no PR.

---

## 2026-11-09 · Codex: compatibilidade dos pacotes no app do aluno (PR #272)

- Responsável: Codex; branch `codex/compatibilidade-pacotes-aluno-272-2026-11-09`, correção incremental
  do [PR #272](https://github.com/joaovictorteniscoach-cpu/familiajk/pull/272).
  Base main `cd0c9e7579b42cfb7e6740a5a82cbf8932a18ad4`; head examinado do Claude
  `d0c8b8979a2409816fed82e1e0fc2151d0330fa4`. Proposta `2026-11-09-2`.
- Pedido: não aprovar antes de corrigir a leitura e validar particular, dupla
  e misto, mantendo cadastros antigos. Sem publicação nesta fase de implementação.
- Reproduzido: o PR corrigia o bloco de saldo antigo (escondido), mas Início e
  Créditos ainda somavam `creditos + credGrupo`. Dupla antiga com 4 créditos e
  −1 solto via 3; dupla nova com 3 no pacote e 1 solto via 4. Também havia
  aviso de crédito do tipo errado ao agendar e uma parte do misto marcada
  como plano completo na tabela.
- Leitor preserva plano/creditos do legado, planoGrupo/credGrupo do grupo novo,
  e as duas parcelas do misto (zero/negativo/número em texto incluídos).
  Sem plano nem planoGrupo, conserva crédito avulso do legado. Só lê.
- Cartões visíveis usam o mesmo leitor; detalhes do misto e de saldo separado
  aparecem em texto nas peças existentes. Não muda CSS, cores ou componentes.
  Voz, resumo, WhatsApp, plano atual e aviso ao agendar seguem a mesma leitura.
- Aviso de consumo distingue o contexto do pacote: mudar a origem da leitura
  não inventa débito; consumo de grupo no misto também é detectado.
- Renovação lê a mensalidade publicada do cadastro, inclusive zero e misto.
  Sem valor no legado, tabela só para pacote simples; valor oculto não vira
  cobrança estimada. Não grava mensalidade nem corrige saldo.
- Preparados 48 testes específicos: Chromium/WebKit nos dois temas, publicação
  REAL da Gestão com e sem pacote único antes de alimentar o aluno, cartões
  realmente visíveis, voz, resumo, saldo cruzado, renovação e leitura sem mutação.
  Capturas e CI do head final precisam ser revisados antes da avaliação do merge.
- Preservado todo o trabalho do Claude em cadastro, débito, reposição, família,
  estilos/tema/demo e testes. Cinco carimbos/cache sincronizados, demo regenerada.
  Sem dados reais nem mudanças de regras. Resultados finais e entrega serão
  registrados no PR #272 após testes e decisão de publicação.

---

## 2026-11-07 · Claude Code: cadastro e cartão do aluno simples — um pacote, um saldo (v2026-11-07-1 → v2026-11-09-1)

**Pedido do João:** deixar o "Editar aluno" e o cartão "muito mais simples, menos poluído";
"quando eu escolho o tipo de pacote, a aula que eu adiciono já vai direto para aquele pacote…
quando coloca um e outro, acaba dando diferença". Escolhas dele: um pacote por aluno (misto só
para quem faz os dois); "só quando tem as duas vai aparecer a barrinha créditos em grupo,
créditos particular".

- Causa da "diferença": a dupla cadastrada do jeito antigo guarda o pacote em `plano` e o saldo
  em `creditos`. O ✓ num horário de grupo descontava de `credGrupo` (0 → −1, "extra a cobrar")
  e os créditos ficavam parados. Agora a aula do MESMO tipo do pacote sai de onde o pacote mora
  (`campoDoPacote`/`tipoDoPacote` → `ordemDoDebito`); aula de OUTRO tipo continua outro produto
  (regra de 22–23/10). `tipoReposDe`/`tipoReposAluno`: a reposição da dupla antiga é de grupo.
- Cadastro: caixa "Pacote do aluno" (botões de tipo + 🔑 Só locação, aulas por mês, mensalidade,
  vencimento), "Saldo agora" (um número; dois só no misto) com "Corrigir saldo" fechado, e
  "Mais opções" (família, situação, professor, categoria, links, novo tipo de pacote). Mesmos
  campos e ids de antes; `a-tipo` virou select escondido atrás dos botões. Botão
  "+ Também faz aula em grupo/particular" liga o misto.
- Trocar o pacote leva o saldo junto SÓ depois de perguntar (`mudancasSaldoPacote` no
  `saveAluno`; Cancelar volta ao cadastro); misto que deixa um dos tipos pergunta se junta a
  sobra (Cancelar = fica separada). Versão salva antes; extrato "Saldo mudou junto com o pacote".
- Saldo solto do mesmo tipo (dupla antiga com −1 de grupo, o defeito acima): `saldoForaDoPacote`.
  Ficha avisa em "Pede atenção" → "Conferir e juntar" abre o cadastro; "Juntar ao pacote" só muda
  os números na tela e grava ao salvar ("Saldo juntado ao pacote" no extrato, versão salva).
  A conferência (`achadosDoAluno`) só lista. Nada é corrigido sozinho.
- Ficha: "Pacote Dupla · 4 aulas/mês", um saldo e um botão "Aula realizada"; misto mostra os
  dois saldos e os dois botões.
- Teste: `testar-cadastro-simples-browser.cjs` (17, no validar-pr).
- App do aluno (09/11, João: "corrija o texto e os números sem mexer no visual"; v2026-11-09-1):
  a dupla cadastrada do jeito novo (pacote em `planoGrupo`/`credGrupo`) recebia "Seus créditos
  acabaram — esta aula entra como extra" a cada aula marcada; o assistente respondia "0 créditos,
  3 de grupo"; o resumo do mês e a mensagem de WhatsApp ao João diziam "0 créditos + 3 em grupo".
  Agora `saldoPacoteAluno` (mesma conta do `campoDoPacote`) dá o saldo do pacote para esses
  textos, para o aviso de crédito usado, a renovação e o plano atual na tabela de planos. O
  cartão antigo `#bloco-saldo` (escondido pelo visual atual) também segue a regra. Misto
  continua com os dois saldos. Teste `testar-saldo-pacote-aluno-browser.cjs` (7, no validar-pr).

## 2026-11-05 · Claude Code: agenda do aluno pergunta "O que você quer marcar?" (mesma v2026-11-05-1)

**Pedido do João:** "tem tantas opções que o aluno acha que tem horário livre para aula. Ele
aperta e só tem horário livre para locação ou torneio… você deseja aula? Aí aparece só os
horários de aula. Ou quando não tiver disponível, aparecer apenas locação."

- Causa: na visão do dia, o horário só de locação aparecia "Disponível · ver opções", igual ao
  de aula; na semana, os dois eram "Livre" verde (escolha de 20/10 para tirar o "Loc." com cara
  de cadeado).
- Agora, acima de Dia/Semana/Mês: "O que você quer marcar?" 🎾 Aula · 🔑 Locação · 🏆 Torneio
  (a aba Torneio só com torneio ativo). Lembrado só no aparelho (`jv-ag-quer`); quem não tem
  plano de aula começa em Locação.
- Verde só o que serve para a escolha (`cabeNoSlot`, a mesma regra das opções de
  `escolherSlot`). O resto aparece listrado com o que ele é ("Livre para locação", "Aula em
  grupo"); o toque explica e diz qual escolha usar. Nunca "sem aula" (decisão de 27/10).
- Dia ou semana sem nenhum horário para a escolha: aviso + botão "Ver N horários livres para
  locação" (`avisoSemQuer`). O mês conta só o que serve.
- Tocar no verde abre só as opções daquela atividade; vindo da voz ou da lista de espera
  (`gotoBook(...,'aula')`), abre as de aula; horário que não tem a atividade mostra tudo o que tem.
- `setView`/`gotoDay` só mexem nas abas Dia/Semana/Mês (antes apagavam o "on" de todo `.seg`).
- Testes: `testar-agenda-quer-aluno-browser.cjs` (9, no validar-pr, com medição de leitura);
  `testar-semana-livre` e `testar-locacao-minhas-aulas` atualizados para as duas escolhas.

## 2026-11-05 · Claude Code: crédito sai uma vez por aula e volta quando a aula sai da agenda; extrato por mês (v2026-11-05-1)

**Pedido do João:** "às vezes aparece menos um, mais um, correção de crédito, saiu um, saiu
outro… muito extenso e confuso. E às vezes tira créditos do aluno a mais… ou ele faz a aula e
esse crédito não é debitado."

Reproduzido com dados fictícios (a presença é guardada pela chave dia|hora|aluno):
- arrastar aula com ✓ para outro horário deixava o ✓ preso no antigo; a aula aparecia sem ✓
  no novo e, marcada de novo, tirava outro crédito. Arrastar aula fixa ainda mudava as semanas
  que já passaram (a aula dada às 18h aparecia às 19h sem ✓);
- cancelar "só hoje" ou apagar a aula depois do ✓ não devolvia o crédito;
- "Usar reposição" no cartão + ✓ no horário de reposição tiravam duas reposições;
- dois toques rápidos no ○ marcavam e desmarcavam: aula sem débito e "−1 / +1" no extrato;
- extrato: a virada do mês aparecia em duas linhas soltas e o "Ficou" pulava entre créditos e
  reposições sem dizer qual.

O que mudou (Gestão):
- `levarMarcas`: ao arrastar (`moverEntrada`, troca de lugar) ou mover o dia (`moverDia`), o ✓,
  a falta ou o aviso trocam de chave junto, e o `ref` das linhas do extrato também: nada é
  devolvido nem descontado de novo.
- Aula fixa arrastada muda só da data arrastada em diante (`moverFixoDesde`: encerra o fixo na
  véspera e cria o novo, como `removerFixo` já fazia); exceções futuras vão junto se o dia da
  semana é o mesmo.
- Cancelar só hoje / apagar aula avulsa / tirar da grade com marcação: pergunta e devolve
  exatamente o que saiu (`devolverMarcas`, via `estornoPorRef`).
- `usarRepos` grava a aula do dia (manual, tipo reposição) e pergunta se já há aula hoje; o ✓
  da agenda reconhece e troca em vez de tirar outra. Locação: mesma pergunta nos dois sentidos.
- Toque duplo no ○: o segundo em menos de 1 s é ignorado, só no botão da tela (`tocarPresenca`).
- Conferência (só lista): marcação fora do horário da agenda (e "POSSÍVEL DESCONTO EM DOBRO"),
  aulas que passaram sem ✓ (mês atual e anterior), reposição do cartão + agenda no mesmo dia.
- Acerto acionado pelo João no Histórico de aulas (`renderHistFora`/`acertarFora`): levar o ✓
  para o horário da aula, apagar e devolver, ou só apagar; versão guardada antes e desfazer pelo
  Histórico de mudanças. Caixas claras do Histórico com letra escura (`.ha-caixa`).
- Extrato resumido: separado por mês, virada numa linha ("Sobra de outubro virou reposição"),
  nome do saldo ao lado do "Ficou". Nada muda nos dados; "Ver detalhado" continua igual.
- Testes: `testar-creditos-marcas-browser.cjs` (13 verificações, no validar-pr; falha na versão
  anterior); `testar-extrato-resumido` e `testar-renovacao-debito` com o texto novo do extrato.
- Nenhum saldo de aluno é corrigido sozinho; regra do Firebase e app do aluno sem mudança.

## 2026-11-04 · Claude Code: aluno não recebe mais "Não consegui conferir sua agenda na nuvem" à toa (v2026-11-04-1)

**Pedido do João (print do app do aluno, "Próximas aulas"):** "Porque está ocorrendo esse erro pro aluno?"

- Causa principal: antes de confirmar presença, cancelar ou agendar, `atualizarGradeReserva`
  exigia `.info/connected` = true numa leitura só (`once`, desde 07/10). Essa leitura é
  local: enquanto o Firebase ainda está conectando (app recém-aberto ou voltando do
  segundo plano no iPhone) ela devolve `false` na hora, mesmo com internet. Conferido
  com o SDK do app (10.12.2) e servidor falso: `false` em ~0,2 s, `true` só depois do
  aperto de mão. Quando a conexão anterior durou pouco, o SDK ainda volta por HTTP comum
  antes do websocket, o que demora mais.
- Agora `esperarConexaoNuvem` espera a conexão (até 10 s) e chama `goOnline()` (conectar
  já, sem esperar a pausa entre tentativas; sem efeito se já conectado). Sem conexão
  depois disso, o aviso de antes ("Tente novamente com internet").
- Segunda causa possível com o mesmo aviso: aparelho ainda não liberado em Acessos do
  aluno. Ele vê as aulas pela cópia antiga, mas não lê `alunos_privados/<uid>`. Agora o
  aviso diz "Este aparelho ainda não foi liberado pelo João" (`erroNuvem`/`avisoFalhaNuvem`).
- Aviso do rodapé (`toast`) quebra a linha em vez de cortar ("Tente …" no print) e fica
  mais tempo quando o texto é longo; aviso novo não some no tempo do anterior.
- Não mexe em crédito, valor, reserva, regra do Firebase nem na Gestão.
- Teste novo `testar-conexao-nuvem-aluno-browser.cjs` (no validar-pr): SDK real do app
  com servidor falso, só dados fictícios; falha na versão anterior com o mesmo aviso do
  print.
- `testar-seguranca-pagamentos-browser.cjs` tinha "2026-10" fixo com o relógio real e
  falhava desde 01/11 (também no validar-pr). Só no teste: o relógio da página começa em
  20/10/2026 e anda normalmente; o carimbo da "nuvem" do teste usa o relógio da página.
- `testar-salvamento-firebase-browser.cjs` (emulador, só no CI) usa uma cópia própria da
  `atualizarGradeReserva` antiga; não foi alterado.

## 2026-10-29 · Claude Code: Agenda abre no horário de agora sem rolagem animada (v2026-10-29-1)

Print do João (iPhone, Agenda do dia): a faixa "Marcar o dia inteiro como chuva" por
cima do relógio e da bateria, o cabeçalho sumido e a barra de baixo no meio da tela,
com horários aparecendo embaixo dela. O horário de agora estava exatamente onde a
ida automática ao "agora" deixa.
- Causa provável: `html{scroll-behavior:smooth}` + `go()` subindo ao topo animado e,
  80 ms depois, `rolarAgendaAgora` descendo animado, com o cabeçalho encolhendo
  (`.top.compacto`) no meio do caminho. No iPhone isso desencaixa a parte visível da
  página (visualViewport deslocado): o fixo de baixo e o grudado de cima saem do lugar.
- `rolarSemAnimacao(y)`: `go()` e `rolarAgendaAgora` rolam na hora; a Agenda encolhe o
  cabeçalho antes e faz a conta com ele pequeno. A rolagem suave continua no resto.
- `encaixarTela`: se, depois de uma rolagem, `visualViewport.offsetTop` ficar diferente
  de 0 (sem teclado aberto e sem zoom), um empurrão de 1 px faz o iPhone encaixar de
  novo; no máximo 2 tentativas. Em outros aparelhos não faz nada.
- Teste `testar-agenda-rolagem-browser.cjs` (falha na versão anterior: a Agenda ainda
  estava no meio da animação). Não reproduzimos o iPhone aqui: confirmar no aparelho.
- A pílula branca à esquerda do print é o indicador de volume do iPhone (não é do app).

## 2026-10-28 · Claude Code: ✓ em família só pergunta por quem está no mesmo horário (v2026-10-28-2)

João: ao marcar a presença de uma responsável que fazia aula em grupo com outra
aluna, o app perguntou se era para cobrar também a dependente dela, que faz aula em
outro horário. "Só deve ocorrer quando o nome da pessoa dependente está junto do
horário da pessoa."
- `togglePresenca`: o familiar só entra na pergunta se estiver no mesmo horário, com
  marcação própria (como antes) ou com o nome escrito no horário (ex.: título "Ana e
  Bia" na marcação da Ana). Antes, qualquer familiar fora do horário recebia a pergunta
  "não está na agenda neste horário… colocar nesta aula?". `familiarNoHorario`/`nomeNoHorario`.
- Conferir números ("aula em grupo da família com presença de um e não do outro"):
  mesma regra; deixa de listar a aula da responsável com outra pessoa.
- Nada muda em crédito sozinho: continua sendo pergunta com OK/Cancelar.
- Teste `testar-familia-presenca-browser.cjs` (9 verificações; o caso do João falha no
  código anterior).

## 2026-10-28 · Claude Code: publicada a v2026-10-28-1 (PR #267, merge `1c71ba2`)

João: "termine o projeto e coloca no ar. Se der alguma divergência ou erro, que seja
possível retornar a versão anterior".
- No ar: Gestão e aluno (Pages e Netlify) em **2026-10-28-1**, conferido pelo
  "Monitorar aplicativos publicados" logo depois do Pages. Versão anterior: 2026-10-27-2
  (merge `c6c3772`).
- **Como voltar** (pronto e testado numa cópia): `sh .claude/skills/publicar-versao/voltar-versao.sh 1c71ba2c8921d227db58d397f5ed05dcc89ad8db`
  → volta exatamente ao conteúdo da 2026-10-27-2 com carimbo novo (2026-10-28-2) para os
  celulares trocarem o cache; `checar-tudo` e fumaça passaram nessa volta. Depois PR →
  validar → merge. Ver o passo 7 da skill `publicar-versao`. Não mexe em dados.
- `validar-pr` passou a rodar no `ubuntu-24.04`: o `ubuntu-latest` virou 26.04 em 28/10 e
  o Playwright 1.56.1 não instala o navegador nele. Subir o Playwright é outra tarefa.

## 2026-10-28 · Claude Code: varredura de botões e leitura, confete do campeão, semáforo no "Divulgar livres" (mesma v2026-10-28-1)

Pedido do João: "testar e conferir todos os botões e escritas", "uma surpresa quando o
aluno ganhar o torneio, tipo confete" e, na imagem "Divulgar livres", "livre em verde,
ocupado em vermelho e locação amarelo bola de tênis".
- **Varredura de botões** (`ferramentas/testar-todos-botoes-browser.cjs`): toca em cada
  botão, link, aba, caixinha, lista e campo das telas e das janelas (até 3 níveis) da
  Gestão e do app do aluno, com os dados fictícios recarregados antes de cada toque.
  Resultado: nenhum erro (Gestão ~560 toques e 26 janelas; aluno ~240 toques e 9 janelas).
- **Leitura (contraste):**
  - Gestão: a varredura agora mede também as imagens geradas (semana, ranking,
    avaliação). Achou data, nível futuro, título do gráfico e rodapé claros demais nas
    imagens da avaliação e do ranking: saem iguais ao relatório da janela.
  - App do aluno: os cartões de campeão, vice, fim de etapa e vitória tinham letras brancas
    em dourado/prata claros (1,7 a 3,9). Agora: fundo escuro com o metal só no detalhe.
  - Site (teste novo `testar-contraste-site-browser.cjs`, celular e computador): botão
    do WhatsApp com letra escura (branco no verde dava 1,98), nome da academia visível
    no topo da Privacidade (estava sumido, 1,06), letras pequenas do topo mais escuras,
    pirâmide da Metodologia, rodapé do site Pro, letra dos níveis na Apostila.
  - `site-pro/sistema.html` tinha ficado de fora da troca para o Saibro: agora igual às
    outras páginas.
- **Confete do campeão** (app do aluno): `confeteBurst(cor,forte)` em canvas, por cima do
  cartão (antes caía atrás do fundo escuro), com bolinhas de tênis; "Comemorar" solta
  mais; "reduzir movimento" desliga a animação; tempo contado por quadro. O 1º do grupo
  usa a mesma ordem da Gestão (`rankTorAl` ganhou o desempate pela ordem do grupo).
  Teste novo `testar-confete-campeao-browser.cjs`.
- **"Divulgar livres"**: semáforo nos dois temas (`.sx-livre`/`.sx-ocup`/`.sx-loc` em
  `estilo.css` e fixados no bloco `IMAGENS` do `tema-saibro.py`). Antes, "ocupado" tinha
  leitura 2,2. Exceção registrada no DESIGN.md.
- Nada mexe em valor, crédito, reposição ou regra do Firebase.

## 2026-10-28 · Claude Code: Saibro com bolinha nas imagens, no site e nos apps (v2026-10-28-1, publicada)

João: "O Saibro com bolinha ficou muito bom. Não muda muito e fica mais coerente." Escolheu:
imagens que os apps geram, site e páginas públicas, apps Gestão e aluno.

**Imagens que os apps geram** (só no tema Saibro; o Verde clássico fica como antes):
- Gestão: blocos `IMAGENS` em `ferramentas/tema-saibro.py` para a semana livre (`sx-`),
  o ranking (`tex-`), a avaliação (`aex-`) e os títulos do fechamento.
- `coresImg()` no comprovante de aulas (`renderHistAulas`).
- `homArte` (homenagem: fundo verde quase preto, moldura e fita saibro, "Parabéns" na
  bolinha; as medalhas continuam ouro e prata).
- Relatório em PDF com cabeçalho tinta e saibro.
- Legenda da semana livre usa as classes em vez de cor fixa.
- O gráfico "mês a mês" da imagem da avaliação estava quase invisível no papel (texto
  claro do tema escuro). Corrigido nos dois temas, em `estilo.css`.
- Aluno: o cartão do torneio, que vira imagem, passa para papel claro, tinta e saibro
  (`EXTRA_ALUNO`).

**Site:** `site/` (index, metodologia, privacidade) e `site-pro/` (index, curso) trocam o
azul-marinho e o dourado pelas cores do Saibro (verde quase preto, saibro e selo na
bolinha). O conteúdo e a disposição não mudam. A apostila (`app-exercicios`) já usa verde
escuro, bolinha e quadra de saibro e ficou como está.

**Apps** (bloco `COERENCIA`, só Saibro):
- Gestão: "Horários" em saibro, "Divulgar livres" na bolinha, selo "PAGO" na bolinha,
  "50%"/"conferir valor" em saibro, "Avaliar" na bolinha, "subiu"/"conferido" do Início
  na bolinha (o LED verde da quadra liberada fica).
- Aluno: "Em dia" na bolinha; horário livre da agenda na bolinha clara (igual à imagem
  da semana); aviso da Evolução em saibro.

**Testes e leitura:**
- O "A"/"B" do torneio do aluno e o texto pequeno de "Horários" foram escurecidos para
  passar na régua de leitura.
- `testar-contraste-fechamento-browser.cjs` agora espera a Gestão carregar, em vez de 6,5 s
  fixos (aqui ela levava 12 s sem nuvem e o teste falhava também na main).
- Contraste do aluno e da Gestão: 0 abaixo da régua. Site OK.

**Versão agência** (João: "mais profissional, ar premium, feito por agência cara";
depois "faça toda a revisão e coloque o padrão novo"):
- **Bolinha só como detalhe:**
  - ✓ Aula e + Receita em vidro escuro, com o ✓ e a borda na bolinha;
  - horário livre (agenda do aluno e imagem da semana) em branco, com letra oliva e
    borda fina de bolinha;
  - linha do 1º do ranking e do aluno no torneio em creme;
  - caixas da avaliação e do comprovante em creme;
  - "Parabéns" da homenagem em creme.
- **Saibro liso na ação principal:** ficha (prim/ok), pagar no aluno, "Divulgar
  livres" e "Avaliar". "Horários" passa a vidro neutro.
- **Site:** botões e selos sem degradê (`--saibro-btn:#B54E29`); selo das seções em
  saibro claro com um pontinho de bolinha.
- **Aluno:** o texto "verde = livre" da agenda virou "toque num horário livre para
  agendar".
- **Revisão da prévia:** no celular, o pontinho deixava o selo do topo do site em 2
  linhas; o selo fica mais justo em telas até 480 px (1 linha a partir de 360 px no
  site e na metodologia). A caixa "Prioridade do ciclo" da avaliação saía esverdeada:
  todas as caixas da avaliação ficam em creme.
- **DESIGN.md:** regra de proporção (escuro e creme ≫ saibro ≫ bolinha).

Prévia antes/depois enviada; publicar só com o OK do João.

---

## 2026-10-27 · Claude Code: "Fechado" inteiro na grade do aluno e campos com nome (v2026-10-27-2)

João aprovou ("Sim") corrigir o que a revisão pela lista da Vercel achou e não muda o visual:
- App do aluno, grade da semana: a palavra não se parte mais ("Fechad/o", "Locaçã/o",
  "Passou"): `overflow-wrap:normal` + `ajustarRotulosSemana()` (aperta 0,3 px; se não
  couber, forma curta "Fech.", "Locaç."…; nome inteiro no `title`). Roda a cada zoom e
  quando a fonte termina de carregar.
- Toast com `role="status" aria-live="polite"` (Gestão e aluno); `aria-label` no código
  de acesso do aluno e em 24 campos da Gestão (buscas, Financeiro, Fechamento, Torneio).
- Teste novo em `testar-letras-aluno-browser.cjs` (32 casos; falha na versão anterior).
- Prévia antes/depois enviada; publicar só com o OK do João.

---

## 2026-10-27 · Claude Code: DESIGN.md e revisão das telas pela lista da Vercel (só docs)

João pediu para testar as skills Web design guidelines, Awesome design md, Image to
code e Playwright CLI e depois "aproveite alguma coisa". Nenhuma foi instalada no
repositório (testadas numa pasta temporária). Aproveitado:
- `DESIGN.md` na raiz (formato do Google Stitch, ideia da coleção awesome-design-md):
  o estilo **atual** da academia medido nas telas publicadas (cores do Saibro, letras,
  cantos, peças, toque mínimo, textos), com a regra de que o visual está fechado
  (27/10) e tela nova usa as peças existentes. Ponteiro no CLAUDE.md e no AGENTS.md.
- `ferramentas/AUDITORIA-TELAS-2026-10.md`: os dois apps revisados pela lista Web
  Interface Guidelines da Vercel, **só lista**. Principais: "Fechado"/"Locação"
  partidos na grade da semana do aluno; áreas de toque < 44 px em telas da Gestão;
  toast sem `aria-live`; campos sem rótulo ligado. Nada corrigido; aguarda o João.
- Playwright CLI (0.1.22) funciona aqui com `executablePath` do Chromium já
  instalado, mas não substitui os testes; Image to code não é necessário (já
  fazemos foto → HTML e comparamos com print).
Sem mudança de app, sem versão nova, sem regra do Firebase.

---

## 2026-10-27 · Claude Code: cancelar todas as aulas de um dia ou período pela voz (pedido do João)

Pedido: "selecionar quantos dias eu quiser para cancelar… viagem de 14 a 20 de
novembro… todas as aulas daquele dia ou semana, e não aluno por aluno".

- Assistente da Gestão (`acoes-voz.js`): "vou viajar, cancelar todas as aulas de
  14 a 20 de novembro", "cancelar as aulas de amanhã", "…da semana que vem".
  `lerIntervalo` lê "de 14 a 20 de novembro", "do dia 14 ao
  dia 20", "14/11 a 20/11", "de 28 de novembro a 3 de dezembro" ("de 14 a 20" sem
  mês continua sendo hora). Com nome de aluno segue o cancelamento de uma aula só.
- Prévia antes de qualquer mudança: cada dia com hora, aluno e tipo; campos De/Até
  e "Quadra: Aberta / Fechada" (começa Aberta; Fechada só se o João falar "fechar
  a quadra", "a quadra vai estar fechada", "inclusive as locações" ou escolher).
- Ao confirmar (`planoCancelarPeriodo`/`aplicarCancelarPeriodo` no `app-gestao.js`),
  com versão salva antes: fixo vira exceção só naquela data, avulsa sai da agenda,
  cada horário aberto ganha bloqueio "Professor ausente" (`motivo:'fora'`, sem
  emoji): ninguém marca aula nem reposição. **A quadra fica aberta**: locação e
  torneio (não dependem do professor) continuam e podem ser marcados. **Só quando o
  João pede para fechar**, locação e torneio também saem e os horários ficam
  Fechados (`horarioData`; o de antes fica no registro para desfazer). João, 27/10:
  "só fechar a quadra quando eu falar… se eu fechar é porque a quadra não estará
  disponível". Hoje vale só das próximas horas; até 2 meses; aula de outro
  professor e chuva não são tocadas.
- **Créditos não mudam** (a aula não foi dada; o que sobrar vira reposição na
  virada). Não conta como chuva.
- App do aluno: o aluno nunca vê "Professor ausente" (a grade pública leva só
  `bloqueio`, sem nome). Pedido do João: o horário aparece **livre** ("Livre" na
  semana; "Livre · locação ou torneio" no dia) e o toque mostra só "Alugar a
  quadra" e "Reservar para o torneio", com a nota "Horário livre para locação ou
  jogo do torneio" (antes: "Sem aula…" e "o João não dá aula…"). Vale também para
  almoço e compromisso do João, que já tinham a mesma regra desde 09/10. Quadra
  fechada: "Fechado", e o toque não abre opção nenhuma (como já era).
- Depois: um botão por aluno abre o WhatsApp com a mensagem pronta (responsável no
  plano família), sem valor nem desconto; com a quadra fechada, quem alugou também
  recebe ("precisei cancelar a locação…"). Nada é enviado sozinho.
- Desfazer: "desfazer o cancelamento de 14 a 20 de novembro" (registro em
  `DB.foras`). Aula cujo horário foi ocupado depois (ex.: locação) não volta e é
  listada na prévia.
- Teste `testar-cancelar-periodo-browser.cjs` (10 casos, dados fictícios), no
  `validar-pr`. Nenhuma regra do Firebase, nenhum dado real.

---

## 2026-10-27 · Claude Code: letras maiores no app do aluno e lembrete 3 dias depois do vencimento

Versão 2026-10-27-1 (prévia enviada; publicar só com o OK do João). João: "por
enquanto, fazer apenas ligar os avisos com o app fechado, lembrete automático
de vencimento e aumentar as letras para ficar mais visível. Só isso."
- **Letras:** `app-aluno/lib/letras-maiores.css`, carregada por último (e no
  cache do `sw-aluno.js`). Muda só o tamanho da letra: 167 de 299 textos
  visíveis estavam abaixo de 12 px; agora nenhum. Faixa nova: 12–14 px; a barra
  de baixo fica em 12,5 px e as células da grade da semana ficam em 11 px, como
  antes (já em 11,5 px "Reserva" quebrava). Janelas por cima (escolher horário, agendar) também. Tirar o
  `<link>` volta ao tamanho anterior.
- **Teste novo:** `testar-letras-aluno-browser.cjs` (28 verificações: 6 abas +
  janelas, 320 e 390 px, dois temas, sem rolagem para o lado). Está no
  `validar-pr.yml`.
- **Lembrete de vencimento:** já existia ("vence em 3 dias" e "vence hoje", 9h,
  só pendentes) dentro dos avisos com o app fechado. Acrescentado o de 3 dias
  depois ("Lembrete: sua mensalidade do tênis venceu no dia X"), só para quem
  continua pendente. Sem valor e sem desconto no texto. `montarAvisos`, teste
  em `testar-avisos-celular-browser.cjs` (+1).
- **Avisos com o app fechado:** o código está pronto desde 15/10. Para ligar,
  faltam os passos do João em `AVISOS-CLOUDFLARE.md` (conta Cloudflare, robô no
  Firebase e UID, segredos no GitHub, publicar a regra). Sem isso, nenhum
  lembrete sai com o app fechado.

---

## 2026-10-27 · Claude Code: avaliação do app em comparação com o mercado (só leitura)

João pediu uma nota comparada ao mercado e o que melhorar, sem pagar nada por
enquanto (lojas ficam para depois). `ferramentas/AVALIACAO-2026-10.md`: nota
ponderada 7,4 (líderes estimados em 7,9; sobe para 8,1 com os 4 itens sem
custo), pontos fortes, pontos fracos medidos no código (2.380 `!important` e 77
tamanhos de letra < 11 px no aluno, avisos com app fechado desligados, cobrança
manual) e ordem de melhorias. Nada mudou nos apps.

---

## 2026-10-27 · Claude Code: kit para colocar o app do aluno nas lojas (nada publicado)

João: "veja se a análise floot tem algo pra fazer, se não prepare para colocar o
app na App Store e Google". O projeto do Floot ficou só com o pedido (nenhuma
análise feita lá). Preparado em `lojas/` (pasta fora do `PUBLICOS`, não vai ao site):
- `lojas/LEIA-ME.md`: caminho escolhido (invólucro do app atual, sem reescrever;
  Floot descartado), Android primeiro via Trusted Web Activity, iPhone depois
  (US$ 99/ano, risco da regra 4.2 da Apple, avisos nativos necessários), ordem
  de trabalho e o que depende do João (conta Google Play US$ 25, nome do pacote,
  repositório `joaovictorteniscoach-cpu.github.io` para o `assetlinks.json`,
  12 testadores por 14 dias).
- `lojas/textos-google-play.md`: ficha da loja, classificação, público-alvo,
  formulário de segurança dos dados e convite aos testadores.
- `lojas/android/twa-manifest.json` (Bubblewrap; pacote proposto
  `br.com.jvtenis.aluno`, a confirmar) e `lojas/raiz-github-io/` (modelo do
  `assetlinks.json` + `.nojekyll`).
- `lojas/imagens/`: ícone 512, destaque 1024×500 e 6 fotos de tela 1080×2160
  com dados fictícios (visual atual, que fica).
- `.gitignore`: `*.keystore`/`*.jks` (a chave de assinatura nunca entra no repo).
- Pendentes antes de enviar à loja: modo demonstração para o revisor e página
  de exclusão de dados (com prévia e OK do João).
- `lojas/PASSO-A-PASSO.md` (pedido do João: "me dê o passo a passo, por enquanto
  só a teoria"): fases 1 a 5 do Google Play, cuidados e iPhone; enviado a ele com
  a prévia da página da loja. Conta nova pode precisar de confirmação num celular
  Android (ele usa iPhone): avisado.
- Decisões do João no mesmo dia: agenda sem linha 6:30; "não irei mudar mais o
  visual" — as opções A, B e C e a rodada 2 do visual sóbrio foram descartadas
  (a rodada 2 nunca foi publicada). O visual publicado (2026-10-24-1) fica.

---

## 2026-10-26 · Claude Code: aula fora da quadra deixa a quadra livre (pedido do João)

Versão 2026-10-26-1, só esta correção (João: "não mudar nada visualmente ainda,
apenas o erro"). A rodada 2 do visual segue guardada fora do `main`, esperando
a escolha dele entre as opções A, B e C.
João: "quando tem aula marcada fora da quadra, tem que ser possível agendar
locações ou outras coisas na quadra, pois estou fora". A regra de quem está fora
já existia (`foraDaQuadra`: caixinha 📍 ou personal por padrão), mas só valia
no mapa dos professores; agenda, fila e app do aluno tratavam como ocupado.
- Gestão: `podeAdicionarAoHorario(evs,tipo,pessoas,fora)` — locação e torneio
  ignoram aula fora da quadra (como já ignoravam almoço/compromisso); aula
  marcada como fora não disputa a quadra com locação/torneio. Aula com o João
  na mesma hora continua recusada. Vale para a agenda (`saveSlot`), a fila de
  pedidos (`pedidoAgendaValido`) e a voz.
- Publicação: grade legada leva `fora:1`; grade segura publica como
  `bloqueio` (sem nome nem código). O dono da aula continua vendo a dele.
- App do aluno: `ehSoSemAula` trata `fora:1` de outro aluno como "sem aula":
  o horário aparece "Locação ou torneio" (antes "Reservado") e as opções são
  só alugar ou torneio. O mesmo rótulo vale para almoço/compromisso, que antes
  diziam "Disponível" e só ao tocar mostravam que não há aula.
- Personal sem marca explícita já era "fora" por padrão; o teste antigo que
  esperava personal travando locação foi ajustado. Personal marcado "na
  quadra" (caixinha desmarcada) continua ocupando.
- Testes: `testar-reservas-exclusivas-browser.cjs` +3 (Gestão: regra, fila,
  agenda pela tela, grade pública; aluno nos dois temas: outro aluno, dono,
  grade segura, personal na quadra, pedido de locação chega).

---

## 2026-10-24 · Claude Code: app do aluno com visual sóbrio (aprovado pelo João)

Versão 2026-10-24-1 (aprovada pelo João pela prévia). Pedido do João: "tirar um pouco a cara de app feito por
IA", sem comprometer o funcionamento. Só aparência e texto; nenhuma regra,
saldo ou fluxo mudou.
- Nova camada `app-aluno/lib/visual-sobrio.css` (carregada por último; tirar o
  `<link>` volta ao visual anterior): uma fonte só (sem a serifa itálica de
  destaque), rótulos sem caixa-alta espaçada, barra de progresso de uma cor,
  títulos de seção com peso firme, ícones nos botões de pagamento.
- Topo do Início: a próxima aula (`#hero-prox`) no lugar de "Seu painel de
  treino" e da frase "Cada aula te aproxima…". Subtítulos de marketing das
  abas saíram; Agenda ganhou a instrução "Toque num horário livre para agendar".
- "Plano e saldo sincronizados" → "N aulas por mês"; "Você está em dia ✓ /
  Adiantar / renovar mensalidade" → "Mensalidade em dia / Adiantar a próxima
  mensalidade".
- Barra inferior: ícones sólidos do próprio app no lugar dos 3D (referência de
  26/09); `icones.js` do aluno ficou ~100 KB menor.
- Emojis saíram de títulos e botões das telas (login, modais, Créditos, Perfil).
  Mensagens de WhatsApp, avisos no celular e marcas da agenda continuam iguais.
- Aviso de renovação: link "fale comigo no WhatsApp" branco e sem transparência
  (a varredura de contraste acusou 2,4 na tela de "subiu de nível").
- `checar-design-premium.py` atualizado para o novo topo e cabeçalhos.
- Gestão não mudou nesta etapa.

---

## 2026-10-23 · Claude Code: o ✓ usa o saldo que o aluno tem antes de cobrar extra

Versão 2026-10-23-1. Pedido do João: aluna sem crédito particular, mas com
reposição sobrando, ficou com −1 ao levar o ✓. Agora (`debitarDoBanco`,
usado por `togglePresencaUm` e `aulaRealizada`):
- Particular: crédito do mês → reposição válida. Grupo: crédito de grupo →
  reposição válida (a reposição já junta a sobra particular e a de grupo na
  virada). Horário de reposição: reposição → crédito do tipo do horário (antes
  recusava quando faltava reposição).
- Só o que nenhum saldo cobre vira negativo no saldo do tipo (aula extra).
  Saldo pela metade é usado e completado pelo próximo. Reposição vencida (4
  meses) não é usada. Grupo não usa crédito particular do mês e vice-versa.
- Locação continua só nas horas de locação; torneio não desconta.
- Débito de reposição usa o motivo "Reposição na agenda" (relatórios iguais);
  desmarcar devolve parte por parte pela chave (`estornoPorRef`). A presença
  grava o tipo de onde saiu e `partes` quando usou outro saldo;
  `fcAulasDoMes` usa o tipo gravado quando há ✓.
- Fechamento: "Reposições usadas" passou a ser líquido por aula (desmarcar e
  marcar de novo contava duas).
- Nada foi corrigido em saldo já gravado: para refazer uma aula antiga, o João
  desmarca e marca o ✓ de novo.
- **Reposição por tipo (pedido do João, 23/10):** aluno só de grupo repõe em aula
  de grupo; só particular, em aula particular (`tipoReposDe`/`reposServePara` na
  Gestão, `tipoReposAluno`/`reposServeAqui` no app do aluno; tipo sai do plano,
  ou do campo tipo sem plano). Na Gestão, o ✓ e o cartão não usam reposição do
  outro tipo (horário de reposição do tipo errado sai do crédito do horário ou
  vira extra, com aviso). No app do aluno, o botão de reposição só aparece no
  tipo certo, `pickAula` barra e o assistente de voz orienta o aluno de grupo.
  Misto continua usando nos dois: o saldo de reposição é um só e a sobra dos
  dois planos já entrou junta — separar exigiria um saldo novo.
- Teste: `testar-presenca-sem-credito-browser.cjs` (14, dados fictícios).
- **Revisão do PR (23/10), 4 pontos:**
  1. Voz, presença em lote: `aplicarEspecial` chamava `togglePresenca`, que
     oferece marcar a família; com o casal no lote, a 1ª passagem marcava os
     dois e a 2ª desmarcava. Agora só os alvos da prévia confirmada, cada um
     com `togglePresencaUm`. Pedido de um só avisa na prévia quem da família
     está na aula sem ✓ (não marca junto).
  2. Voz, prévia: usa a mesma conta do ✓ (`ordemDoDebito` + `calcularDebito`,
     extraídos de `debitarDoBanco`), com saldo simulado em lote. Sem crédito e
     com reposição mostra a reposição; horário de reposição sem reposição usa
     o crédito (antes recusava).
  3. Servidor de avisos: entrega anotada por aparelho; 429 num aparelho não
     fecha o aviso dos outros nem impede a nova tentativa.
  4. Servidor de avisos: limite de 6 por aparelho enviado, não por aviso (7
     aparelhos = 6 agora e 1 na próxima rodada).
  Testes novos em `testar-voz-conversa-browser.cjs` (4) e
  `testar-servidor-avisos.mjs` (2); conferido que falham no código antigo.

---

## 2026-10-22 · Claude Code: Gestão cumprimenta ao tocar no microfone

Pedido do João: ao tocar no microfone, o assistente já conversa com ele.
Versão **2026-10-22-1**.

- **`cumprimentarEOuvir`** (`acoes-voz.js`): ao tocar no botão de voz, o
  assistente fala "Olá, Coach João! Em que posso te ajudar?" e só começa a
  ouvir quando a fala termina (350 ms depois). Isso evita o travamento de som
  que o iPhone tem quando fala e escuta ao mesmo tempo, a mesma lição do app
  do aluno.
  - Se o celular não avisar o fim da fala, a escuta liga em 6 s.
  - Com "ouvir respostas" desligado, a escuta liga direto, sem cumprimento.
- **Saudação curta:** a mensagem da tela virou a mesma frase (`SAUDACAO`). A
  lista longa do que o assistente faz continua no botão "O que você faz?".
- **Escuta automática recusada pelo celular:** se o reconhecimento for
  recusado ao ligar sozinho, o status diz "Toque em Falar e diga o seu pedido."
  em vez de "permissão negada".
- **Voz masculina** (`escolherVoz`/`vozMasc`), a mesma escolha do app do
  aluno. Vale no cumprimento, no "Claro, João" e nas respostas.
- **Testes:**
  - Novo: `ferramentas/testar-voz-saudacao-gestao-browser.cjs` (3
    verificações).
  - `testar-voz-gestao` e `testar-voz-conversa` agora esperam o cumprimento
    antes da escuta.

## 2026-10-21 · Claude Code: botão de voz arrastável (Gestão e aluno)

Pedido do João: poder tirar o botão do microfone da frente de algum botão que
está atrás. Versão **2026-10-21-1**. (A versão 11, do microfone e do "Abra
como aplicativo", foi publicada no #255.)

- **`arrastavel(bt,chave)`**, a mesma função em `app-gestao/lib/acoes-voz.js`
  e em `app-aluno/lib/voz-aluno.js`:
  - tocar abre o assistente, como antes;
  - arrastar (mais de 8 px) leva o botão para outro lugar e não abre nada;
  - a posição fica guardada no aparelho, em fração da tela (`jv-voz-posicao`
    na Gestão, `jv-va-posicao` no aluno);
  - o botão fica sempre dentro da tela, 48 px abaixo do topo por causa da
    barra de status, inclusive ao girar o celular.
- **Visual:** enquanto arrasta, a classe `.arrastando` deixa o botão inteiro
  (sem transparência) e um pouco maior.
- **Teste novo:** `ferramentas/testar-voz-arrastar-browser.cjs` (8
  verificações, 4 em cada app). Ele achou um defeito: sem
  `setPointerCapture` no primeiro toque, o botão parava de acompanhar o
  dedo. Corrigido.

## 2026-10-20 · Claude Code: microfone do assistente do aluno travava

**Atualização com a foto do João (mesmo PR, versão 11).** Na foto, o app do
aluno aparece com barra de endereço em cima e botões de navegador embaixo.

**Causa:** o ícone da aluna é do endereço antigo `appalunos.netlify.app`.
Desde 15/10 ele redireciona para o GitHub Pages. Para o iPhone, isso é sair
do app, e ele abre a página numa moldura de navegador. Nessa moldura, o
reconhecimento de fala do iPhone trava.

O que mudou:
- **Microfone:**
  - no iPhone fora do modo app, o botão vira "Falar pelo teclado": o app não
    liga o reconhecimento e abre o campo para o ditado do teclado;
  - se o reconhecimento não der sinal de vida em 3 s, o app desiste, passa
    ao teclado e lembra disso no aparelho (`jv-va-rec-falhou`).
- **Faixa "Abra como aplicativo"** (`#barra-app`, `avisoModoApp`): aparece só
  no iPhone fora do modo app. Tem o passo a passo (bússola → Safari →
  Compartilhar → Adicionar à Tela de Início → apagar o ícone antigo).
  "Agora não" esconde por 3 dias.
- **Netlify:** o redirecionamento de 15/10 não mudou (decisão do João). Para
  quem tem o ícone antigo, o conserto definitivo é instalar de novo pelo
  endereço oficial.
- **Teste:** `testar-voz-microfone-browser.cjs` passou para 9 verificações
  (iPhone fora do app, iPhone como app, microfone sem sinal de vida).

Relato do João: uma aluna falou no assistente e o app travou. Versão
**2026-10-20-11**.

Não deu para reproduzir no iPhone, mas o código tinha quatro pontos frágeis
no iPhone. O teste novo imita o jeito do iPhone e falha no código antigo.

1. **Saudação e microfone ao mesmo tempo.** O assistente fala a saudação ao
   abrir. Tocar no microfone nesse momento cancelava a fala e ligava o
   reconhecimento no mesmo instante, e os dois disputavam o áudio.
   - Agora a fala para, o app espera 350 ms e só então liga o microfone.
   - A resposta não é falada com o microfone ligado.
2. **Resposta falada cedo demais.** A resposta era falada logo que o
   microfone soltava. Agora espera 600 ms (`st.fimRec`).
3. **Escuta sem fim.** Se o celular não avisava que parou (`onend`), o botão
   ficava preso em "Ouvindo…". Agora tem saída garantida:
   - para 2,5 s depois da última palavra;
   - para em no máximo 12 s;
   - se o celular não confirmar, o app solta o microfone sozinho (`abort`
     depois de 1,5 s).
4. **Texto repetido.** O iPhone repete resultados finais. Agora cada
   resultado entra uma vez só, como na Gestão.

Também mudou:
- **Teclado:** não abre sozinho ao abrir o painel (o aluno quer falar), e
  fecha ao tocar no microfone.
- **Observador mais leve.** Antes vigiava a página inteira a cada mudança de
  estilo. Agora olha só `#app`, `#login`, as `.overlay` e os toques.
- **Compatibilidade:** saiu o lookbehind de regex, que iOS anterior a 16.4
  não entende.
- **Voz masculina** (`escolherVoz`):
  - procura também as vozes do iPhone Eddy, Reed, Rocko e Grandpa, as do
    Windows/Edge Antonio e Daniel, e as variantes "ptd" do Android;
  - a escolha fica guardada quando a lista de vozes chega;
  - sem voz masculina no aparelho, usa a padrão mais grave (pitch 0,7).
- **Teste novo:** `ferramentas/testar-voz-microfone-browser.cjs` (6
  verificações).

## 2026-10-20 · Claude Code: semana do aluno sem "Loc.", botão de voz mais transparente, saudação e voz masculina

Pedido do João depois do assistente por voz. Versão **2026-10-20-10**.

- **Agenda do aluno, semana:** o horário só de locação aparecia como "Loc.",
  que parecia o cadeado de "Fechado".
  - Agora aparece **"Livre"**, verde. A locação de outro aluno, em que dá para
    participar, aparece como "Locação".
  - O toque abre o mesmo `escolherSlot`, que mostra só as opções daquele
    horário (aula, locação, torneio).
  - "Fechado" continua igual.
- **Dia:** "Sem aula · locação ou torneio" virou "Disponível · ver opções".
- **Mês:** `livresNoDia` conta também esses horários e não conta os que já
  passaram.
- **Regras:** nenhuma regra de reserva mudou.
- **Botão de voz do aluno** (`#va-atalho`): opacidade .7 e brilho, igual ao da
  Gestão.
- **Saudação do assistente:** "Bom dia/Boa tarde/Boa noite, <nome>! Como posso
  te ajudar? Caso tenha alguma dúvida, é só me perguntar.", no lugar da frase
  longa.
- **Assistente responde com os dados do app** (`infoResposta` em
  `voz-aluno.js`). Usa só o que o app já mostra, pelas funções dele:
  - **Preços:** aula avulsa particular e em grupo, locação, planilha e kids.
    Planos mensais vêm de `planosTabela`/`planoValor`. Quando falta dado, o
    assistente pergunta "particular ou em grupo?" e "quantas aulas no mês?"
    (`st.pend`). O plano particular de 10 aulas é "a combinar".
  - **Mensalidade do aluno:** valor, situação e vencimento. Não mostra o valor
    oculto. Para família, diz quem paga.
  - **Como pagar:** Pix e cartão.
  - **"Quero repor N aulas":** mostra o saldo, o que vence e horários livres.
    O toque abre o agendamento com "Marcar reposição".
  - **Outros assuntos:** horários da quadra (`slotModo`), torneio (posição e
    pontos; regra 3/1/W.O. 3), aviso, nível, lista de espera, prazo de
    cancelar (`LIMITE_CANCEL_H`) e chuva.
  - **Dado que não existe no app:** manda para o João no WhatsApp. Nunca cita
    desconto.
  - **Fala:** "R$ 1.260" é lido "1.260 reais".
  - **Teste:** `ferramentas/testar-voz-perguntas-browser.cjs` (7
    verificações; `JV_VOZ_LISTA=1` lista pergunta → resposta).
- **Dúvida que o assistente não resolve:** ele diz o que sabe fazer e oferece
  "Perguntar ao João no WhatsApp", com a pergunta já escrita. Não inventa
  resposta.
- **Voz das respostas:** masculina em português, quando o celular tem uma.
  - `escolherVoz` procura pelo nome da voz (Antonio, Felipe, Daniel…).
  - Sem nenhuma masculina, usa a voz padrão um pouco mais grave.
  - Usa só as vozes do aparelho. Não copia a voz do João: isso exigiria
    gravar a voz dele e um serviço pago de clonagem, que não foi feito.
- **Testes:**
  - Novo: `ferramentas/testar-semana-livre-browser.cjs` (4 verificações).
  - `testar-voz-aluno-browser.cjs` ganhou a verificação da saudação e da voz (13 no total).
  - `testar-locacao-minhas-aulas` agora espera "Disponível".

## 2026-10-20 · Claude Code: assistente por voz no app do aluno

Pedido do João: o mesmo botão de áudio da Gestão, para os alunos. Com ele, o
aluno agenda, cancela ou confere se um horário está livre. Versão
**2026-10-20-9**.

- **`app-aluno/lib/voz-aluno.js`** e **`voz-aluno.css`** (prefixo `va-`).
  - O botão redondo fica acima da barra de baixo. Só aparece para quem entrou
    no app e some quando outra janela está aberta.
  - O aluno fala (reconhecimento de fala do próprio celular) ou escreve.
  - A leitura da frase é local, sem serviço externo, e o texto não é
    guardado.
- O que o aluno pode pedir:
  - **Horário livre.** "Tem horário livre amanhã?" lista os horários livres
    para aula (sem ocupados, sem torneio e sem os que já passaram), cada um
    com um botão "Agendar".
  - **Um horário específico.** "Quinta às 19 está livre?": se estiver
    ocupado, oferece "Avisar se liberar" (lista de espera) e outros horários
    livres do dia.
  - **Agendar.** "Marcar quinta às 18" abre a **mesma janela de
    agendamento** do app (`gotoBook` → `escolherSlot`), com todas as regras.
    Nada é pedido sem o aluno escolher e confirmar.
  - **Cancelar.** "Cancelar minha aula de terça às 9" acha a aula e usa o
    **mesmo `cancelarAula`**, com a confirmação e o prazo de 4 horas.
  - **Consultas.** "Minhas aulas" e "créditos".
  - **Hora ambígua.** "Às 8" sem manhã/tarde pergunta "08:00 ou 20:00",
    conforme a grade.
- **Respostas em voz alta:** opção no painel, lembrada no aparelho
  (`jv-va-ouvir`).
- `PUB`, `EU` e `MEU` são `let` no script principal. O módulo lê esses
  valores pelo nome (`pub()`, `eu()`, `meu()`), não por `window`.
- **Testes:**
  - Novo: `ferramentas/testar-voz-aluno-browser.cjs` (12 verificações).
  - `testar-contraste-aluno-browser.cjs` ganhou 2 telas do assistente.
- **No iPhone:** o Safari pode não ter o reconhecimento de fala dentro do
  app. Nesse caso, o painel indica o microfone do teclado (ditado), e
  escrever também funciona.

## 2026-10-20 · Claude Code: cancelamento preso no app do aluno (a causa do "Reserva")

Causa real do caso do aluno que via só uma das duas horas. Ele tem um
cadastro só, e apagar e criar de novo não resolvia. Versão **2026-10-20-8**
(PR #250).

**Causa.** Quando o aluno cancela pelo app, o aparelho guarda o cancelamento
(`MEU.cancelados`) até a Gestão responder. A Gestão responde "cancelado"
quando aplica, mas o app do aluno só entendia "recusado". Com isso, o aviso
ficava para sempre. Se o João marcasse de novo uma aula no mesmo dia e hora,
o app mostrava "Cancelamento aguardando confirmação", que na grade aparece
como "Reserva", no lugar de "Sua aula". Pode acontecer com qualquer aluno.

O que mudou:
- **App do aluno, `limparCancelados`** (chamada em `conferirRespostasReservas`).
  O aviso sai quando:
  - a data já passou;
  - chega a resposta "cancelado" com o mesmo id;
  - a aula não está mais na agenda publicada (`minhaEntradaNaGrade`).

  O cancelamento ainda não processado continua aparecendo como pendente.
  Sem agenda carregada, nada é apagado. Só muda o que o aparelho mostra; não
  mexe em aula, crédito ou valor.
- **Gestão, Conferir números (só lista):** mostra o aluno que cancelou pelo
  app e teve a aula marcada de novo no mesmo horário (pelas
  `respostasReservas` "cancelado" de hoje em diante).
- **Teste novo:** `testar-cancelado-recriado-browser.cjs` (6 verificações),
  no validar-pr.
- **Aparelho não aprovado (legado):** não recebe as respostas. Nele, o aviso
  sai pela regra "a aula saiu da agenda" ou pela data passada.

---

## 2026-10-20 · Claude Code: para quem o horário aparece no app do aluno

Seguimento do caso do aluno que via só uma das duas horas. O João apagou e
criou de novo, e continuou igual. Comparando as fotos, a publicação estava em
dia (o resto da semana batia), então a hora ia com o código de outro
cadastro. Suspeita mais forte: dois cadastros ATIVOS com o mesmo nome, com o
aparelho do aluno ligado a um e as horas novas ligadas ao outro. Versão
**2026-10-20-7**.
- `noAppDoAluno(e)`: cada marcação na janela do horário diz para quem ela
  aparece no app ("📱 No app: aula de X (cód. N) · tem o app / este
  cadastro não tem o app aprovado"), ou que aparece como "Reserva".
  Classe `na-app`.
- `temAppAprovado(a)`: lê os acessos aprovados (`VINCULOS`); dá `null`
  enquanto não leu.
  - Na lista "Vincular aluno", o cadastro com o app aprovado aparece com
    "📱 app".
  - Em `horariosQueOAlunoNaoVe`, com dois cadastros ativos de mesmo nome,
    vale o que tem o app; o motivo traz os dois códigos.
- Conferir números (só lista) avisa: "Há N cadastros ativos com o nome X
  (cód. …). O app do aluno usa o cód. …".
- `testar-vinculo-agenda-browser.cjs`: 8 verificações, com o caso dos
  cadastros gêmeos e a leitura da linha nova medida.

---

## 2026-10-20 · Claude Code: horário que o app do aluno não vê

Caso do João: duas horas seguidas do mesmo aluno na Gestão (ter 08h e 09h,
sex 10h e 11h). No app dele, só uma hora de cada dia aparecia como "Sua
aula"; a outra aparecia como "Reserva". Versão **2026-10-20-6** (mesmo PR
#249).

**Causa.** O app do aluno marca "Sua aula" pelo código publicado em cada
horário. O código vem do aluno ligado ("Vincular aluno") ou, sem vínculo, do
título igual ao nome do cadastro. Uma hora sem vínculo com nome diferente,
ou ligada a outro cadastro (antigo, inativo, de mesmo nome), publica outro
código. Além disso, `acharAlunoPorTitulo` pegava o primeiro cadastro da
lista, mesmo inativo.

O que mudou:
- **`acharAlunoPorTitulo`:** prefere o cadastro ativo.
- **`codigoDaEntrada`:** a publicação e a conferência usam a mesma conta.
- **Conferência (só lista):**
  - `horariosQueOAlunoNaoVe` / `nomeBateCom` encontram, para cada aluno
    ativo, os horários dos próximos 60 dias e os fixos com o nome dele que
    publicam outro código, com o motivo;
  - entra nos achados de Conferir números.
- **Agenda → 🔗 vincular:**
  - o botão também conta esses horários;
  - a janela lista cada um com "Ligar a…" (`ligarHorarioAoAluno`), que
    pergunta antes, liga ao cadastro certo e tem desfazer;
  - nada é corrigido sozinho.
- **Prevenção:**
  - na lista "Vincular aluno", ativos primeiro e inativos no fim, marcados
    "· inativo"; nomes repetidos mostram o código;
  - ao salvar um horário com nome digitado que bate com um único aluno
    ativo, o app pergunta se liga;
  - ao escolher um cadastro inativo quando há um ativo de mesmo nome, o app
    pergunta se usa o ativo.
- **Teste novo:** `testar-vinculo-agenda-browser.cjs` (7 verificações), no
  validar-pr.

---

## 2026-10-20 · Claude Code: topo das outras páginas mais leve

Foto do João (Alunos, iPhone): o mês tinha três caixas uma dentro da outra
(moldura, chip e os botões ‹ ›) e "✓ Nuvem" era uma faixa escura esticada
até a borda. Versão **2026-10-20-5**.
- Bloco "Topo das outras páginas, mais leve" no fim do `estilo.css`:
  - mês numa pílula só, com setas soltas (sem fundo, sem borda, sem desfoque);
  - nuvem em etiqueta do tamanho do texto, encostada à direita;
  - botões de cima mais discretos;
  - seletor com `body:not(#jv)` para vencer a regra do Saibro.
- `setSave`: os avisos longos viram etiqueta curta no topo; o texto inteiro
  fica no `title`/aria, e o toque continua explicando:
  - "abriu sem falar com a nuvem" → "⚠ Conferir nuvem ⓘ";
  - "confira os dados" → "⚠ Conferir dados ⓘ";
  - "outra sessão" → "⚠ Outra sessão ⓘ";
  - "aguardando confirmação" → "↻ Nuvem";
  - "versão conferida" → "✓ Nuvem".
- `testar-vidro-aero-browser.cjs` ganhou a conferência do topo leve
  (etiquetas curtas, etiqueta < 50% da largura, setas sem caixa). Leitura
  OK em 102 telas e janelas.

---

## 2026-10-20 · Claude Code: vidro Aero (referência Windows Vista/7)

O João confirmou a referência: o vidro translúcido do Aero. Versão
**2026-10-20-4** (mesmo PR #248).
- Bloco "Vidro Aero" no fim de `estilo.css` (variáveis `--aero-*`). **Não troca
  nenhuma cor de fundo**: só soma brilho no alto (sombra interna clara), borda
  clara fina e sombra macia em cartões (`fin-card`, `chart`, `jh-card`,
  `jh-tile`, `jv-ref-kpi`, `cx-at`, `avcard`, `al-row`, `cx-dia`, `fic-sec`,
  listas das janelas do Início, pacotes).
- Abas (`.seg`, `.jh-seg`, `.wk-modo`, filtros da Caixa): trilho fosco e aba
  escolhida com reflexo de botão de vidro.
- Barra de baixo: reflexo na borda de cima; no Verde clássico 95% opaca com
  desfoque. O Saibro mantém a barra de vidro a 70% que já tinha.
- Janelas e menu Mais: reflexo no alto e desfoque do fundo.
- Leitura medida de novo: 102 telas e janelas OK nos dois temas. Teste novo
  `testar-vidro-aero-browser.cjs` no validar-pr.

---

## 2026-10-20 · Claude Code: menos texto aberto (setinha "ver mais")

Pedido do João: quando tiver muita informação, mostrar só o começo e uma
setinha para abrir e fechar. Versão **2026-10-20-3** (mesmo PR #248).
- `encurtarTextosLongos` (seção "Textos longos encolhidos"):
  - explicação (`.hint`/`.sub` das telas e janelas, notas das janelas do
    Início) com mais de 3 linhas mostra só 2, com "▾ ver mais" / "▴ ver menos";
  - texto curto fica como está; o texto inteiro continua na página;
  - um `MutationObserver` mede telas e janelas quando abrem;
  - para não encolher um texto, use `data-enc="nao"`.
- Pacotes: cada pacote abre com os 2 itens principais; o resto fica em
  "▾ ver mais N detalhes" (`pkVerTudo`).
- Classes `enc-`. Teste novo `testar-textos-curtos-browser.cjs` (dois temas,
  abre/fecha, curto intacto, leitura medida); `testar-pacotes-detalhe` abre
  a setinha antes de conferir os itens.

---

## 2026-10-20 · Claude Code: topo menor, ocupação dia/mês/ano, locação com tempo, pacotes explicados e varredura de atalhos

Pedidos do João em 20/10 (mesmo PR dos quadrinhos, ainda não publicado).
Versão **2026-10-20-2**.
- **Topo das outras páginas** (`estilo.css`, bloco "Topo das outras páginas"):
  - era 176px em três andares (marca, 4 botões, mês) + área da câmera;
  - agora são dois andares: marca e botões numa linha, mês e nuvem na outra
    (cerca de 105px; Agenda 61px); abaixo de 390px some o nome e fica o escudo, para os botões manterem 40px. A foto de perfil fica só no Início;
  - ao rolar o tamanho não muda;
  - o texto da nuvem ganhou fundo escuro próprio (contraste medido);
  - Início não muda.
- **Ocupação dia/mês/ano** (`ocupacaoTresPrazos`, `ocupacaoAno`), na janela do
  quadrinho:
  - mês = mês inteiro, igual ao quadrinho;
  - ano = 1º/jan até hoje; se os registros começam depois, diz "desde dd/mm
    (início dos registros)"; ano passado = ano todo;
  - mesma conta de `ocupacao_`.
- **Caixa: locação com tempo** (`lancCatMudou`, `lancHorasMudou`,
  `lancHorasPasso`, `lancHorasLidas`, `lancAlunoMudou`):
  - escolher Locação mostra o tempo em horas (− / +, de meia em meia);
  - o valor sai da hora × `DB.precos.locacao` e pode ser trocado;
  - o lançamento grava `horas`, e a linha da Caixa mostra "⏱ 1,5h";
  - também na edição; trocar a categoria tira o tempo;
  - vincular um locatário puxa a categoria Locação;
  - o atalho "Locação 1h" e o "Locação paga" da ficha também gravam `horas`;
  - **não mexe em crédito de ninguém.**
- **Diferença agenda × valor** (`difSilenciada`, `limparDifNaRenovacao`):
  - "Manter" silencia o aviso até a VIRADA do mês;
  - antes voltava quando os créditos zeravam, que é justamente o aluno de
    reposição ou aula extra;
  - o mês é o real (`mesReal`), não o do cabeçalho;
  - renovar no mesmo mês mantém a decisão;
  - a ficha diz "Você manteve…" em vez de "cobrou".
- **Pacotes** (`pacotesPadrao`, `renderPacotesLista`, `pkAlterna`,
  `irParaValores`, classes `pk-`):
  - lista os pacotes do app e os personalizados; cada um abre e explica
    preço, créditos, virada, cancelamento e alunos ativos;
  - os valores vêm das mesmas tabelas que o app usa (Particular/Personal =
    aulas × valor do cadastro; Dupla/Trio/Quarteto = `grupoPreco`; Grupo
    antigo = `PRECOS.Grupo`);
  - inclui "Mudar valores ›" (Financeiro); só leitura.
- **Atalhos**: tocar no aviso da nuvem agora acende o "Mais" na barra
  (`irParaAba('seg')`).
- **Testes novos** no validar-pr:
  - `testar-lanc-locacao-horas-browser.cjs`;
  - `testar-diferenca-agenda-browser.cjs`;
  - `testar-pacotes-detalhe-browser.cjs`;
  - `testar-atalhos-gestao-browser.cjs`: 49 atalhos do Início, menu, barra,
    Mais e Financeiro; atalho novo sem destino conhecido faz falhar.
- **Testes ajustados:**
  - `testar-detalhe-inicio-browser.cjs` cobre dia/mês/ano;
  - `checar-familia-runtime.js` carrega `limparDifNaRenovacao`.
- **Pendente:** o João citou "estilo Air do Windows XP para frente" como
  referência. Perguntado se é o vidro translúcido do Aero (Vista/7) antes de
  mexer no visual.

---

## 2026-10-20 · Claude Code: quadrinhos do Início abrem a lista que explica o número

O João pediu que os quadrinhos do Início abram detalhes, em vez de só pular
para o calendário. Versão **2026-10-20-1**.
- Janela única `#ov-jh-det` (`abrirDetInicio`), classes `jhd-`. Tudo só lê.
- **Alunos (`abrirDetAlunos`):**
  - ativos hoje e cadastro por tipo: particular, grupo, misto, personal,
    locação/torneio;
  - tabela dos últimos 6 meses com quem treinou pela agenda
    (`alunosQueTreinaram`), separado em total/particular/grupo/personal e com
    ↑/↓ contra o mês anterior.
- **Créditos em aberto (`abrirDetCreditos`):**
  - aluno por aluno, só ativos (como o quadrinho), com créditos e reposições
    válidas;
  - validade de cada lote (`validadeRepos`: vence no fim do 4º mês, como
    `reposPorIdade`), em vermelho o que vence na próxima virada;
  - tocar abre a ficha.
- **Ocupação (`abrirDetOcupacao`):** horário por horário do dia (`slotsDoDia`),
  com ‹ › para outros dias e a mesma conta de `ocupacao_`: ocupado, livre,
  bloqueado ou locação. Inclui botão para a agenda do dia.
- **Locações (`abrirDetLocacoes`):** cada horário com locação no mês, por dia,
  com e sem vínculo (`ehLocacao`), e o total em horas igual ao do quadrinho.
  Inclui botão para a agenda do mês.
- `testar-3-pedidos-browser.cjs`: o caso "quadrinho abre a agenda no mês"
  virou "abre a lista, e dela a agenda", por pedido do João.
- **Teste novo:** `testar-detalhe-inicio-browser.cjs` (10 verificações, dois
  temas, números iguais aos quadrinhos, leitura medida, só leitura), no
  validar-pr.

---

## 2026-10-19 · Claude Code: renovação desconta aula já feita e não paga

O João pediu duas coisas:
- no extrato, a renovação em uma linha: "Renovação do mês", mais as
  reposições quando sobrou;
- quem fez aula além do pacote e ainda não pagou tem essas aulas
  **descontadas da renovação**.

Antes, a renovação zerava o saldo negativo e o aviso mandava "cobrar à
parte". Vai junto da versão **2026-10-19-4**.
- **Individual (`renovarMes`):** com saldo negativo, pergunta antes da prévia.
  - OK desconta: −2 + 8 = 6. O negativo não é zerado e o pacote entra por
    cima.
  - Cancelar = "já cobrei à parte": renova cheio, como antes.
  - A prévia e a conferência final (`depois`) usam o valor escolhido.
  - A barreira "renovar não pode tirar aula" passou a usar
    `Math.max(0, depois.c)`.
- **Lote (`rmLinha`/`rmAplicarUm`):**
  - desconta por padrão;
  - cada linha tem os botões "Descontar da renovação" e "Já cobrei à parte"
    (`rmDebito`, `rmDebitoUsar`);
  - "Recebe" mostra o pacote menos as já feitas;
  - `ultimaRenovacao.creditos` é o valor final.
- **Extrato resumido:** a renovação junta as linhas gravadas no mesmo
  instante (sobra → reposição, sobra convertida, saldo zerado) em uma linha:
  "Renovação do mês +8". Embaixo aparece, quando for o caso, "+3 que
  sobraram viraram reposição", "−2 aulas já feitas descontadas" ou "zerou 2
  além do pacote (cobradas à parte)".
- `checar-familia-runtime.js` ganhou `rmDebito` no contexto.
- **Teste novo:** `testar-renovacao-debito-browser.cjs` (5 verificações), no
  validar-pr. Os testes antigos de renovação e família continuam verdes.

---

## 2026-10-19 · Claude Code: extrato do aluno resumido

O João achou o extrato longo e confuso: marcar e desmarcar, chuva que
devolvia, várias correções manuais. Ele pediu linhas simples: "Aula realizada
−1", "Chuva" sem alterar, "Cancelado" sem alterar, "Locação". Vai junto da
versão **2026-10-19-4**.
- `abrirExtrato` abre agora no modo **resumido** (`extratoResumido`). O botão
  "Ver detalhado" mostra o extrato cru de antes (`pintarExtrato`/
  `alternarExtrato`).
- **Regras do resumo:**
  - linhas com a mesma chave são somadas por saldo;
  - o que soma zero some (✓ marcado e tirado);
  - se houve chuva, vira "☔ Chuva · sem desconto";
  - o que sobra vira uma linha só, com a data e a hora da **aula**;
  - correções manuais do mesmo dia e do mesmo saldo viram um "Ajuste manual"
    com o total;
  - nomes simples (`EXT_ROTULO`): "Presença na agenda" → "Aula realizada",
    "Locação na agenda" → "Locação", e assim por diante.
- **Da agenda, sem mexer em saldo** (últimos 120 dias, só fixos do aluno):
  dia cancelado do fixo vira "Aula cancelada · sem desconto"; se houve chuva
  no horário, vira "☔ Chuva".
- Nenhum dado muda. Os chips de saldo e o "extrato diz" continuam iguais.
- **Teste novo:** `testar-extrato-resumido-browser.cjs` (6 verificações, dois
  temas, leitura medida), no validar-pr.

---

## 2026-10-19 · Claude Code: contagem de locações pelo tipo ou pelo nome

O João pediu para conferir a contagem de locações: com e sem aluno vinculado,
tudo que estiver marcado **ou escrito** como locação deve contar como
locação. Vai junto da versão **2026-10-19-4**.
- **Achado:** a conta já pegava as locações com e sem vínculo, mas só pelo
  tipo. Um horário salvo como aula com o título "Locação …" ou "Aluguel …"
  entrava como **aula de tênis** no Início e no gráfico, e não como locação.
- **Agora:** `ehLocacao(e)` = tipo `locacao`, ou título com
  locação/locacao/locações/aluguel/alugado(a). Personal, torneio, bloqueio e
  pessoal continuam o que são. A função vale em:
  - `aulasDoDia`: sai das aulas e vai para "não é aula";
  - `ocupacao_`: horas de locação do dia e do mês;
  - `fcAulasDoMes`: fechamento e mensalidade pela agenda.
- O ✓ **não mudou:** horário escrito como locação mas salvo como aula ainda
  desconta crédito de aula. Conferir números passa a listar esses casos, só
  lista, para o João trocar o tipo.
- **Teste novo:** `testar-contagem-locacoes-browser.cjs` (3 verificações), no
  validar-pr.

---

## 2026-10-19 · Claude Code: aula em família no ✓

O João contou que casais e famílias fazem aula em grupo juntos, mas cada um
tem o próprio cadastro. Um levava ✓ e o outro não, ou nem estava na agenda, e
os créditos ficavam diferentes. Ele pediu que o ✓ de um puxasse o outro, ou
que o app perguntasse. Vai junto da versão **2026-10-19-4**.
- `togglePresenca` virou a casca. O ✓ de um só agora é `togglePresencaUm`
  (mesmo código de antes).
- Em aula **em grupo** de quem tem família (responsável + dependentes ativos,
  `familiaDoAluno`), a casca pergunta por cada outro membro depois do toque:
  - **está no horário:** "Marcar também a presença de X?" (ou desmarcar).
    Com OK, faz o mesmo ✓ nele, cada um no próprio saldo e extrato;
  - **não está no horário (só ao marcar):** oferece colocar X nesta aula
    (avulsa, só nesta data, tipo grupo) e marcar. Grupo cheio recusa e avisa.
  - Cancelar deixa só o tocado. Falta e "avisou" antigos do outro não são
    mexidos. Aula particular e aluno sem família não perguntam nada.
- **Conferir números (só lista):** no responsável, conta as aulas em grupo do
  mês com ✓ de um membro e não de outro.
- **Teste novo:** `testar-familia-presenca-browser.cjs`, 7 verificações, no
  validar-pr.
- Fica para depois, se o João quiser: no app do aluno, ao reservar uma aula em
  grupo, escolher "só eu / eu e meu familiar".

---

## 2026-10-19 · Claude Code: horas de locação visíveis no app do aluno

O João avisou que os alunos não viam as horas de locação compradas. Versão
**2026-10-19-4**.
- **Causa:** o único lugar que mostrava as horas era o cartão "Locação (horas)"
  (`#scard-loc`). Ele fica dentro de `#bloco-saldo`, que o visual novo esconde
  com `display:none!important`. A Gestão já publicava `locCred`.
- **Agora**, em `renderPremiumAluno`:
  - **Início:** cartão "Locação da quadra" (`#home-loc-card`), com as horas e
    toque para Créditos;
  - **Créditos:** bloco "Locação da quadra" (`#cred-page-loc-panel`), com
    "Reservar a quadra ›", que leva à Agenda.
- Os dois só aparecem para quem tem horas (ou deve horas).
  - Saldo negativo mostra "a acertar com a academia" e não tem botão de
    reservar.
  - Nenhum valor, crédito ou regra mudou.
- Ícone novo `key` em `app-aluno/lib/icones.js` (desenho do app, sem emoji).
- **Teste:** `testar-locacao-minhas-aulas-browser.cjs` ganhou a verificação
  nos dois temas: visível, some sem saldo, caso devendo e leitura medida na
  imagem.

---

## 2026-10-19 · Claude Code: inativar aluno pergunta pelos horários e gráfico de reposições

O João decidiu (19/10): ao marcar um aluno como inativo, o app pergunta se
encerra os horários dele. Também lembrou a regra: falta avisada com 4h ou mais
vira reposição; com menos de 4h é aula dada. Nenhuma das duas é aula perdida.
Pediu um gráfico com o número de reposições. Versão **2026-10-19-3**.
- **Inativar** (`arquivarAluno`):
  - Depois do "Marcar como INATIVO?", se o aluno tiver horário **depois de
    hoje**, vem uma segunda pergunta com a lista dos horários.
  - OK encerra (`encerrarAgendaFutura`):
    - fixo ganha `ate` = hoje;
    - fixo que nem tinha começado sai, com as exceções dele;
    - avulsas de amanhã em diante saem.
  - Hoje e o passado não mudam.
  - Com o OK, a versão é guardada antes e o aviso traz "desfazer"
    (`desfazerInativar`), que devolve aluno e agenda exatamente como estavam.
  - Cancelar deixa a agenda como está; o aluno fica inativo do mesmo jeito.
  - Reativar não pergunta nada.
  - Não mexe em crédito, reposição, presença nem extrato.
- **Conferir números:** o aviso "inativo, mas ainda tem horário" passa a olhar
  **depois de hoje**, a mesma conta da pergunta (`agendaFuturaDoAluno`).
- **Regra das 4h, conferida no código (sem mudança):**
  - App do aluno, aviso com 4h ou mais: a aula sai da agenda e o crédito fica.
    Na virada, a sobra vira reposição.
  - Aviso com menos de 4h: a Gestão recusa (`cancelamentoTardio`), a aula fica
    na agenda e conta como dada no Início e no gráfico. Já coberto por
    `testar-trava-cancelamento-browser.cjs`.
  - Quando o próprio João cancela pela agenda ("Só hoje ✕"), o app não sabe a
    que horas o aluno avisou e trata como reposição. Perguntar nesse caso ficou
    como sugestão para ele decidir.
- **Gráfico "Reposições por mês"** (Mais → Gráficos, antes da chuva):
  - Cartões:
    - "Pendentes hoje": a mesma conta do Início (ativos, só as válidas);
    - "Vencem na virada";
    - "Repostas" no mês.
  - Cada mês dos últimos 6 tem duas barras, entraram e repostas, mais a linha
    de vencidas, trocadas por desconto e ajuste à mão.
  - Tocar no mês abre aluno por aluno (`abrirReposMes`).
  - Só lê o extrato (`reposLiquidas`/`reposPorMes`).
  - Marcação desfeita não conta: as linhas com a mesma chave que somam zero
    saem juntas (✓ tirado, chuva devolvida, anotação desfeita).
  - O "Saldo inicial" da abertura do extrato e o resumo das linhas podadas
    ficam fora.
  - O relatório em PDF (`relMes`) continua contando como antes (positivos e
    negativos crus). Pode diferir do gráfico só quando há marcação desfeita.
- **Teste novo:** `testar-inativar-reposicoes-browser.cjs` (10 verificações nos
  dois temas, contraste medido na imagem, 320px). Está no validar-pr.

---

## 2026-10-19 · Claude Code: leitura em todas as janelas da Gestão e gráfico com o mês passado

O João mandou print de "Vincular nomes aos alunos": o nome da agenda estava em
letra branca sobre o cartão branco. Pediu varredura geral e perguntou se o
gráfico do Início era verdadeiro, porque só via a linha subir num mês com menos
aulas. Versão **2026-10-19-2**.
- **Varredura nova:** `testar-contraste-gestao-browser.cjs`.
  - Abre 51 telas e janelas da Gestão nos dois temas (102 no total), com dados
    fictícios.
  - Mede cada texto pela imagem, com `medir-contraste-pixels.cjs`.
  - Achou **336** textos abaixo da régua; agora são **0**. Está no validar-pr.
- **Corrigido:** regras do tema claro antigo que sobraram dentro das janelas
  escuras. Bloco "Leitura nas janelas da Gestão (19/10)" no fim de `estilo.css`,
  mais cores inline no JS e no HTML.
  - Vincular.
  - Nova avaliação: o nome de cada item estava preto sobre verde-escuro.
  - Ver avaliação: o relatório virou papel claro, como na imagem enviada ao
    aluno.
  - Grade de horários: botões brancos com letra branca.
  - Extrato, comprovante de aulas, conferir números, avisos, aulas de hoje,
    agenda de amanhã, busca, "Confirmar" e contadores do Início.
  - Selo de nível (prata e ouro com letra branca): passou ao tom escuro do metal.
- **Gráfico "Aulas no mês":**
  - A conta está certa e é na hora: soma o que está na agenda, já sem aula
    desmarcada, chuva e fixo encerrado.
  - Só que soma, então nunca desce. Agora o Total do mês passado vem
    tracejado em azul na mesma régua de dias.
  - Embaixo vem "Até hoje (dia N): X aulas · mês passado até o dia N: Y (↓ Z%)",
    a mesma conta do Comparativo.
  - A nota explica por que a linha só sobe.
- **Achado (só lista, `achadosDoAluno`):** marcar aluno como inativo não mexe na
  agenda. Os fixos dele seguem contando no Início e no gráfico. A conferência
  agora avisa "X está inativo, mas ainda tem N horário(s) fixo(s)…". Encerrar
  os horários continua sendo decisão do João, na agenda.
- **Segurança:** nome da agenda passa por `esc()` em Vincular e na agenda de
  amanhã.
- **Guarda novo no `checar-funcoes.py`:** função de primeiro nível com nome
  repetido falha o `checar-tudo`. Uma `mesAnteriorDe` nova quase apagou a que
  já existia, com outro formato. Pego no teste antes de subir.
- **Testes:**
  - `testar-tempo-inicio-browser.cjs` ganhou 3 verificações: comparação igual
    à do Comparativo, aula desmarcada saindo na hora e aluno inativo com
    horário.
  - Bateria local: 30 testes verdes.

---

## 2026-10-19 · Claude Code: tempo com ícone próprio e varredura do Início

O João mandou print do iPhone (Início às 05:28, "Curitiba 9°C Neblina"): o
ícone do tempo era um quadrado cinza. Era o emoji 🌫️ da Apple, que é um
retângulo borrado e parece imagem quebrada. Versão **2026-10-19-1**.
- **Tempo (Gestão e aluno):**
  - Os ícones do céu agora são desenhados pelo app (`iconeClima`, SVG): sol,
    lua, nuvens, neblina, garoa, chuva, temporal e frio. Ficam iguais em
    qualquer celular, sem emoji.
  - Os mesmos onze desenhos estão nos dois apps, e o teste confere que são
    iguais.
- **Toque no quadrinho (só na Gestão):**
  - Antes ele só atualizava, sem nada visível.
  - Agora abre "Tempo em Curitiba", com a previsão hora a hora das próximas
    12 h (temperatura e chance de chuva) e o horário da atualização.
  - Sem internet, fica o último dado, com a hora dele.
  - O aviso "Chuva prevista" do quadrinho continua olhando só as próximas 6 h.
  - Fonte: Open-Meteo, gratuito e sem chave. A mesma chamada agora pede
    também a previsão por hora.
- **Comparativo de aulas:**
  - Na segunda-feira aparecia "Esta semana (19/10 a 19/10) · % contra…" sem
    nenhum %, porque a segunda anterior (12/10, feriado) não teve aula.
  - Agora aparece "Hoje (19/10) · % contra a segunda passada (12/10)".
  - Sem aula no período anterior, o texto diz isso e explica que não há % para
    comparar. Vale também para Mês e Ano.
- **Cores (tema Saibro):**
  - A série "Total" (barra, legenda, anel e linha do gráfico) ficava no mesmo
    laranja do "Tênis", porque o dourado vira terra no Saibro.
  - Agora ela usa areia (`--jh-total`, em `tema-saibro.py`).
  - O tema Verde clássico continua dourado.
- **Nuvem:**
  - A seta de "enviando à nuvem" (`↗ Nuvem`) aparecia no iPhone como um
    quadrado azul de emoji.
  - Agora leva `U+FE0E` e fica desenho de texto, como o ✓.
- **Teste novo:** `testar-tempo-inicio-browser.cjs`, com 23 verificações no
  Chromium e 2 no WebKit. O WebKit (iPhone) roda no validar-pr.
- **Conferido e sem defeito:**
  - anel "Total" vazio de manhã: por desenho, ele mostra quanto do dia já foi
    dado;
  - "0 de 7 já dadas";
  - quadrinho da quadra;
  - nenhuma rolagem de lado em 320 px.

## 2026-10-18 · Claude Code: W.O. passa a valer 3 pontos para quem venceu

Decisão do João depois de comparar com regulamentos de barragem de clubes
(Yara Clube, Barragem do Cerrado, Living, São Carlos): "0 pontos para quem deu
W.O. e 3 pontos para quem ganhou de W.O.".
- **Antes:** o vencedor por W.O. ganhava 1 ponto, o mesmo que perder em quadra.
- **Agora:**
  - Gestão: `PTS_TOR={v:3,d:1,wo:3}` em `ptsEtapa`.
  - App do aluno: a mesma conta em `calcPtsTorAl`.
  - Quem faltou continua sem nada, porque o W.O. não soma derrota.
- **Efeito na etapa em andamento:** os W.O. já lançados passam a valer 3 na hora
  e a classificação pode mudar. Etapas anteriores não mudam, porque o ponto
  delas já está guardado em `ptsAcum`.
- **Não mudou:** os contadores V/D/WO e o desempate (pontos, vitórias, ordem).
  O W.O. continua fora de "vitórias" no desempate.
- A decisão foi anotada em `CLAUDE.md`, em "Decisões em vigor".
- **Teste:** `testar-torneio-gestao-browser.cjs` confere 3/1/3/0 e que o W.O.
  dá +3 só a quem venceu.
- **Medidor de leitura:** `medir-contraste-pixels.cjs` passou a ignorar texto
  cortado por `overflow`, como a 3ª linha de um nome com `line-clamp` ou uma
  célula fora da área rolada da semana. Antes ele media o fundo atrás de um
  texto que não aparece.

## 2026-10-18 · Claude Code: Torneio da Gestão compacto, com placar por set

Pedido do João: a tela do torneio obrigava a arrastar para o lado, os itens
eram grandes demais e o resultado não aceitava os games de cada set.
- **Classificação** (`renderGrupoTor`):
  - **Antes:** tabela de 640 px com campos V/D/WO e botões ↔ ✕ na linha.
  - **Agora:** cada linha cabe em 320 px: ⠿, posição, nome (até 2 linhas), V,
    D, WO e Pts. Classes `trn-*`; continuam `tg-card`, `tg-head`, `tg-name`
    e `tg-row`.
  - Tocar na linha abre a **ficha do jogador** (`ov-tor-jog`, `abrirJogTor`).
    - ＋/− corrigem V/D/WO e nunca ficam abaixo de zero (`passoStatTor`).
    - Mostra os jogos dele na etapa, com o placar do lado dele.
    - Renomear, Ajustar pontos, Mudar de categoria e Remover (`trjAcao`)
      chamam as funções que já existiam.
  - `updateStatTor` saiu (era só dos campos da tabela).
  - O arraste ⠿ continua; os seletores passaram de `tr`/`tbody` para
    `.tg-row`/`.trn-lista`.
- **Botões:** 8 → "🎾 Lançar resultado" + "📤 Compartilhar" + "🏆 Homenagens".
  - Compartilhar (`ov-tor-comp`) pergunta: texto, imagem, PDF ou **Resultados
    da etapa** (`compartilharJogosTor`, novo, com o placar de cada jogo).
  - ＋ Jogador fica no cabeçalho de cada categoria e já abre com ela escolhida.
  - ＋ Categoria virou "＋ Nova categoria" embaixo das categorias.
  - Excluir virou um link no fim da página.
- **Etapa numa linha:** o botão segue a ordem. Com a etapa em andamento,
  "🏁 Encerrar etapa"; depois de encerrada, "➕ Nova etapa". Não dá mais para
  começar uma etapa sem encerrar a anterior, e por isso os campeões ficam
  sempre registrados. O histórico de etapas virou gaveta.
- **Lançar resultado** (`ov-tor-result`):
  - Grade de games por set: 1º, 2º e 3º (ou super tie-break).
  - **O placar decide o vencedor:** o campo some e aparece "✓ Fulano venceu
    por 2 a 1 · 6/4 3/6 10/8".
  - Sem placar, escolhe o vencedor; no W.O., escolhe quem venceu.
  - `avaliarSetsTor` barra set empatado, set pulado, número faltando, set
    depois de o jogo acabar e empate em sets. Não julga 6/5 nem pro-set.
  - Categoria única já vem escolhida.
  - O mesmo par já lançado na etapa pede confirmação.
  - **iPhone:** o João mandou print da janela antiga quebrada.
    - "Jogo normal | W.O." eram rádios dentro de `.field`, e o
      `.field input{width:100%}` virava um círculo gigante no Safari, que
      cortava o texto.
    - Agora é uma chave "Jogo | W.O." fora de `.field`. A bolinha fica
      escondida (1 px) e a marcação vem da classe `.on`, posta em
      `trAtualiza`/`atrAtualiza`, sem depender de `:has`.
- **Jogos guardados:** `t.jogos` = `{id, etapa, grupo, p1, p2, venc, tipo,
  sets, placar, data, ts, origem, por}`.
  - Lista "🎾 Jogos da etapa N" com **↩︎ Desfazer** (`desfazerJogoTor`). Só na
    etapa em andamento: tira a vitória e a derrota e apaga o jogo.
  - Renomear troca o nome nos jogos.
  - **Não vai para o app do aluno:** a publicação continua só com `jogadores`.
- **Pontuação igual:** V = 3, D = 1, W.O. = 1 para quem venceu, e o
  desempate não mudou.
- **Resultados dos alunos** (`aplicarFilaTor`):
  - Antes o placar enviado se perdia ao aplicar. Agora fica no jogo: os sets
    conferidos (`placarDoPedidoTor`) ou o texto como chegou.
  - Vai para o torneio que o aluno escolheu (`torDoPedido`), não o que está
    aberto.
  - Resultado incompleto fica na fila.
  - A caixa subiu para cima das categorias.
- **App do aluno** (`ov-tor-result`):
  - Tem a mesma grade (`avaliarSetsAl`, `atrAtualiza`).
  - Envia `sets` (jogador 1 × jogador 2) e `score` em texto, como antes.
  - A categoria aparece com o nome que o João deu.
  - A regra do Firebase não precisou mudar: `fila_torneio` não limita esses
    campos.
- **Leitura no "Verde clássico":** o `.btn-clay` (Salvar etc.) dava 3,6:1 por
  causa do fim claro do degradê. Ficou mais escuro (`#9A4718→#B0561F`).
  Saibro não mudou.
- **Testes:**
  - `testar-torneio-gestao-browser.cjs` (novo, 32 verificações nos dois temas,
    no `validar-pr`). Inclui a leitura medida pela imagem na tela e nas
    janelas do torneio.
    - Mais 2 no **iPhone (WebKit)**: Gestão e aluno, com "Jogo | W.O." inteiro,
      sem bolinha e com as caixas de games na tela.
    - No contêiner do Claude o WebKit não está instalado, então pula com aviso
      (ensaiado no Chromium com a tela do iPhone 13). No `validar-pr` (`CI`)
      é obrigatório.
  - `testar-torneio-aluno-browser.cjs` passou a 11 verificações.
  - Os dois falham na versão anterior.
  - O medidor de contraste pela imagem saiu para
    `ferramentas/medir-contraste-pixels.cjs` e é usado pelo do aluno também.
  - `testar-premium-browser.cjs`: a conferência "ações alcançáveis"
    (rolagem da tabela) virou "classificação inteira sem rolar".
- **Achado fora do escopo (não mexido):**
  - No teste visual com todas as larguras, o contador `#dob-consel-n` do
    Início dá 4,44:1 (régua 4,5).
  - Já era assim antes; o `validar-pr` não pega porque roda só 390 e 1280.

## 2026-10-17 · Claude Code: Ferramentas da agenda da Gestão numa linha

Pedido do João: ver se as ferramentas da Agenda tinham botões repetidos ou
inúteis e deixar mais prático. Eram 5 botões numa gaveta (`details.ag-ferr`).
- **Repetido:** "🔄 Agendamentos de alunos" (`syncRequests(false)`). A busca já
  é automática ao abrir a Agenda (`go('agenda')`), a cada 45 s e ao carregar.
  O botão saiu e a função continua igual.
- **Mesma tarefa em dois botões:** "Enviar livres (WhatsApp)" e "Imagem da
  semana" viraram **"📤 Divulgar livres"**.
  - Ele abre `ov-divulgar` (`abrirDivulgar`), que pergunta o formato: texto no
    WhatsApp ou imagem.
  - As funções `enviarHorariosLivres` e `enviarSemanaImg` não mudaram.
- **Só quando precisa:** "🔗 Vincular nomes" (`pintarAgFerr`, chamado em
  `renderAgenda`).
  - Só aparece quando há nome da agenda sem aluno, já com a quantidade
    (`gruposNaoVinculados`).
  - Só lê o banco; vincular continua sendo escolha do João na lista.
- **Fica:** "🗓️ Horários" (aula · locação · fechado).
- **Resultado:** dois botões lado a lado, sempre à mostra, sem gaveta, e um
  terceiro só quando precisa.
- **Teste:** `ferramentas/testar-ferramentas-agenda-browser.cjs` (8
  verificações, nos dois temas), no `validar-pr`. Confere também que abrir as
  ferramentas não grava nada.
- O ↻ do topo é o Histórico de mudanças, não a busca de agendamentos; não mudou.

## 2026-10-17 · Claude Code: varredura de leitura (contraste) no app do aluno

Pedido do João: "algumas abas com problema de contraste, onde não dá para ler",
principalmente Avaliação (Evolução) e Minhas aulas. O #240 (torneio, robô e
Netlify) foi publicado com o OK dele.

- **Verificador novo:** `ferramentas/testar-contraste-aluno-browser.cjs`, já no
  `validar-pr`.
  - **O que mede:** mede pela imagem da tela, não pelo CSS. Esconde as letras,
    fotografa o fundo real (degradê, vidro, foto) e compara cada texto com o
    fundo atrás dele.
  - **Régua:** WCAG AA, 4,5:1 (3:1 para texto grande). Vale o pior pedaço do
    fundo.
  - **Alcance:** 58 telas nos dois temas: abas, abas internas, janelas,
    avisos do Início, entrada e comemoração de nível. Mede também o que se
    digita nos campos e os textos de exemplo.
  - **Fora:** texto dentro de grupo fechado (`details`).
  - O teste antigo do visual premium só media fundo liso e pulava degradê e
    vidro.
- **Antes: 376 textos abaixo da régua. Depois: 0.**
- **Causas e correções:**
  - **Tema Saibro, janelas:** o vidro escuro (`VIDRO` em `tema-saibro.py`)
    pintava as janelas do aluno de verde-escuro, com texto escuro (Agendar,
    Pix, Planos, Autoavaliação, Comprar, Termo, Cadastro, Torneio).
    - No aluno, a janela volta a ser clara (areia `#F3EDE4`), como no clássico.
    - "Fechar/Cancelar" ficam escuros.
    - Mudança em `EXTRA_ALUNO`, então a Gestão não muda.
  - **Evolução (página escura, desenho de fundo claro):**
    - Fundamentos: os nomes saíam brancos sobre cartão branco. Os painéis viram
      vidro escuro.
    - Mês a mês, Meu objetivo, Registros de aula, Histórico e "Última
      avaliação" ganharam cores claras.
    - As cores fixas no HTML gerado viraram classes (`evo-subiu`, `evo-obj`,
      `evo-ult`, `evo-nv`, `evo-reg-li`, `evo-sim`, `evo-nao`,
      `evo-prio-pend`, `evo-lv0…`).
    - A janela antiga `#ov-evolucao` (fundo claro) mantém o desenho original.
  - **Trilha de níveis:** Impulso (prata) e Construção (ouro) com letra
    escura; Bronze um tom mais escuro.
  - **Comemoração de nível:** fundo escuro→metal (antes dourado sobre dourado).
  - **Laranja com letra branca:** o tom do Saibro `#C2582E` dava 4,4. No aluno
    passa a `#B54E29`: botões, abas ativas, entrada e "Minhas aulas" do Início.
    No Saibro, a aba ativa tinha letra escura sobre laranja e virou branca.
  - **Pontos isolados:**
    - etiqueta "confirmada · toque para cancelar" da agenda;
    - preços dos planos e da compra;
    - cabeçalho do grupo no Torneio (Saibro);
    - opções do resultado do torneio;
    - mês sem avaliação nova (só a barra fica apagada);
    - "Seja bem-vindo" e Política de Privacidade na entrada.
  - **Folga para o sol da quadra:** textos que passavam raspando (4,53–4,6)
    foram reforçados: Bronze, "Fechar" das janelas no clássico e "Evolução
    geral".
- **Nada muda em dados, créditos ou valores; só cores.**
  - `testar-locacao-minhas-aulas` agora espera o laranja novo
    `rgb(181, 78, 41)`.
- Versão 2026-10-17-1.

## 2026-10-15 (noite) · Claude Code: jogo do torneio aparecia como "aula" no app do aluno

O João viu: o aluno marca jogo do torneio, a Gestão mostra "Torneio", mas o app
do aluno mostrava "Minha aula".
- **Causa:** a Gestão já gravava e publicava o tipo `torneio` certo. O app do
  aluno ignorava o tipo e escrevia "aula" fixo em vários lugares. Locação tinha
  o mesmo defeito.
- **App do aluno** (`tipoHorario`, `rotuloMeuHorario`, `iconeHorario`):
  - agenda do dia "🏆 Meu jogo do torneio · confirmado" e da semana "Meu jogo".
    Pedido pendente: "Jogo do torneio · aguardando ⏳". Locação: "🔑 Minha locação";
  - cartão do Início: "Próximo jogo do torneio ›", sem "Prof." no torneio e na
    locação;
  - Minhas aulas: "🏆 Jogo do torneio" com "Cancelar jogo"; lembrete do dia
    "Seu jogo do torneio é hoje"; Google Agenda "Jogo do torneio 🏆";
  - resumo do mês: os números (feitas/marcadas) contam **só aula**, comparada ao
    plano. Torneio e locação ficam numa linha própria, "(não gastam aula do
    plano)". A aba Feitas e a lista de realizadas mostram tudo, com 🏆/🔑.
- **Gestão:**
  - o histórico publicado de cada aluno leva `t:'torneio'` ou `t:'locacao'`;
  - aviso no celular passa a dizer "🏆 Jogo do torneio amanhã às …";
  - nada muda no banco, em créditos ou em valores.
- **Teste novo:** `ferramentas/testar-torneio-aluno-browser.cjs`, com 9
  verificações. Falha na versão anterior e passa nesta. Entrou no `validar-pr`.
- Versão 2026-10-15-4.

## 2026-10-15 (noite) · Claude Code: avisos com usuário robô; Netlify antigo redirecionado

O #239 foi publicado com o OK do João. Depois, decisões dele:
- o servidor entra como **usuário robô**, não com a chave de serviço;
- `appalunos` e `academiatenisjv` (Netlify) vão para o endereço oficial;
- a regra nova está autorizada, depois que ele criar o robô;
- Asaas fica para depois: segue com Pix na chave e Tap to Pay.

- **`servidor-avisos/avisos.js`:**
  - `entrarRobo()` faz login por e-mail e senha (Identity Toolkit, com a chave
    de API pública e Referer do site) e usa `?auth=` no lugar de `access_token`;
  - segredos: `AVISOS_EMAIL` e `AVISOS_SENHA`;
  - saiu a assinatura RS256: ~3 a 4 ms por rodada no `workerd`.
- **Action:** pede os 4 segredos. `conferir-robo.mjs` confere o formato e
  testa o login sem mostrar nada; `conferir-conta.mjs` saiu.
- **Regra (no fim de `AVISOS-CLOUDFLARE.md`, com `ROBO_UID`):**
  - lugares novos de avisos, com leitura e gravação do robô só ali;
  - o robô só apaga endereço morto;
  - o robô ganha `.read` na raiz de `aluno_vinculos`, `fila_pedidos` e
    `fila_agendamentos`;
  - testada numa cópia com robô fictício: `checar-regras.py` 214 e 221 casos;
    emulador 39 verificações. Entre elas, o robô não lê `v2`, `alunos_privados`
    nem `aluno-estado`, não grava aviso nem pedido e não aprova vínculo.
  - Falta o UID real para entrar em `etapa3-transicao` e `etapa4-estrita`.
- **Netlify (`app-aluno/netlify.toml`, `app-gestao/netlify.toml`):**
  - redirecionamento 302 de tudo para o GitHub Pages: reversível, basta apagar
    o bloco;
  - `ignore` só reconstrói quando o próprio `netlify.toml` muda: não gasta mais
    crédito a cada publicação;
  - quem chega pelo endereço antigo entra de novo, e o João aprova o aparelho.
- **Testes:** `testar-servidor-avisos.mjs` agora tem 15 verificações (login do
  robô, login recusado sem vazar a senha). `wrangler deploy --dry-run` ok.

## 2026-10-15 · Claude Code: avisos no celular com o app fechado (Cloudflare, grátis)

Pedido do João: "me ensine a colocar o aviso com o Cloudflare". Vai no mesmo PR
da lista de espera.

**Fica desligado** até três coisas acontecerem:
- o João criar as contas e cadastrar os segredos (`ferramentas/AVISOS-CLOUDFLARE.md`);
- a regra nova ser publicada;
- o servidor gravar `avisos_estado`.

**A regra do Firebase não foi alterada.** A edição nos arquivos de regra foi
bloqueada pela proteção do ambiente. A proposta está no fim de
`AVISOS-CLOUDFLARE.md` e aguarda o OK explícito do João. Foi testada numa
cópia:
- `checar-regras.py`: 214 e 221 casos;
- emulador: 23 verificações nas duas regras.

Nada muda em créditos, valores ou agenda.

- **`servidor-avisos/`:** `avisos.js` roda no relógio, a cada 2 min, sem
  biblioteca de fora.
  - Entra no Firebase com a conta de serviço (JWT RS256 → token Google).
  - Lê só os avisos vencidos (`orderBy quando`; sem índice, lê tudo).
  - Guarda os vínculos por 30 min.
  - Manda Web Push cifrado (RFC 8291) com VAPID (RFC 8292). Só para serviços
    de push conhecidos e só para uid com vínculo ativo.
  - Avisa o João de pedido novo (`fila_pedidos`, até 6 h).
  - Não manda aula com cancelamento na fila.
  - Apaga endereço morto (404/410). Falha passageira tenta de novo.
  - Máximo de 6 envios por rodada: ~4 ms medidos no `workerd`; o limite é 10 ms.
  - Grava `avisos_enviados` e `avisos_estado` (chave pública).
  - Arquivos auxiliares:
    - `wrangler.toml`: sem endereço público;
    - `gerar-vapid.mjs`: só na primeira publicação, direto para os segredos;
    - `conferir-conta.mjs`: confere o JSON sem mostrar.
- **Action `avisos-cloudflare.yml`:** roda em push na main e manualmente,
  nunca em PR. Usa `wrangler@4.144.0`.
- **Gestão:**
  - `montarAvisos()`: os próximos 3 dias.
    - Aula, locação e torneio às 19h da véspera, válidos até a meia-noite.
    - Chuva tira tudo; bloqueio tira só aula.
    - O responsável da família recebe a aula do dependente (`alvo`).
    - Vencimento, para `pendenteDoFechamento` com valor > 0: 3 dias antes e no
      dia, às 9h.
    - Vaga liberada da lista de espera: na hora; à noite, às 7h.
    - Teste só para o João.
  - `gravarAvisos()` grava `avisos_saida` só quando:
    - o servidor está vivo (`avisos_estado` com menos de 36 h);
    - o banco está confirmado;
    - houve mudança.

    É chamada por `publish()`, ao abrir e a cada 30 min.
  - Sininho: estado do servidor e "Enviar aviso de teste para mim".
- **Aluno e Gestão:** `registrarAvisosNuvem()` faz a inscrição no push com a
  chave pública lida do banco.
  - Grava `avisos_tokens/<uid>/aluno|gestao`.
  - O aluno só se inscreve com `VINCULO_ESTADO==='ativo'`.
  - O aparelho renova a inscrição uma vez por abertura.
  - Sem servidor, nada muda.
- **Service workers:** evento `push` mostra a notificação só como texto, com
  tamanho limitado.
- **Testes novos:**
  - `testar-servidor-avisos.mjs` (14): a cifra é aberta por uma implementação
    independente; JWTs conferidos.
  - `testar-avisos-celular-browser.cjs` (13).
  - `checar-premium-runtime.js`: push nos dois service workers.
  - Os dois testes novos entraram no CI.
- **Texto da ficha do aluno:** "Link de cartão deste aluno" deixou de dizer só
  Nubank.

## 2026-10-15 · Claude Code: lembrete pela agenda do celular (sem custo)

O João criou a conta do Mercado Pago e autorizou a mudança de regra para
pagamentos e avisos. Não ativou o Blaze e pediu um caminho sem custo. Esta
entrada vai no mesmo PR da lista de espera, versão `2026-10-15-2`.

Nenhuma regra mudou: a autorização fica guardada para quando houver servidor.
Nada muda em créditos ou valores.
- **Aluno:** o arquivo "aulas do mês" (`gerarAgendaMesIcs`) agora leva alarmes
  (`alarmeIcs`):
  - aula futura: 1 dia antes e 1 hora antes. A aula que já passou não ganha alarme.
  - `vencimentosParaAgenda()` cria um evento de dia inteiro para o vencimento,
    com aviso 3 dias antes e no dia, às 9h:
    - entra o do mês, se não pagou e não passou, e o do mês que vem;
    - fica fora para dependente e para `mensOculta()`;
    - o texto não traz valor nem desconto.
  - Botão "🔔 Lembretes no celular" e a janela explicam que é a agenda que avisa.
- O teste `testar-aulas-agenda-aluno-browser` ganhou a verificação dos alarmes
  e do vencimento (45). O arquivo também foi lido sem erro por um leitor de
  calendário (python `icalendar`).
- Opções de servidor grátis estão em `ferramentas/PAGAMENTO-E-LEMBRETES.md`:
  - Cloudflare Workers, ou Apps Script;
  - tarifa do Pix pela API do Mercado Pago: 0,99% na página oficial.

## 2026-10-15 · Claude Code: lista de espera

Pedido do João (depois da comparação com CourtReserve/Playtomic): pagamento
integrado, lembrete automático e lista de espera. Decisões dele: Mercado Pago,
servidor no Firebase (plano Blaze), pagamento confirmado pelo banco **lança
sozinho** (com registro e desfazer), lista de espera **avisa todos e quem
marcar primeiro leva**. Esta entrada é só a lista de espera (versão
`2026-10-15-1`); pagamento e lembretes dependem de contas que o João vai criar
(ver `ferramentas/PAGAMENTO-E-LEMBRETES.md`). Nenhuma regra do Firebase alterada.

- **Aluno:** horário reservado (`slotState` → `esperavel`) abre "Entrar na lista
  de espera" (`abrirEspera`, `mudarEspera`). Vai para `fila_agendamentos` com
  `acao:'espera'|'sair_espera'` (a regra atual aceita campos extras) e fica em
  `MEU.espera` (salvo em `aluno-estado`). `conferirEspera()` roda em cada
  `render`: tira o que passou e o que virou aula dele; quando a vaga abre,
  avisa uma vez (`notificarLocal`) e mostra `#espera-box` com "Reservar agora";
  se outro pegar, volta a esperar. Máximo 10 listas por aluno.
- **Gestão:** `syncRequests` trata `espera`/`sair_espera` antes da validação de
  reserva (`aplicarPedidoEspera`), sem mexer em agenda ou saldo; `DB.espera`
  vai para a parte `config`. `vagasLiberadasEspera` (horário sem ocupação além
  de bloqueio pessoal, ou grupo com vaga) aparece em "Atenção hoje" e no toast
  da fila; o horário mostra a lista com "Avisar no WhatsApp" (`avisarEspera`).
  Quem reserva sai da lista (`esperaValida`/`limparEspera`).
- Gestão antiga em cache descarta o pedido de espera em silêncio (vira
  "recusado" sem id em `MEU.pedidos`, o aluno não vê aviso); o app do aluno
  continua avisando sozinho.
- Teste novo `testar-lista-espera-browser.cjs` (9, no CI); falha na V13.
- `listaEspera()` só lê (abrir o Início não cria `DB.espera`; o teste de
  pendentes compara o banco inteiro). `testar-premium-browser`: o caso
  "Ajustar acompanha rotação" falhava às vezes também na main (1 em 3 aqui)
  porque media 80ms depois de girar a tela; agora espera o ajuste terminar
  (até 3s) antes de medir — a conferência continua a mesma.

---

## 2026-10-09 · Claude Code: almoço e compromisso do João só bloqueiam aula

Pedido do João: "almoço ou bloqueio pessoal não deve impedir o aluno de agendar
locação ou torneio; o bloqueio pessoal só vale para aula presencial". Versão
`2026-10-09-1`, sobre a V12 (#237). Nenhum dado ou regra do Firebase alterado.

- **Regra:** `ehBloqueioPessoal` (Gestão) / `ehSoSemAula` (aluno) = tipo
  `pessoal` (inclui compromissos da agenda) ou `bloqueio` sem motivo chuva.
  Tira só aula/grupo/personal do horário; locação e torneio entram. Chuva
  continua bloqueando tudo. Para fechar a quadra para todos (manutenção), use
  "Fechado" no funcionamento do horário.
- **Gestão:** `podeAdicionarAoHorario` ignora o bloqueio pessoal para
  locação/torneio — vale para o lançamento manual (`saveSlot`), para os pedidos
  do app (`pedidoAgendaValido`) e para a voz. `aulasDoDia`: só chuva zera o
  horário; locação/torneio sob almoço entram em "fora da conta".
- **Publicação:** `gradePublicaSegura` manda `pessoal` como `bloqueio` (sem
  título); compromissos (`DB.compromissos`) saem como `bloqueio` em vez de
  `ocupado`. App antigo em cache segue restritivo (mostra "Indisponível").
- **App do aluno:** `slotState` devolve `{st:'loc',semAula:true}` ("Sem aula ·
  locação ou torneio"); o menu mostra só Alugar a quadra e torneio;
  `abrirBook` e a conferência do fixo recusam aula nesse horário.
- Teste: `testar-locacao-minhas-aulas-browser.cjs` (15) com os dois lados;
  falha na V12 com "Horário reservado". Testes antigos atualizados para a regra
  nova: `testar-reservas-exclusivas` (bloqueio sem chuva aceita locação/torneio;
  caso novo: chuva bloqueia tudo) e `testar-reposicao-fixo` (compromisso
  publicado como `bloqueio`, ainda sem título).

---

## 2026-10-08 · Claude Code: locação na agenda e "Minhas aulas" no app do aluno

Pedido do João: cliente com horas de locação às vezes não conseguia marcar.
Versão `2026-10-08-12`, sobre a V11 (#236). Nenhum dado, saldo ou regra do
Firebase alterado; nada é corrigido automaticamente.

- **Causa (Gestão):** `slotPickAluno` trocava o Tipo para "aula" ao escolher o
  aluno, mesmo com Locação já escolhida ou cliente de perfil Locação. Horário
  "só locação" recusava ("não dá para agendar aula"); em horário de aula, a
  locação era gravada como aula e o ✓ descontava `creditos` em vez de
  `locCred` (e o saldo negativo podia travar o app do aluno). Agora: Locação e
  Torneio já escolhidos ficam; perfil Locação/Torneio e horário "só locação"
  vêm com Locação. O select de aluno mostra as horas de locação. Voz:
  `tipoAluno` respeita o perfil.
- **Aviso do sininho:** o pedido do app ("pediu locação 1h30") aparecia como
  "reservou ✅ — Aula". `ehPedidoLocacao`/`textoNotif` mostram "🔑 Fulano pediu
  locação (1h30) · toque para lançar na agenda"; `irDoAviso` abre o horário com
  cliente, Locação e "só nesta data" preenchidos — nada é gravado sem Adicionar.
- **Conferir números (só lista):** `achadosDoAluno` avisa cliente de locação
  (perfil, ou sem plano de aulas e com histórico de `locCred`) com aula
  descontada do pacote ou marcação futura como aula.
- **App do aluno:** "Alugar a quadra" mostra "usa suas horas de locação · você
  tem Xh" (`horasLocAluno`, `locBtnHtml`) e a mensagem pede para usá-las; sem
  saldo, segue o preço por hora. O pedido continua sendo aviso + WhatsApp
  (não entra na fila). Risco não testado aqui: o WhatsApp abre depois da
  conferência na nuvem e o iPhone pode bloquear; o aviso no sininho chega.
- **Minhas aulas:** aba própria na barra de baixo (6 botões, ícone da bolinha,
  `#nav-al-aulas`), botão laranja no topo do Início (`#home-minhas-aulas`, com
  "N feitas · N marcadas em <mês>") e `irMinhasAulas()` em todos os atalhos;
  o cartão do Início virou "Próxima aula ›". A página ganhou título e mostra a
  lista inteira do mês (sem a rolagem de 120px). Torneio segue no Perfil.
- **Abas em Minhas aulas** (pedido seguinte: sem rolagem longa, cada assunto
  no seu lugar): "Resumo do mês" (números, plano e todas as datas feitas e
  marcadas), "Próximas (N)" (confirmar, cancelar, Google Agenda, salvar o mês,
  agendar mais, falar com o João) e "Feitas (N)" (histórico). Estado em
  `aria-selected` (`abaMinhasAulas`); não usa `.seg`, porque o
  `setView` da agenda limpa o "on" de todos os `.seg`. Barra de baixo e botão
  laranja abrem o Resumo; "Próxima aula ›" abre Próximas. Em Próximas, as aulas
  dos meses seguintes ficam agrupadas num `<details>` fechado. Testes antigos
  (`testar-aulas-agenda-aluno`, `testar-trava-cancelamento`, `testar-3-pedidos`)
  passam a abrir a aba Próximas antes de mexer nos cartões; o de toque de 44px
  mede só os botões à vista.
- Teste novo `testar-locacao-minhas-aulas-browser.cjs` (12, no CI); falha na V11.
- `testar-contraste-fechamento-browser.cjs` falha neste ambiente local também na
  main (a lista de alunos fica vazia no teste); no CI passa. Não é desta mudança.
- **Codex:** a barra do aluno agora tem 6 colunas (`aulas-aluno.css`); se
  mexer na `.nav`, mantenha `repeat(6,…)`.

---

## 2026-10-08 · Claude Code: assistente por voz vira conversa e entende pedidos do dia a dia

Pedido do João com dois prints da V10 (#235 do Codex): “Quantas aulas eu tenho
agora de tarde das 16 até o final da noite” e “Abra os horários das 7h00 da
manhã até as 18h00 de domingo para locações” não funcionavam; o painel ficava
pedindo aluno em vez de mostrar uma conversa com a resposta ou o que foi feito.
Versão `2026-10-08-11`, sobre a V10 do Codex. Nenhum dado real, saldo ou regra
do Firebase alterado.

- **Conversa** (`#voz-conversa`, `msg`, `arquivarVivos`): pedido à direita,
  resposta à esquerda; `#voz-consulta` e `#voz-resultado` viraram o bloco vivo
  no fim da conversa (ids preservados). Some ao fechar; nada é guardado.
  Formulário de aluno escondido até ser preciso (`mostrarCampos`, botão
  `#voz-manual`); Confirmar só aparece com prévia. Enter envia; sugestões.
- **Entende mais** (`interpretarPergunta`, `lerFaixa`, `periodoLongo`):
  faixa de horário, “faltam hoje”, próxima aula, semana/mês/ano (conta do
  Início), horários livres, aluno (créditos, reposições válidas, próxima aula,
  horário fixo, mensalidade), financeiro (pendentes, recebido, a receber;
  respeita `hideVals`), ocupação, locações, preços e ajuda.
- **Ações novas com prévia e confirmação** (`interpretarAcaoEspecial`,
  `planoEspecial`, `executarEspecial`): funcionamento (aula / só locação /
  fechado) numa data (`horarioData`) ou toda semana (`horarioCfg`), com troca na
  prévia; chuva por data e faixa via `aplicarChuva`. Mesma barreira do Codex:
  nuvem conferida, `guardarVersoes`, plano recalculado idêntico, `gravarAgora`.
- **Extrato e histórico** (pedido seguinte do João, print “O aluno Alan tem
  quantas aulas agendadas neste mês de outubro”): `extratoAluno` lista cada
  aula do período com a situação pela presença (confirmada, sem confirmação,
  falta, avisou, agendada), mais desmarcadas (exceção de fixo, `NOTIF`
  “cancelou” do app) e chuva (`chuvaEm`, `DB.chuvas`); “já fez” soma desde
  `inicioRegistros`. Também: próximas aulas do aluno, choveu tal dia, aulas
  desmarcadas/quem cancelou, quem faltou, presenças por confirmar, quem tem
  reposição, alunos ativos. Verbo no passado (“cancelou”) é pergunta; ação
  exige imperativo/infinitivo (`AGIR_IMP`); marcar chuva exige pedido claro.
- **Presença, cobrança e resposta imediata** (terceiro pedido): “marcar
  presença da Ana hoje / de todos de hoje” usa o próprio `togglePresenca` com
  prévia do saldo e a mesma barreira (só aula já começada; pula presença,
  falta, aviso, aula do cartão e reposição sem saldo; `agDate` volta ao dia
  que estava aberto). “Cobrar a Ana / quem está devendo” chama `cobrar` no
  toque (sem `await` antes, por causa do iPhone) com o mês de hoje
  (`cobrarMesAtual`), sem alterar dados. Ao fim da fala, `avisarQueEntendeu`
  diz “Claro, João. Só um minuto.” e a resposta entra na fila
  (`pararMenosAviso`); `falar()` libera a voz do iPhone no toque.
- Depois de ação salva na nuvem, a conversa segue (`st.aplicado` volta a falso
  em `resultadoSalvo`); pendência continua bloqueando como antes.
- Testes: novo `testar-voz-conversa-browser.cjs` (21, no CI); o do Codex passa
  inteiro em Chromium com um ajuste: “Qual valor da aula?” agora responde os
  preços em vez de erro. Doc em `ACOES-POR-VOZ.md`.
- **Codex:** se for mexer em `acoes-voz.js`, parta desta versão; os ids e a
  API `JVAcoesVoz` continuam os mesmos.

---

## 2026-10-08 · Codex: perguntas à agenda pelo mesmo botão de fala

- Responsável: Codex; branch `codex/consultas-agenda-voz-2026-10-08`; base main `9489dea427d3a5d8f0f3576e6971d62c6d842e30` (V9 publicada por #234; preserva #232). Proposta de versão `2026-10-08-10`.
- Pedido do João: perguntar quantas aulas tem no dia, alunos do período da tarde
  ou quem está no horário das 16h, com resposta por áudio. Implementado no mesmo
  módulo/botão: consulta por dia (hoje como padrão), manhã/tarde/noite ou horário;
  data e horários explícitos em texto, áudio automático opcional e Ouvir resposta.
  Não é uma assistente para perguntas gerais: formatos delimitados de agenda.
- Usa aulasDoDia/comIndiceAgenda do #233: dupla/trio/quarteto = uma aula;
  respeita exceções, janela dos fixos, bloqueios e duplicatas. Identifica todos
  os participantes e lê o nome do cadastro atual quando vinculado. Personal
  entra no total. Locação/torneio/compromisso são explicados na consulta de
  horário, sem virar aula nem declarar quadra livre por falta de marcação.
- Consulta só lê dados atuais do dono: leitura da nuvem, mesma barreira de
  sessão/pendência/conflito, nenhum snapshot, persist, renovação ou escrita.
  Outra sessão mudando a base exige conferência em Segurança e dados.
  Resposta tardia após fechar/sair é ignorada; datas relativas usam São Paulo.
  Comandos continuam com prévia e confirmação, consulta responde diretamente.
- Preparados 124 testes de voz (31 por navegador/tema), incluindo os oito
  cenários novos de consulta, respostas simuladas, fronteiras 12h/18h, sem
  alteração de dados, replay, falha de leitura, silêncio, XSS e dia de São Paulo.
  CI completo e leitura das capturas do commit final serão exigidos antes do merge.
  Não acessa dados reais nem comprova hardware do iPhone; João já confirmou
  a captura da versão anterior no aparelho.
- Preservados #227/#229/#230/#231/#233/#232 e suas proteções; nenhum dado,
  saldo ou regra do Firebase alterado. Cinco carimbos/caches sincronizados,
  demo regenerada, sem mudanças no tema gerado.
- Integração: #234 foi publicado pelo Claude como V9 durante o CI. Reaplicado
  sobre main 9489dea427d3a5d8f0f3576e6971d62c6d842e30. Sua correção de contarAulasAluno,
  teste de 14 números do Início e todos os arquivos gerados foram preservados.
  V10 sucede V9. Se a main avançar antes deste merge, reaplicar e testar novamente.
- Publicação autorizada previamente na sessão; esta entrada registra
  implementação, ainda sem CI final/publicação. PR, CI, Pages e monitor serão
  acrescentados ao registro do PR após conclusão. App Check continua externo.

---

## 2026-10-08 · Claude Code: valor do mês pela agenda conta aula repetida uma vez

#233 publicado como `2026-10-08-7` (João confirmou que 19h/20h ficaram de 1 h).
Pedido seguinte do João ("pode resolver também"): o achado que ficou aberto.
Versão `2026-10-08-9` (o Codex publicou a V8 da fala, #232, enquanto este CI
rodava: integrada por merge, fala e testes dele preservados). Nenhum dado,
saldo ou regra alterado.

- `contarAulasAluno` (base de `mensalidadeDaAgenda`: sugestão da renovação,
  foco "valor da agenda" e previsão do mês) passa a contar pelas aulas de
  `aulasDoDia`, a mesma conta do Início: fixa + avulsa no mesmo horário e
  19:00 + 19:30 do mesmo aluno são 1 aula (antes 2). Horário bloqueado não
  conta, como no Início. Usa `comIndiceAgenda` (o Início ficou ainda mais
  rápido, porque a previsão do mês passa por aqui para cada aluno).
- `testar-numeros-inicio-browser.cjs` com 14 verificações (a nova falha na V8).

---

## 2026-10-08 · Codex: fala flutuante translúcida, brilho e menos toques

- Responsável: Codex; branch `codex/voz-topo-ondas-2026-10-08`,
  [PR #232](https://github.com/joaovictorteniscoach-cpu/familiajk/pull/232), base
  `f9dc2de66b5bd249a540739d84757bb4a1f7f87a` (V7 publicada);
  versão proposta `2026-10-08-8`.
- Escolha final do João após as fotos: opção 2 (posição flutuante atual,
  30% de transparência) com um pouco mais de brilho. A alternativa no topo
  e a faixa inferior foram só prévias. A espera pela posição está resolvida;
  publicação de mudanças validadas já foi autorizada na sessão.
- Implementado: mesmo círculo de 54px acima da navegação, 70% de opacidade,
  brilho suave e halo; dois temas. Cabeçalhos mantêm o layout da main.
  Transparência deixa discreto, mas não elimina a sobreposição da área de toque,
  limitação já apresentada ao João antes da escolha.
- Tocar inicia escuta; resultado final confere aluno, horário e nuvem
  automaticamente e apresenta a prévia, ainda exigindo confirmação explícita.
  Renovação mantém a confirmação nativa dos saldos. Ondas acompanham escuta
  ou reprodução real; respeitam movimento reduzido e encerram ao fechar/sair.
- Resposta automática opcional e Ouvir confirmação após nuvem confirmada,
  sem reaplicar a ação. Confirmado em texto junto do botão de ouvir; repetir
  salvamento pendente não executa novamente a marcação.
- Testes: localização/toque/visibilidade em 320/390/520/1280 e nos dois temas,
  92 verificações de fala em Chromium/WebKit, callbacks, ondas, silêncio,
  proteção de dados e de nuvem, sem acesso aos dados reais. O CI anterior
  37789324633 aprovou o fluxo; o head final com brilho precisa ser validado
  por completo e ter as capturas revisadas antes da integração.
- Preservados #227/#229/#230/#231/#233 (hora do servidor, Escritório, reposição,
  fixos, WhatsApp, números do Início e grade), CSS/temas/demo gerados e seus testes. Demo regenerada;
  cinco versões e caches sincronizados. Sem novas regras ou correção de saldos.
- Publicado como V8 em #232: merge `97a7a2d49e1a981b47117a5ab93a868337603d2c`,
  CI 37812074240 aprovado (92 voz + 17 Firebase/emulador), capturas finais
  revisadas, Pages 37814907078 e monitor 37814995695 aprovados. Monitor
  confirmou Gestão Pages, Aluno Pages e Aluno Netlify na V8.
  App Check permanece dependente da configuração externa.

- Integração final: #233 do Claude foi publicado como V7 durante o CI.
  Reaplicado sobre a main nova, preservando contagem sem duplicatas, grade de
  horas cheias, cancelamento de meia hora antiga, crédito integral e Ano.
  CSS/temas/demo gerados e teste de números do Início permanecem presentes.
  Nossa V8 sucede sua V7; validar de novo o head final antes de integrar.

---


## 2026-10-08 · Claude Code: números do Início, grade de horas cheias e comparativo do ano

#231 publicado como `2026-10-08-6`. Pedido do João: o total de "Aulas do dia" não
batia com a agenda; ver se alguma aula contava duas vezes e se havia outros
números errados. Versão `2026-10-08-7`. Nenhum dado, saldo ou regra alterado.

- **Contagem de aulas** (`aulasDoDia`, usada por `contarAulas`, "já dadas",
  comparativo e gráfico): continua 1 aula por horário (dupla = 1). Agora o mesmo
  aluno marcado duas vezes onde só cabe uma aula conta 1: fixa + avulsa no
  mesmo horário (inclusive tênis + personal, vale a avulsa) e horários que se
  sobrepõem (19:00 e 19:30, só aluno vinculado). Antes contava 2.
- **Conferência** (`abrirConferenciaAulas`, `#ov-conf-aulas`, classes `ca-`):
  link "conferir" sob os anéis (vira "⚠️ N repetidas na agenda") lista aula por
  aula, as repetições e o que está na agenda mas não é aula. Só lista.
- **Agenda do dia:** rótulo mostra "N aulas · M atendimentos" (atendimentos =
  cada pessoa + locação/torneio, o número antigo).
- **Ocupação:** aula de 1 h ocupa a meia hora vizinha (19:00 cobre 19:30); antes
  um dia cheio parava em 90%.
- **Créditos em aberto:** só ativos, saldo negativo não desconta, grupo do misto
  entra; reposições só as válidas (`reposValidas`), e o foco da lista bate.
- **Grade só de horas cheias** (pedido do João): 14:30, 15:30, 19:30 e 20:30
  saíram. `HORAS` continua com todas (é por ela que as contas passam, nada já
  marcado some); `HORAS_GRADE` é o que a agenda e a configuração mostram;
  `slotModo` devolve `fechado` para meia hora (pedido novo recusado; cancelar
  aula antiga continua valendo). Linha de meia hora só aparece onde ainda há
  algo marcado (`horasVisiveis`). App do aluno recebe `horasPublicadas()` e
  `semMeiaHora()` (meia hora fechada). Semente sem meia hora.
- **Crédito:** `creditoSlot` passa a ser calculado sobre a grade: toda aula vale
  1 (antes 14h, 15h, 19h e 20h valiam ½ no ✓ da agenda e no fechamento). Só
  daqui para a frente; presença já gravada mantém o custo dela.
- **Comparativo com Ano** (`trocarPeriodoCmp('ano')`, setas `navCmp`): 1º/jan
  até hoje contra o mesmo trecho do ano anterior; ano passado inteiro contra o
  anterior. Contas limitadas a `inicioRegistros()` (fixo antigo sem "desde"
  não inventa aula antes do app) e sem % se o ano anterior não está no app.
  `comIndiceAgenda` indexa a agenda por data durante contas longas (o Início
  ficou mais rápido que antes). Número de 3+ dígitos empilha a porcentagem.
- Teste novo `testar-numeros-inicio-browser.cjs` (13 verificações, no CI; falha
  na V6).
- **Achado para o João decidir (não mexi):** `contarAulasAluno` (valor do mês
  pela agenda) conta fixa + avulsa no mesmo horário como 2 aulas, enquanto o
  fechamento conta 1.

---

## 2026-10-08 · Claude Code: fechamento abre direto o WhatsApp do aluno

#230 (reposição + horário fixo) publicado como `2026-10-08-5`. Em seguida, pedido
do João: "quando eu enviar ou selecionar um aluno para o fechamento, fazer o
envio automático para o número de WhatsApp cadastrado". Versão `2026-10-08-6`.

- **Causa:** `enviarFechamento` esperava a imagem (`await _fechBlob()`,
  html2canvas) e só depois chamava `window.open(wa.me…)`; no celular a espera
  tira o "toque" e o navegador bloqueia a janela — nada abria, mas
  `marcarFechEnviado` marcava o aluno como enviado.
- **Agora:** a conversa abre dentro do toque (`window.open` antes de qualquer
  `await`); a imagem é salva logo depois (`salvarImagemFech`). Se a janela vier
  bloqueada (`null`), o aviso `#fc-envio-hint` vira um botão `a.fc-abrir` e só
  o toque nele marca o envio.
- **Selecionar já envia:** nome na fila "Quem falta" (`escolherEEnviarFech`,
  📲 via CSS para quem tem número) e o seletor `#fc-aluno` abrem a conversa.
  Aluno sem número: só mostra o fechamento e avisa (sem abrir lista de
  contatos ao selecionar). `escolherFech` removida (sem outro uso).
- WhatsApp não permite enviar sem o toque em "enviar" sem a API paga do
  WhatsApp Business: o app abre a conversa com o texto pronto.
- Teste novo `testar-fechamento-whatsapp-browser.cjs` (5 verificações, no CI;
  falha na V5). Nenhum dado, saldo ou regra alterado.

---

## 2026-10-08 · Claude Code: reposição no agendamento e horário fixo conferido antes de enviar

Itens 1 e 2 da lista de riscos, pedidos pelo João. Versão `2026-10-08-5`, sobre a
V4 do Codex (#228). Nenhum dado, saldo ou regra do Firebase alterado.

- **Reposição:** o menu de horários (`escolherSlot`), `abrirBook`, o resumo
  enviado ao João (`meuQuadro`) e o número do Início (`v-repos`) usavam
  `EU.repos` (inclui reposições vencidas); agora usam `saldoReposAluno()`, a
  mesma conta do cartão (`reposValidas`, zero vale).
- **Horário fixo:** `confirmarAgendamento` confere cada semana como a Gestão
  (`pedidoAgendaValido`): semana "só locação" passa a contar como conflito
  (antes aceita e recusada depois). Com conflito em outras semanas, pergunta
  e oferece marcar só a data escolhida (pedido vira `pontual`); recusa nada é
  enviado.
- **Gestão publica o que ela confere:** janela da grade do aluno de 60 → 90
  dias (a mesma do fixo) e compromissos do João como evento `ocupado` sem
  título (o aluno vê "Reservado"; a Gestão já recusava pedido nesses horários).
- Teste novo `testar-reposicao-fixo-browser.cjs` (7 verificações, no CI); as
  duas partes falham na V4. Teste de voz do Codex rodado só em Chromium aqui
  (WebKit não instalado no ambiente; roda no CI).

---

## 2026-10-08 · Codex: botão funcional de ações por voz

- Responsável: Codex. Branch `codex/acoes-voz-gestao-2026-10-08`, [PR #228](https://github.com/joaovictorteniscoach-cpu/familiajk/pull/228), base main
  `ab3aacb606588d134b538b1fdfb2aecaead19c8f` (V3 publicada); proposta `2026-10-08-4`.
- Implementado: atalho real em Início/Agenda/Alunos e Mais, painel com fala pt-BR,
  alternativa por texto/ditado, identificação explícita do cadastro, prévia e
  confirmação. Camada própria reutiliza agenda e renovação; não escreve outro
  modelo de dados nem muda regras do Firebase.
- Proteções: particular exclusivo/grupos com capacidade, uma ocorrência,
  ajuste manual/segunda renovação, cópia anterior confirmada, base e mapa
  atualizados, bloqueio de duplo envio, sucesso apenas com nuvem confirmada.
  A resposta pendente permite somente repetir o salvamento.
- Testado: 84 verificações próprias em Chromium/WebKit e nos dois temas,
  reconhecimento simulado, sem dados reais ou acesso à nuvem real. CI
  [37767393044](https://github.com/joaovictorteniscoach-cpu/familiajk/actions/runs/37767393044) aprovado
  no código `adb23d227ed18f0e85dfa3ae741b82bbbe2ef014`, incluindo fumaça,
  regressões de aulas/agenda, pagamentos, família, renovação e 17 verificações
  do SDK Firebase com regras publicadas no emulador. Imagens reais revisadas.
  Ajuste final de apresentação: ao conferir, rolar até a prévia/confirmar e manter
  o cabeçalho/fechar acessível; o CI do novo commit deve repetir a validação.
  Microfone real no iPhone/Safari/PWA continua pendente de ensaio no aparelho.
- Demo regenerada e novos arquivos no cache do app; versões dos cinco arquivos
  sincronizadas. Removida a verificação do protótipo isolado do teste de Aulas,
  substituída por verificações do botão que o aplicativo realmente carrega.
- Concorrência: #227 e #229 do Claude publicados durante a preparação.
  Reaplicado sobre `ab3aacb606588d134b538b1fdfb2aecaead19c8f`: preservados hora do servidor,
  retorno de cancelamento recusado, hora dos avisos e Escritório JV (somente
  leitura). Seus testes permanecem no CI e o gerador mantém Escritório oculto
  na demo. Versão V4 sucede a V3 do #229, evitando arquivos distintos com a
  mesma versão no cache. Nenhum outro trabalho foi duplicado.
- Publicação desta entrega: versão `2026-10-08-4` pelo PR #228, após seu CI
  final aprovado. João já autorizou publicar mudanças validadas na sessão.
  A versão pública anterior conferida era V3 de 08/10. A entrega é confirmada
  pelo merge do #228, workflow Pages e monitor da main identificando a V4;
  consultar esses registros antes de afirmar que já está no ar.
- App Check: sem mudança; depende da chave pública/console do João.

---

# 2026-10-08 · Resumo para o Escritório JV (Claude Code, branch `claude/escritorio-resumo`)

O Escritório JV (agentes de IA do João, hospedado no ChatGPT Sites, código fora
deste repositório) não lê o Firebase. Ponte criada sem mexer em regra:
**Mais → Segurança e dados → Escritório JV → Copiar resumo** gera um JSON
(`formato: jv-escritorio-resumo`, `versao: 1`) que o João cola no Escritório.

- `resumoParaEscritorio()` só lê. Usa `pendenteDoFechamento`/`saldoMensalidade`
  no **mês de hoje** (`mesReal`, não o mês aberto na tela), `vencDe`,
  `devidoExtraPart/Grupo`, `reposPorIdade`, `viradaPendente` (vira aviso).
  Dependente de família fica fora das mensalidades (cobra o responsável);
  inativo fica fora. Aula além do pacote sem preço cadastrado vai com valor 0
  (o Escritório avisa em vez de sumir com ela).
- Leva primeiro nome + inicial do sobrenome, `ref` = id interno e telefone de
  quem paga. O Escritório guarda criptografado e **não passa telefone à IA**.
- Tela usa `fmt()` (respeita valores ocultos); o JSON leva o número real.
- Teste: `ferramentas/testar-resumo-escritorio-browser.cjs` (fictício), no
  `validar-pr`. A lista de mensalidades usa `pendenteDoFechamento` (a mesma
  das Cobranças pendentes do Início, vinda do #226).
- **Contrato:** mudar campo/nome do JSON exige mudar `src/academia.mjs` do
  Escritório (validação estrita) e a fixture `tests/fixtures/resumo-gestao-exemplo.json` de lá.

Pendente: leitura automática (sem copiar/colar) exige uma regra nova no
Firebase só de leitura para uma conta do Escritório — depende de autorização do João.

---

## 2026-10-08 · Claude Code: trava de 4h do cancelamento à prova de relógio e fuso

Relato do João: aluna cancelou às 05:24 a aula das 08:00 (2h36 antes). Só existe
um caminho de cancelamento (`cancelarAula`, reescrito pelo Codex na V8 e
preservado), mas as duas travas usavam o relógio do celular: no app do aluno
`horasAte` (relógio e fuso do aparelho) e na Gestão `cancelamentoTardio` com o
`ts` mandado pelo celular. Celular com relógio atrasado ou em outro fuso (UTC-5
dá 4h36 para a mesma aula) passava. Versão `2026-10-08-1`.

- **Aluno:** `podeCancelarAula`/`horasParaAula` contam a aula no horário de
  Brasília (`msAulaBR`, via `Intl` com `America/Sao_Paulo`) contra a hora do
  servidor (`agoraReal` = relógio + `.info/serverTimeOffset`). Usado nas duas
  conferências de `cancelarAula`, no botão da lista e no da agenda. O pedido
  leva `id` e `tsServ` (`ServerValue.TIMESTAMP`); o `id` fica em
  `MEU.cancelados`.
- **Gestão:** `quandoAlunoEnviou` usa `tsServ` → hora embutida na chave do
  `push` (já corrigida pelo servidor, `tsDaChavePush`) → `ts` só em último
  caso. Cobre também quem ainda está com versão antiga do app.
- **Retorno à aluna:** com o `id`, a recusa "Cancelamento fora do prazo" agora
  chega (`respostasReservas`); `conferirRespostasReservas` tira o cancelamento
  de `MEU.cancelados`, a aula volta a aparecer marcada e ela vê o aviso. Antes
  a recusa não tinha `id`, a aula sumia só no celular dela. Toast da Gestão
  lista quem cancelou fora do prazo.
- Regras do Firebase **não mudaram**: a publicada já aceita campo extra; o
  emulador (`testar-salvamento-firebase-browser.cjs`, novo assert) confirma
  `tsServ` numérico. Endurecer (exigir `tsServ == now` na regra) fica como
  opção futura, só com autorização do João.
- Teste novo `testar-trava-cancelamento-browser.cjs` (no CI): caso real 05:24
  × 08:00, fuso UTC-5 e relógio 3h atrasado (a conta antiga liberava), prazo
  ok, recusa devolvendo a aula, e Gestão não aplicando o tardio. Nenhum dado,
  saldo ou cadastro alterado.
- **Depois do relato:** o cancelamento tinha sido feito às 23h da véspera
  (dentro do prazo); a Gestão só busca avisos aberta e o aviso "cancelou —
  Aula · 08/10 08:00" chegou às 05:24 sem dizer quando foi enviado. O João
  pediu para publicar a trava e melhorar o aviso (versão `2026-10-08-2`):
  `quandoEnviadoTxt` → pop-up "… · enviado ontem às 23:00" e, no sino,
  "enviado hoje/ontem/dia dd/mm às hh:mm" (antes "recebido", que confundia).
  O aviso do aluno leva `ts` pela hora do servidor (`agoraReal`). Na lista do
  sino o texto do aluno passou a ir por `esc()` (antes ia cru no innerHTML).

---

## 2026-10-07 · Claude Code: 2 defeitos corrigidos (#223) e os 3 pedidos de 03/10

- **#223 publicado (versão `2026-10-07-4`):** os dois defeitos da revisão
  abaixo. `renovacoesLancadasNoMes` conta só os lançamentos do mês para o
  alarme de duplicados (`renovacoesDoMes` segue igual para o bloqueio);
  `updatesFilaSemConflito` tira `reserva_X/processado` quando `reserva_X` é
  apagada no mesmo envio. Teste `testar-fila-renovacao-browser.cjs` (no CI).
- **3 pedidos (versão `2026-10-07-5`), aprovados por simulação:**
  (1) Renovar o mês: nome do aluno (`rmNomeLink`) abre a ficha; fechar a ficha
  volta à renovação com as mesmas marcações (popstate da renovação só fecha
  quando o estado deixa de ser `renova`); (2) Início: Taxa de ocupação e
  Locações chamam `verAgendaMes()`; (3) App do aluno: `resumoMesAluno` /
  `renderResumoMes` no topo da tela Aulas (feitas do mês pelo
  `PUB.historico`, marcadas pelos fixos/eventos da grade, saldo) e atalho
  `#cred-page-mes` em Créditos. Só leitura nos dois apps.
  Teste `testar-3-pedidos-browser.cjs` (relógio fixo, no CI).
- **Contraste das letras (versão `2026-10-07-6`, pedido do João):** varredura
  de todas as telas dos dois apps nos dois temas. Corrigido: data das próximas
  aulas e "Precisa falar com o João?" (letra clara em cartão branco), botão
  "Falar com o João", aviso e prioridade da Evolução, torneio vazio e "Aulas
  sem horário" (no Verde clássico ficava letra clara em fundo branco),
  cabeçalho dos dias da agenda do aluno e botão "Registro" da Avaliação na
  Gestão (no Saibro, o "meio ar" deixava fundo cinza). Regras no fim do
  `<style>` do aluno e em `EXTRA`/`EXTRA_ALUNO` do `tema-saibro.py`.
  Verificação de contraste incluída no `testar-3-pedidos-browser.cjs`.
  Na `2026-10-07-7`: etiqueta "vence em…" das Cobranças pendentes (Início
  da Gestão) — `.pend-item span{color:var(--jv-copy-soft)!important}`
  deixava a letra creme sobre a etiqueta creme; agora `.pend-item .venc-tag`
  tem letra escura por urgência. Varreduras de contraste devem abrir as
  seções dobráveis (`.dobra.on`), senão não enxergam essas listas.
  Ficaram como estão (no limite, 4,4:1): botões brancos sobre o saibro
  `#C2582E` (cor da marca).
- Nenhuma migração, nenhuma gravação nova, regras do Firebase intactas.

---

## 2026-10-07 · Revisão das publicações de 04 a 07/10 (PRs #208–#221, feitas pelo Codex)

Revisão só de leitura (Claude Code), comparando `298416f` (fim do PR #207) com
`4b4de8c` (PR #221). Versão publicada nos dois apps: `2026-10-07-3`.
`checar-tudo.sh` 0 falhas e `fumaca.cjs` OK nessa versão. Regras do Firebase
**não mudaram** (nenhum `firebase-regras-*.json` alterado); `APPCHECK_SITE_KEY`
continua vazio.

### O que entrou

**Gestão**
- **Alunos:** lista em **ordem alfabética** (`listaAlfabetica`, f6aa30d) —
  substituiu o agrupamento por dia de aula (opção C, PR #200). Selos de família
  e "PARCIAL"; total pendente pelo saldo exato.
- **Plano família (#210):** responsável paga o total; dependente com
  mensalidade 0, créditos/reposições/agenda próprios. Vincular pede
  confirmação e salva versão antes; nenhum `mover()` no fluxo. Ver
  `PLANO-FAMILIA.md`.
- **Pagamentos (#215):** "Marcar pago" virou **Registrar pagamento**
  (competência, data, forma, valor parcial exato; recusa valor acima do saldo;
  versão salva antes). Aviso de pagamento do aluno abre a mesma janela.
- **Renovar o mês (#218):** segunda renovação no mesmo mês **bloqueada de vez**
  (antes: digitar RENOVAR). Ajuste manual no cadastro tira o aluno do lote até
  o João escolher "Já renovei manualmente" ou "Foi só correção". Ver `PRONTIDAO.md`.
- **Fechamento (#214, #216):** visão por família; total = mensalidade − desconto;
  "Saldos atuais do cadastro"; seletor e fila só com ativos **pendentes/parciais**
  (aluno pago não gera mais fechamento).
- **Caixa:** forma de pagamento e competência nas linhas; recalcula a situação
  ao lançar/editar/apagar; não aceita mensalidade em dependente. Atalhos,
  filtros, busca e faixa do dia (PR #206) intactos.
- **Sincronização (#215, #216):** cada gravação é uma transação que compara
  com a versão lida; se outra sessão gravou antes, abre "Confira as duas
  versões" e para envio, publicação e fila. Painéis `pd-status`/`pd-detalhes`
  em Segurança e dados. `sairEApagar` também exige nada pendente na nuvem.
- **Backup/restauração (#218):** importar valida a estrutura e pede
  confirmação; restaurar aborta se a cópia anterior não gravou; lembrete de
  backup considera a cópia automática ("depois" adia 7 dias).
- **Reservas na Gestão (#219, #221):** confere todas as datas de um fixo (90
  dias); particular exclusivo no horário; grupo 2/3/4; locação e torneio com
  participantes; fila só é consumida depois da agenda gravada na nuvem;
  resposta (confirmado/recusado) vai só ao aluno. O João também não consegue
  mais sobrepor marcações nem reduzir uma turma abaixo dos agendados.
- **Visual:** contraste do Saibro, janelas claras (`pd-`/`pm-`), service worker
  usa a cópia guardada em erro 5xx.

**App do Aluno**
- Cartões **Créditos** e **Reposições** lado a lado no início (#209); aba
  "Créditos e reposições" com saldo, "vencem no fim do mês" e "Agendar reposição".
- Pagamento parcial: mostra Recebido / Falta; Pix, cartão e dinheiro cobram só o que falta.
- Dependente vê "Incluída na família / pagamento por …", sem Pix nem renovação.
- Reservas: entrar em dupla/trio/quarteto, participar de locação/torneio,
  confirmação antes de enviar, releitura da grade online, aviso de recusa.
- Tela **Aulas** (próximas + realizadas dos últimos 60 dias), tema Saibro e
  `mensOculta` seguem como estavam (`fmtMens` só ganhou o caso família).

**Fora dos apps**
- `.github/workflows/monitorar-publicacao.yml`: confere os apps publicados a
  cada 6 h e após cada publicação (HTTP, versão, JS, SW, CSS). Só leitura.
- `validar-pr.yml`: ~11 testes de navegador (Playwright) e emulador do
  Firebase com a regra publicada `etapa3-transicao`, dados fictícios.
- Documentos novos: `PRONTIDAO.md`, `APP-CHECK.md`, `PLANO-FAMILIA.md`;
  `SEGURANCA-P0.md`/`LEIA-ME.md` atualizados; `negocio/instalacao-cliente.md` reescrito.
- Site: calculadora e layout no celular; `privacidade.html` atualizada.
- **Apostila publicada** em `app-exercicios/` (#220; `preparar-pages.py` inclui
  `app-exercicios` em `PUBLICOS`).
- App **Família JK** (#211–#213, #217): aportes, sincronização entre aparelhos
  (`sync-merge.js`), menu, histórico mensal, recuperação de OFX. Só registro.

### Defeitos confirmados (corrigidos no #223, ver entrada acima)
1. **Alarme falso de "CRÉDITOS DUPLICADOS"** — `renovacoesDoMes`
   (`app-gestao.js` ~5217) devolve a marca `ultimaRenovacao` **mais** os
   movimentos "Renovação do mês"; `achadosDoAluno` (~9397) acusa `length>1`.
   Toda renovação normal aparece como duplicada em Conferir números. Só lista,
   não altera valores.
2. **Fila de reservas trava ao pedir e cancelar antes do sync** —
   `syncRequests` (~2484): no mesmo envio entram `reserva_X/processado: true`
   (aceite) e `reserva_X: null` (cancelamento). O SDK recusa caminho que é
   ancestral de outro; a agenda já foi gravada mas a fila não é limpa, o
   par é refeito a cada sync e a vaga fica travada para outros alunos até a
   data passar. Os testes não cobrem (simulam `update` sem essa validação).

### Riscos e decisões para o João
- **Grupo aberto a qualquer aluno:** aluno só de particular pode "Participar
  da aula em grupo"; a presença desconta de `credGrupo`, que fica negativo
  (sem pacote único). Torneio aceita qualquer aluno. Decidir se é desejado.
- **Fixo exige as 13 semanas livres** (aviso antes de enviar desde 08/10, ver entrada): um bloqueio, feriado ou aula avulsa em
  qualquer semana recusa o pedido inteiro. O app do aluno aceita semana "só
  locação" e a Gestão recusa (aluno vê "enviado" e depois "não confirmada").
- **Reposição no menu de reservas** (corrigido em 08/10) usava `EU.repos>0` enquanto os cartões usam
  `reposValidas`: pode oferecer reposição com o cartão mostrando 0.
- **Fechamento enviado ao aluno** mostra mensalidade cheia e total menor sem
  explicar — não escreve "desconto", mas a diferença aparece. Conferir com a
  regra "mensagens ao aluno nunca citam desconto".
- **Relatório "pago no mês"** (`relPagoNoMes`): sem `pagamentosExatos`, conta
  pelo mês do caixa (pagamento de setembro recebido em outubro conta em outubro). Suspeita.
- **Peso da sincronização:** cada gravação lê o banco inteiro duas vezes e
  reenvia a árvore inteira (antes subia só o que mudou). Pode pesar no
  celular com dados móveis. Suspeita, medir.
- **Conflito entre aparelhos:** a única saída é carregar a versão da nuvem;
  não existe "manter a minha". Até resolver, nada sincroniza.
- **Pedido de aparelho não aprovado** não é limpo da fila; com a regra etapa 3
  qualquer login anônimo pode criar `reserva_*` que ninguém apaga. A etapa 4
  resolve.
- **Publicação não exige teste verde:** a `main` exige PR, mas nenhum check
  obrigatório (`required_status_checks` vazio); `pages.yml` roda só
  `checar-tudo.sh`. Um PR vermelho pode ser publicado.
- **Monitor depende do Netlify** (`monitorar-publicacao.cjs`): se a cota
  acabar, fica vermelho a cada 6 h mesmo com o Pages no ar. Não confere
  apostila nem Família JK.
- **CI da academia roda o teste do Família JK** (`validar-pr.yml`): quebra no
  app da família bloqueia PRs da Gestão/Aluno. Esse teste usa o primeiro nome
  real de uma familiar do dono (já presente no app da família antes).
- **Apostila:** o service worker baixa ~9 MB no primeiro acesso (PNGs + PDF).
- Código sem uso: `rotuloDiaAlunos`, `proximaAulaPorAluno`, CSS `.al-grupo-t`,
  `cobrancaDoMes`, `enviarLote`. `checar-tudo.sh` perdeu o bit de execução
  (sempre chamado com `sh`, sem efeito).

### Pendências
- **Pedidos do João de 03/10 (feitos em 07/10, ver entrada acima):** (1) Renovar o mês — nome do
  aluno abre a ficha; (2) Início — Taxa de ocupação e Locações abrem a agenda
  **do mês** (hoje abrem a do dia); (3) App do aluno — resumo do mês na tela
  Aulas (pacote, feitas com datas, agendadas, saldo) e atalho fácil até ela.
- **Dependem do João:** chave pública do App Check + registro no console
  (monitoramento primeiro; ver `APP-CHECK.md`); caixa "Pronto para a regra
  final?" em ✓ e autorização para a etapa 4; repositório público/privado;
  ligar aviso de falha das Actions no GitHub; marcar `validar` como check
  obrigatório na proteção da `main`.

---

## 2026-10-02 · Publicações do Claude Code (PRs #198–#207)

Ficha (botões perigosos, ajustes com desfazer, Cobrar no WhatsApp, "Renovado
em", barra de créditos); aba Alunos por dia de aula (depois trocada pelo #214);
segurança (cópia legada sem valores, "Sair e apagar", `argJs`, 4 correções da
auditoria do aluno/site); prontidão da regra final com convite e "Não usa o
app"; aba Segurança e dados; homenagens 1º/2º do torneio; Caixa nova
(atalhos, receita/despesa com data, desfazer, filtros, busca, faixa do dia);
tema Saibro + bolinha + vidro nos dois apps, gerado por `tema-saibro.py`, com
opção "Verde clássico".


---

## 2026-10-07 · Codex: coordenação com Claude e avaliação das ações por voz

**Estado: documentação; nenhum botão de voz implementado ou publicado.**
Base examinada: `e77844a1d440bf13d51a8d47c990045eebc28558`, versão publicada
**2026-10-07-4**. Consulte `ACOES-POR-VOZ.md` para escopo e evidências.

- #223 do Claude já está publicado: alarme falso de duplicação e conflito de
  caminhos na limpeza da fila corrigidos. A seção anterior “Defeitos
  confirmados (a corrigir)” é uma fotografia histórica anterior ao #223.
- #224 do Claude está aberto, com validar verde no head
  `57f2083c52ab70f35ac80b7ff4b2971f2fcd636d`, versão proposta
  **2026-10-07-5**, aguardando o OK de integração solicitado no corpo do PR.
  A implementação de voz deve considerar essa dependência.
- Publicação da main e monitor 37695062366 verdes: Gestão Pages, Aluno Pages
  e Aluno Netlify identificados como 2026-10-07-4. Não auditamos dados reais.
- AGENTS.md aponta o guia e diário comuns também para Codex, com consulta a
  PRs concorrentes e distinção entre proposta e publicação.
- Proposta: bolinha acima da navegação, painel de voz/texto, prévia e
  confirmação; cancelar uma ocorrência, agendar respeitando capacidade e
  renovar sem duplicar. Sem nova regra de crédito, pagamento ou Firebase.
- Arquivos desta entrega: AGENTS.md, ACOES-POR-VOZ.md e esta entrada do
  diário. Nenhuma alteração nas telas, versões, demo, regras ou dados.
- Verificação documental: regras e funções citadas conferidas na base acima;
  PR #224 e monitor público examinados. Compatibilidade de microfone ainda
  requer teste no aparelho real. CI desta entrega é registrado no próprio PR.

---

## 2026-10-07 · Codex: Aulas do aluno e horários do mês na agenda

**Estado: versão preparada 2026-10-07-6; não publicada.**
João pediu revisão antes de lançar. A integração na main depende dessa
confirmação, depois dos testes. Base: `893ecca78f5752d88193ab6e736825760e07769e`.

- Aulas: cada próxima marcação tem Confirmar presença, Cancelar aula e
  Adicionar ao Google Agenda; acesso pelo cartão do Início, Créditos e Perfil.
  Particular, grupo, Personal e dependente usam o mesmo acesso.
- Cancelamento até 4h antes (inclusive exatamente 4h), com nova conferência
  depois de ler a nuvem; envio deve confirmar na fila antes de mudar o estado
  local. Só a data escolhida é cancelada, preservando o fixo.
  Confirmação de presença continua disponível antes do início da aula.
- Histórico limitado ao mês atual e sem corte de 20/30 aulas. A Gestão
  publica todas as presenças válidas do mês; nenhuma presença ou saldo é
  corrigido/regravado por essa mudança.
- Cartões legíveis nos dois temas e ações com pelo menos 44px de toque.
  Folha nova `aulas-aluno.css`, carregada depois dos temas e guardada no SW.
  Os inputs do gerador Saibro não mudaram; folhas geradas permanecem idênticas.
  Demo regenerada pelo mesmo algoritmo, validado contra a saída anterior.
- Salvar horários do mês: prévia e um arquivo ICS com eventos individuais,
  horário de Curitiba, IDs estáveis, sem dados de outro aluno. Eventos do
  mês, fixos válidos e presenças registradas são deduplicados. Não é
  sincronização automática com Google; alterações/cancelamentos posteriores
  precisam ser atualizados na agenda externa.
- Conferência Google: o Aluno usa autenticação anônima do aparelho e código,
  não vinculação Google nem autorização de Calendar API. O atalho individual
  abre um evento preenchido; o aluno precisa salvar. Importação mensal no
  Google Agenda é feita no computador. Ver `GOOGLE-AGENDA-ALUNO.md`.
- Coordenação: #224 do Claude permanece separado, aguardando a aprovação
  pedida no próprio PR. Seu trecho do Aluno toca os mesmos fluxos/versões.
  Antes de integrá-lo, atualizar a base para preservar as ações desta entrega,
  o histórico mensal e os acessos; não substituir pelo index antigo.
  Os dois ajustes de navegação da Gestão do #224 não foram integrados aqui.
  A versão 2026-10-07-5 do #224 não deve baixar uma versão publicada mais nova.
- Teste novo `testar-aulas-agenda-aluno-browser.cjs`: período, privacidade,
  tipos de aluno, prazo exato/fora do prazo, revalidação, erro/atraso da fila,
  confirmação sem duplicar, ICS mensal, prévia desatualizada e telas nos dois
  temas em 320/390/520/1280px. Resultado e prints serão registrados no PR.

- Pedido adicional do João: pendências do Início, Caixa e conferência usam
  a mesma elegibilidade do fechamento (ativos, pagador, pendente/parcial,
  sem torneio). Status legado `inativo` também fica fora, mesmo com plano
  ou mensalidade mantidos. A lista oferece Registrar pagamento e, no valor
  zero, Marcar como pago. Quitação zero é manual e por competência, com
  versão salva antes, sem receita fictícia, renovação ou mudança de saldos.

- Responsável: Codex. Branch `codex/aulas-aluno-calendario-previa-2026-10-07`,
  PR #226. As 40 verificações específicas de aulas/agenda/quitacão passaram
  no commit `2604ffe43d68f58938cff7899afbd3730bbeb91b`; o teste financeiro
  anterior recebeu seletor explícito do botão de recebimento (a nova opção
  zero compartilha o estilo). Conferência geral final: consultar a CI do
  head no PR. Prévia de fala isolada, sem comandos no app publicado.
  Versão efetivamente publicada continua 2026-10-07-4; esta V6 e #224
  aguardam as confirmações respectivas, sem integração automática.


---

## 2026-10-07 · Codex: revisão solicitada pelo João e integração do trabalho do Claude

**Preparado, não publicado.** PR #226, branch `codex/aulas-aluno-calendario-previa-2026-10-07`.
Base atual conferida: `893ecca78f5752d88193ab6e736825760e07769e` (V4).
Trabalho do Claude preservado: #224, head `57f2083c52ab70f35ac80b7ff4b2971f2fcd636d`.
Esta entrada atualiza a pendência de integração registrada anteriormente.

- Aplicados apenas os trechos ainda ausentes do #224: nome abre ficha na
  renovação e voltar preserva as marcações; cartões de ocupação/locação abrem
  o mês; resumo mensal do aluno. Atalho em Créditos reutilizado, um único ID.
- Resumo reutiliza `historicoAlunoMesAtual` e `aulasAgendadasAluno`: não existe
  uma segunda projeção de reservas. Exclui duplicatas, pedidos pendentes,
  cancelados, exceções e outro mês. Plano e saldo consideram particular + grupo.
- Ações de aulas, prazo de 4h, calendário, histórico mensal, pendências e
  quitação zero do #226 preservados. Nenhum cadastro, saldo ou regra alterado.
- CSS de renovação e sua saída Saibro aproveitados do #224, demo regenerada.
  CSS de resumo fica na folha existente de Aulas, mantendo os inputs do
  gerador do Aluno intactos. Versão proposta continua V6, nunca retrocede a V5.
- Teste original dos 3 pedidos reaproveitado, sem criar outro equivalente.
  Teste de aulas agora verifica também a contagem única e saldo de grupo.
  CI e capturas devem estar aprovados no head final antes de publicar.
- O commit de integração inclui o head do #224 como segundo pai, para que
  a futura integração do #226 reconheça esse trabalho sem publicar V5 à parte.
  Não fazer merge separado do #224 nem reintroduzir seus arquivos antigos.
- App Check segue com chave pública vazia; configuração externa pendente em
  `APP-CHECK.md`. Fala é apenas prévia visual; microfone/comandos não ativados.
  Publicação aguarda a confirmação do João, conforme pedido anterior.


---

## 2026-10-07 · Codex: incluir também o contraste mais recente do Claude

**Preparado, não publicado.** A conferência final encontrou dois novos commits no
#224 durante os testes: `c60ebe05ba8ae9855684e3fb23b713f9fe82b734` e
`36fe0780db2172332cb9146cbfeceeae94feb04b`. Incorporados no #226 com o último head
como segundo pai; preservados fonte, gerador de tema e testes do Claude.

- Incluídas as correções novas de Evolução, contato, estados vazios, cabeçalho
  da agenda, botão Registro e etiquetas de vencimento. A folha de Aulas mantém
  os cartões escuros e as ações completas, com contraste medido pelo mesmo teste.
- Tema do Aluno gerado a partir do mesmo estilo do Claude sem as regras de
  resumo, que estão na folha externa de Aulas. A equivalência do tema anterior
  foi conferida; `tema-saibro.py --checar` valida a saída desta integração.
- Versão consolidada agora **2026-10-07-8**, superior às propostas V6/V7,
  com os cinco carimbos, reservas offline e demo atualizados juntos.
- A CI e as capturas do novo head substituem a aprovação do head V6 anterior.
  Publicação continua dependendo do OK de João; App Check e fala permanecem
  nas condições descritas na revisão. Não publicar #224 separadamente.


---

## 2026-10-08 · Codex: publicação do complemento autorizada pelo João

João autorizou conferir o que já estava no ar e publicar somente o restante.
O #224 já foi integrado em `5bf600d4e9a0bbc8d99e5a11bbd18a76cd41a4b2`.
Monitor 37705940943 confirmou V7 em Gestão Pages, Aluno Pages e Aluno Netlify,
e arquivos do site acessíveis. Todas as correções do Claude foram preservadas.

- O #226 é atualizado sobre essa main, resolvendo a sobreposição de versões
  com o conteúdo consolidado já validado em `71d4ddd4945519ea3d13054e75a79e3eebbf2543`.
  Nenhuma implementação do Claude é repetida; o diff passa a ser só o complemento.
- Versão proposta V8: ações de aulas, histórico mensal, calendário e pendências.
  A autorização anterior pendente foi atendida. Validar novamente o novo head
  antes do merge e verificar o monitor após a publicação; evidências no #226.
- Sem alterações de dados reais ou regras. App Check depende da configuração
  externa; fala continua protótipo visual isolado.


---

## 2026-10-20 · Claude: Família JK — contas ligadas à Casa, privacidade, conexão e leitura

**Pedido do João, explícito, para o `app-familia/`** (o CLAUDE.md diz "não mexer";
estas mudanças foram pedidas por ele nesta sessão).

- **#253 (já publicado):** conta pessoal ligada a uma conta da Casa ("Também na
  Casa": Copel → Luz). Mesma conta nas duas abas, um valor e um pago só (guardados
  na Casa); total do mês, painel, gráfico e vencimentos contam uma vez. Sugestão
  por nome/apelido de concessionária. Agora: ao ligar, vale o valor da aba de quem
  paga; a caixa de sugestão fica acima da barra de ações da tabela.
- **Privacidade:** saiu do código o retrato real da carteira de 01/10
  (`SNAPSHOT_JOAO_20261001`, que era gravado até em aparelho novo). Os dados de
  exemplo (contas, carros, seguros, carteira) viraram genéricos — os reais vêm da
  nuvem/backup. Comentários sem CNPJ, empresas ou pessoas reais. Novo
  `ferramentas/checar-privacidade-familia.py` no `checar-tudo.sh` (8a): barra
  CPF/CNPJ que não seja de exemplo, `const SNAPSHOT_…` e link real de nuvem.
  Mantidos iguais os meses/aportes/ano de exemplo dos investimentos (usados para
  reconhecer e apagar exemplo). O histórico do Git continua com os valores antigos.
- **Conexão:** sem ETag visível ao navegador o envio travava sempre ("a nuvem
  não informou a versão"); agora relê a nuvem e envia sem `if-match` quando ela
  está igual à conhecida. Erros em português ("Sem internet…", "A nuvem demorou…",
  "recusou o acesso…") no lugar de "Failed to fetch"/"aborted"/"Erro 401". Sem
  rede não insiste a cada 15 s; ao voltar a conexão busca e envia sozinho.
- **Leitura:** linhas "fora da soma" da importação e "não usar" da foto deixaram
  de ter opacidade 45% (contraste 2,7:1). Fontes Inter/Fraunces/IBM Plex Mono
  (não carregadas desde que o Google Fonts saiu) caíam em serifa/monoespaçada:
  trocadas pela fonte do sistema. "×" do aviso de backup não cobre mais o texto.
- Testes: `testar-sincronizacao-familiajk.cjs` verde; testes próprios de nuvem
  simulada (11), contas ligadas (14) e contraste de estados/janelas, todos com
  dados fictícios. Regras do Firebase não foram tocadas.
- **Risco antigo corrigido (já existia no ar):** aparelho novo, só com exemplo,
  ao ligar a nuvem juntava os exemplos aos dados reais e enviava tudo (Aluguel e
  Luz duplicados, contas inventadas; na versão anterior, também o retrato da
  carteira). Agora a base nova nasce com `_soExemplo` (não sincroniza) e, sem
  nada digitado, ADOTA a nuvem sem enviar (exemplos ficam em Versões guardadas).
  Digitar/escolher qualquer coisa fora dos campos `cl-*` tira a marca e o
  comportamento volta ao de antes (junta ou pede conferência).
- Lista que falta numa base que já existe (backup antigo) entra vazia, não com
  exemplo. Conferido: a base atual da família (com a marca do retrato) migra de
  forma idêntica na versão anterior e na nova.
- **Para o João decidir:** sem login, quem tiver o link da nuvem lê e altera os
  dados da família (o app já avisa). Exigir login muda a regra do banco da
  família — só com autorização.


---

## 2026-10-20 · Claude: decisões do João anotadas (só documentação)

- `CLAUDE.md`: a regra "`app-familia/`: não mexer" virou "só mexer quando o João
  pedir explicitamente" (ele pediu as mudanças do #253 e #254), com a lembrança de
  que nada real entra no código.
- **Família JK continua sem login, só com o link.** Login com Google só se fosse
  rápido e sem mexer no Firebase nem criar contas; como exige ligar o provedor,
  autorizar o domínio e mudar a regra do banco, fica o link. Regra do banco da
  família não foi e não deve ser tocada por isso. Nenhuma mudança no app.


---

## 2026-10-22 · Claude: Família JK — assistente por voz (pedido do João)

**Pedido explícito do João para o `app-familia/`:** "botão de fala igual ao da
JV Gestão para fazer lançamentos, perguntas, extratos ou conferir valores".

- Novo `app-familia/assistente-voz.js` + `assistente-voz.css` (prefixo `jk-voz-`):
  bolinha dourada arrastável (posição em `jk-voz-posicao`, só no aparelho),
  saudação falada, escuta, conversa na tela e voz masculina — o mesmo jeito do
  `acoes-voz.js` da Gestão, sem compartilhar código nem chaves com ela.
- Lançar ("gastei 80 de farmácia", "recebi 300 da aula"): usa o interpretador do
  "Lançar falando" e mostra prévia editável; **só grava em "Confirmar e salvar"**.
  A gravação foi separada em `gravarLancamentoFalado()`, usada pelas duas telas
  (mesmo comportamento: não duplica; entrada também em Recebidos).
- Perguntas e conferência, só leitura, com as mesmas contas das abas: falta
  pagar, vencimentos da semana, contas do mês, já pago, sobra, gastos por
  categoria/termo/pessoa/período, entradas, investido (total/nacional/global/
  Binance), aportes, fatura, valor de uma conta (Copel = Luz pelos apelidos).
- Extrato: "importar extrato" mostra os botões de arquivo, foto e colar texto
  (o seletor de arquivo exige o toque da pessoa).
- Privacidade: áudio, texto e conversa não são guardados; somem ao fechar.
- Testes (dados fictícios): assistente 21 casos (inclui não gravar sem
  confirmar, cancelar, não duplicar, arrastar, nada guardado), com fala e
  microfone do navegador ligados, contraste do painel; sincronização do CI,
  nuvem simulada, contas ligadas, aparelho novo; base da família migra idêntica
  à versão anterior. Nenhuma regra do Firebase, app da academia ou dado real.


---

## 2026-10-23 · Claude: Família JK — assistente cumprimenta pelo nome e responde falando (pedido do João)

**Pedido explícito do João para o `app-familia/`:** "fala bom dia, boa tarde, boa
noite conforme o horário, com o nome de quem está mexendo (eu ou minha esposa),
pergunta como posso te ajudar, responde 'sim senhor, só um momento' e responde
por áudio".

- Saudação pelo relógio do aparelho: 5h–11h59 "Bom dia", 12h–17h59 "Boa tarde",
  resto "Boa noite", + nome + "Como posso te ajudar?".
- Quem usa o celular: perguntado uma vez (João ou Kassiana), guardado só no
  aparelho (`jk-voz-quem`, não vai para a nuvem); botão "Quem usa este celular ·
  trocar" no painel. Nome vem de `pesNome` (primeiro nome).
- Depois de cada pedido: "Sim, senhor/senhora, só um momento." e então a
  resposta na tela e falada (se "Responder por voz" estiver ligado).
- Correção: parar o microfone (Enviar enquanto ouvia) trocava o aviso por
  "Não ouvi nada"; `parar()` agora solta os eventos antes de parar.
- Testes (dados fictícios): saudação 16 casos (manhã/tarde/noite, João/Kassiana,
  trocar, sem nome), corrida do microfone, assistente 21, nuvem, contas ligadas,
  aparelho novo, sincronização do CI; base da família idêntica à anterior.
  Nenhuma regra do Firebase, app da academia ou dado real.


---

## 2026-10-23 · Claude: Família JK — voz feminina para a Kassiana (pedido do João)

**Pedido explícito do João para o `app-familia/`:** "voz feminina para a Kassiana
e masculina para mim".

- `assistente-voz.js`: `voz()` escolhe pela pessoa do celular (`jk-voz-quem`):
  Kassiana → `vozFeminina()` (Luciana, Francisca, Fernanda… ou a voz do Google),
  João ou ninguém escolhido → a masculina de antes, sem mudança.
- Se o aparelho só tem uma voz em português (Android costuma ter só a do Google),
  as duas pessoas usam essa, com tom mais grave para o João.
- Testes (vozes fictícias de Windows, iPhone, Android, sem português e sem voz;
  trocar quem usa): 19 casos; saudação, assistente, nuvem, contas ligadas,
  aparelho novo, sincronização do CI; base da família idêntica à anterior.

---

## 2026-12-28 · Snoop: sincronização automática da Gestão (candidato à publicação)

Base main f48225a; branch snoop/sincronizacao-automatica-20261228.
A última base confirmada passa a ficar guardada no próprio aparelho. Ao reconectar,
o app compara alterações com essa base, guarda ambas as versões e conserva as
alterações independentes (por exemplo, inativação e presença de outro aluno).
Carimbo sozinho não substitui conteúdo. Operações financeiras/agenda concorrentes
ou dados sem origem segura ficam protegidos; aviso no selo, sem janela repetitiva.
Não altera saldos por cálculo nem regras Firebase. Recuperação explícita continua
disponível. Testes sintéticos específicos e CI obrigatório antes de publicar.
Versão publicada: pendente de validação e integração.

## 2026-12-29 · Snoop: cadastro fiscal protegido e exportação contábil (proposta)
Base main 9013c769; branch snoop/financeiro-fiscal-20261229. Cadastro e
atualização do app aluno com CPF do pagador (responsável no caso de menor),
CEP, endereço e nascimento, telefone, nome completo e e-mail. O pedido
fiscal é privado e o professor revisa na Gestão. O relatório por mês ou
todos os períodos inclui lançamentos efetivos do Caixa, datas/competências
em colunas separadas, entradas/saídas, totais e lacunas cadastrais. A
ficha fiscal atual não prova o dado histórico; conferir antes de enviar.
Cadastro fiscal não é publicado, nem gravado em DB, backup, voz ou cache.
Regras candidatas em firebase-regras-fiscal-proposta.json. **Implantar
somente em ordem: verificar regra corrente e backups, instalar regras
privadas após autorização, comprovar negativas anônimo/aluno A/B e positivas
admin, publicar app, testar aparelho real.** Falha de regra interrompe
gravação sem fallback; alunos legados continuam usando app. Sem envio externo.
Testes sintéticos e emulador local passaram; revisão do navegador e CI
pendentes. Nenhum dado real, regra em produção ou deploy alterado.
Ativação por fiscal_capacidade_v1 (booleano administrativo, padrão ausente/falso):
campos privados ficam ocultos; nem aluno autenticado nem administrador gravam
fiscal enquanto falso. Habilitar somente depois de verificação das regras
efetivas. Exportação contábil funciona sem o canal (lacunas sinalizadas).
OFX não é oferecido: Caixa não comprova extrato bancário.
