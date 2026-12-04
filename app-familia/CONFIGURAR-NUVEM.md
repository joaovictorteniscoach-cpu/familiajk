# Nuvem da Família JK

O app funciona localmente sem login. Para sincronizar, cada pessoa entra com a própria conta. O endereço do banco e a chave Web API são configurações do projeto, não permissões. **O Firebase é que precisa impedir acesso sem login ou por outras contas.** Esta mudança de código não altera as regras do banco, não migra dados e não revoga links já enviados.

## Antes de migrar ou publicar

1. Faça e confira um backup JSON de cada aparelho e, se existir, uma exportação da base remota. Guarde os arquivos em local privado: os dados financeiros do backup não são criptografados pelo app.
2. No projeto Firebase exclusivo da família, habilite Authentication por e-mail/senha. Crie duas contas separadas e anote os dois UIDs. Não compartilhe senhas, tokens ou chaves privadas.
3. Adapte `firebase-rules.exemplo.json` para o caminho usado no banco, substituindo os dois UIDs. Sem regra ampla em caminhos superiores: uma permissão concedida no nível superior não pode ser revogada no filho. Não substitua regras de outros sistemas nem publique esse modelo sem conferir os UIDs e o caminho. Preserve o acesso à base anterior apenas para a migração autorizada.
4. Em ambiente isolado, valide os dois logins, o bloqueio para usuário sem login e para terceiro, e se o navegador recebe o cabeçalho ETag no GET do Firebase. Teste também uma reconexão, alterações distintas, conflito no mesmo registro e logout. Só faça a troca se os dois aparelhos sincronizarem e os backups estiverem verificados.
5. Remova o acesso legado somente depois de verificar a cópia migrada e o acesso dos dois. Se foi compartilhado um link antigo com uma cópia embutida, a atualização não apaga essa cópia da conversa: não o reenvie.

## Usar

Na tela **Nuvem**, insira a Web API Key e o endereço HTTPS do Firebase, por exemplo `https://SEU-PROJETO-default-rtdb.firebaseio.com/familias/jk/dados.json`. A sessão da nuvem só fica na memória da página: ao fechá-la ou recarregá-la, entre outra vez.

- **Enviar agora:** protegemos cada gravação com a versão fornecida pelo Firebase (ETag). Sem essa versão, o app guarda as alterações no aparelho e não envia.
- **Buscar agora:** baixa a versão atual. Alterações independentes podem ser unidas; alterações incompatíveis pedem revisão.
- **Enviar este aparelho / Usar a nuvem:** confirme a versão desejada. Se a nuvem mudar durante a revisão, confira a nova versão antes de substituir. As versões podem ser exportadas para conferência.
- **Compartilhar link do app:** não inclui lançamentos ou configuração. Use o backup privado se a intenção for guardar uma cópia fora do aparelho. Importar um backup não deve ser confundido com restaurar a configuração da nuvem.

Documentação oficial: [gravações condicionais](https://firebase.google.com/docs/database/rest/save-data?hl=pt-br), [autenticação REST](https://firebase.google.com/docs/reference/rest/auth), [regras do Realtime Database](https://firebase.google.com/docs/database/security/rules-conditions).
