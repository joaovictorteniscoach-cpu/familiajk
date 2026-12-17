# Voz do João no assistente do aluno

Pedido do João em 16 e 17/12/2026: as respostas do assistente do app do aluno na
voz dele. A Gestão continua com a voz do celular, por escolha dele.

## Como funciona
- **ElevenLabs** (serviço pago) faz uma cópia da voz do João a partir de uma
  gravação de uns 2 minutos e transforma texto em áudio com essa voz.
- **Servidor da voz** (`servidor-voz/`, Cloudflare Workers, plano grátis): guarda
  a chave paga da ElevenLabs (o código dos apps é público, a chave não pode ir
  nele). Ele:
  - só atende aparelho de aluno **aprovado** pelo João (pergunta ao Firebase, com
    o login do aparelho, se `aluno_vinculos/<uid>/ativo` é verdadeiro);
  - limita os áudios novos por dia: 40 por aluno e 300 na academia
    (`servidor-voz/wrangler.toml`);
  - guarda as frases que se repetem ("Bom dia, Ana! Como posso te ajudar?…"):
    a repetida sai guardada, sem gastar crédito;
  - não guarda registro das perguntas nem do login.
- **App do aluno** (`app-aluno/lib/voz-aluno.js`, bloco "Voz do João"):
  - com `VOZ_PROFESSOR_URL` preenchido no `app-aluno/index.html`, a primeira
    opção de "Voz deste celular" vira **"Voz do João"** e as respostas tocam na
    voz dele;
  - o aluno que escolher uma voz do celular não envia nada para fora;
  - qualquer falha (sem internet, servidor fora, crédito acabou, limite do dia,
    mais de 5 segundos de espera) volta **na hora** para a voz do celular.
- **Privacidade:** o texto da resposta (não a voz do aluno) vai para a ElevenLabs.
  Isso foi acrescentado na Política de Privacidade (app do aluno e site). O
  histórico da ElevenLabs guarda as frases geradas; dá para apagar lá, em
  "History". Guardar nada (zero retenção) só existe no plano empresarial.

## Custo (dezembro de 2026; confira no site antes de assinar)
- **ElevenLabs Starter:** cerca de US$ 6 por mês, 30 mil créditos e cópia de
  voz instantânea. O modelo usado (`eleven_flash_v2_5`) gasta cerca de metade
  dos créditos por letra que os outros modelos.
- Uma resposta tem em média 100 a 150 letras. Frase repetida não gasta.
- No Starter, quando o crédito do mês acaba, a ElevenLabs para de gerar: não
  cobra a mais. O app volta para a voz do celular até o mês virar.
- Se os alunos usarem muito, o plano seguinte (Creator, ~US$ 22) tem mais créditos.
- Cloudflare: grátis (o mesmo plano do servidor de avisos).

## Passo a passo do João (pelo celular, no navegador)
Tenha uma nota aberta para colar os códigos; apague a nota no fim.

**A. Conta e assinatura**
1. Abra **elevenlabs.io**, toque em **Sign up** e crie a conta (pode ser com o Google).
2. Em **Subscription** (ou "Upgrade"), assine o **Starter**. Se oferecerem a
   cobrança "usage-based" (cobrar além do plano), deixe **desligada**.

**B. Gravar a voz (uns 2 minutos)**
1. Lugar silencioso, sem música, sem eco (quarto com cortina é melhor que
   banheiro ou quadra). Celular a um palmo da boca.
2. Leia o texto do fim desta página **do jeito que você fala com os alunos**:
   tranquilo, sorrindo, no seu ritmo. Pode errar e seguir em frente.
3. Grave no próprio site (passo C) ou no app **Gravador** do iPhone e envie o
   arquivo.

**C. Criar a voz**
1. No site: **Voices** → **Add a new voice** (ou "Create a voice") →
   **Instant Voice Clone**.
2. Grave ou envie o áudio. Nome da voz: `Joao Academia`.
3. Marque a caixa que confirma que a voz é sua e salve.
4. Abra a voz criada e copie o **Voice ID** (um código de letras e números).
   Cole na nota.

**D. Chave com limite**
1. No site: menu da conta → **API Keys** (ou "Developers" → "API Keys") →
   **Create API Key**.
2. Nome: `servidor-voz-academia`.
3. Em permissões, deixe só **Text to Speech** ligado (o resto desligado).
4. Em limite de créditos (credit limit / quota), ponha **25000** por mês.
5. Crie e **copie a chave** (ela só aparece uma vez). Cole na nota.

**E. Guardar no GitHub (nunca mande a chave pelo chat)**
1. Abra **github.com/joaovictorteniscoach-cpu/familiajk** → **Settings** →
   **Secrets and variables** → **Actions** → **New repository secret**.
2. Crie dois segredos:
   - Nome `VOZ_ELEVENLABS_CHAVE` → cole a chave do passo D.
   - Nome `VOZ_ELEVENLABS_ID` → cole o Voice ID do passo C.
3. Os segredos `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` já existem (são os
   do servidor de avisos). Não precisa mexer.

**F. Ligar o servidor e ouvir a amostra**
1. No GitHub: **Actions** → **Servidor da voz do João (Cloudflare)** →
   **Run workflow** → **Run workflow**.
2. Se aparecer "a conta da Cloudflare ainda não tem endereço workers.dev", entre
   em **dash.cloudflare.com** → **Workers e Pages** uma vez e rode de novo.
3. Quando ficar verde, avise o Claude. Ele baixa a amostra (some em 1 dia),
   te manda para ouvir e, com o seu OK, preenche `VOZ_PROFESSOR_URL` no app do
   aluno e publica.
4. Apague a nota com os códigos.

## Desligar
- **Rápido, sem publicar nada:** na ElevenLabs, desative ou apague a chave
  `servidor-voz-academia`. O app volta na hora para a voz do celular.
- **De vez:** esvaziar `VOZ_PROFESSOR_URL` no `app-aluno/index.html` e publicar.

## Ajustes (no `servidor-voz/wrangler.toml`, publicam sozinhos ao entrar no main)
- `POR_ALUNO_DIA` / `TOTAL_DIA`: limites de áudios novos por dia.
- `MODELO`: `eleven_flash_v2_5` (rápido, metade do gasto) ou
  `eleven_multilingual_v2` (mais parecido, dobro do gasto, um pouco mais lento).
- `ESTABILIDADE` (0 a 1): maior = voz mais constante, menor = mais expressiva.
- `SEMELHANCA` (0 a 1): quanto o áudio se prende ao timbre da gravação.

## Riscos (conhecidos e aceitos)
- Um aluno aprovado com conhecimento técnico poderia mandar ao servidor uma frase
  que o app não diria e ouvir na voz do João. Ficam o limite por dia, o texto
  curto (até 600 letras) e a exigência de aparelho aprovado. A voz do João já é
  pública em vídeos e áudios; o servidor não aumenta muito esse risco, mas não
  zera.
- No iPhone, depois de usar o microfone do app, o som pode sair mais baixo (pelo
  alto-falante de ligação). Se acontecer, o aluno pode escolher uma voz do celular.
  Precisa ser conferido no aparelho real.

## Testes
- `node ferramentas/testar-servidor-voz.mjs`: o servidor, sem rede (login,
  aprovação, limites, frases guardadas, falta de crédito, CORS).
- `node ferramentas/testar-voz-do-joao-browser.cjs`: o app do aluno com o
  servidor simulado (desligado = igual a antes, voz do celular escolhida não
  envia, falha e demora voltam para a voz do celular).

## Texto para gravar (uns 2 minutos)
> Oi! Aqui é o João, da academia de tênis. Bom dia, boa tarde, boa noite: que bom
> que você veio treinar hoje.
>
> Sua próxima aula é amanhã, quarta-feira, dia 21 de outubro, às oito e meia da
> manhã. Depois, tem aula na sexta, às sete da noite. Se não puder vir, cancele
> pelo app até quatro horas antes, tá bom?
>
> Você tem três créditos e duas aulas para repor. A mensalidade é de seiscentos e
> quarenta reais e vence no dia dez. O pagamento pode ser por Pix ou cartão, pela
> tela de pagamento do próprio app.
>
> Os horários livres amanhã são: sete, nove, dez e onze horas da manhã, e cinco,
> seis e sete horas da tarde. Toque em um deles para agendar.
>
> No torneio, vitória vale três pontos, derrota vale um, e quem não comparece fica
> com zero. Você está em segundo lugar no grupo A, com nove pontos. Parabéns, foi
> uma ótima etapa!
>
> Hoje a gente vai trabalhar o saque e a devolução. Lembra: joelho flexionado,
> olho na bola e raquete preparada cedo. Respira, relaxa o braço e acompanha o
> movimento até o fim. Isso! Muito bem. Agora mais uma vez, com calma.
>
> Choveu? Se a aula for cancelada por causa da chuva, o app avisa e você não perde
> o crédito. Qualquer dúvida, é só me chamar no WhatsApp. Um abraço e até a próxima
> aula!
