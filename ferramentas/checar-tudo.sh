#!/bin/sh
set -u
cd "$(dirname "$0")/.." || exit 1
APPS="app-aluno/index.html app-gestao/index.html site/index.html app-exercicios/index.html"
falhou=0
echo "### 1. Sintaxe dos scripts (erro aqui quebra o app inteiro)"
for f in $APPS; do node ferramentas/checar-sintaxe.js "$f" || falhou=1; done
echo; echo "### 2. Funcoes chamadas que nao existem no arquivo"
python3 ferramentas/checar-funcoes.py $APPS || falhou=1
echo; echo "### 3. Ids de elemento procurados que nao existem"
python3 ferramentas/checar-ids.py $APPS
echo; echo "### 4. Colisao de nome de classe no CSS (conferir a olho)"
python3 ferramentas/checar-css.py app-aluno/index.html app-gestao/index.html app-exercicios/index.html
echo; echo "### 5. Regressao do arquivo etapa 3 (nao consulta o Firebase publicado)"
python3 ferramentas/checar-regras.py ferramentas/firebase-regras-etapa3.json || falhou=1
echo; echo "### 6. Regressao do arquivo P0 — transicao (validacao local)"
python3 ferramentas/checar-regras.py ferramentas/firebase-regras-etapa3-transicao.json || falhou=1
echo; echo "### 7. Regressao do arquivo P0 — final (nao autoriza publicacao)"
python3 ferramentas/checar-regras.py ferramentas/firebase-regras-etapa4-estrita.json || falhou=1
echo; echo "### 8. Segurança P0: identidade, privacidade e modularizacao"
python3 ferramentas/checar-seguranca-p0.py || falhou=1
echo; echo "### 8a. Privacidade do Família JK (código público)"
python3 ferramentas/checar-privacidade-familia.py || falhou=1
echo; echo "### 8b. Banco de exercicios e a tela que le dele"
node ferramentas/checar-exercicios.js || falhou=1
echo; echo "### 9. Carimbo de versao dos apps"
python3 ferramentas/checar-versao.py || falhou=1
echo; echo "### 10. Estrutura do redesign premium"
python3 ferramentas/checar-design-premium.py || falhou=1
echo; echo "### 11. Regressões funcionais do redesign e isolamento PWA"
node ferramentas/checar-premium-runtime.js || falhou=1
node ferramentas/checar-familia-runtime.js || falhou=1
node ferramentas/testar-microfone-familia.cjs || falhou=1
node ferramentas/checar-site-runtime.js || falhou=1
echo; echo "### 12. Tema Saibro gerado a partir do estilo atual"
python3 ferramentas/tema-saibro.py --checar || falhou=1
echo
if [ "$falhou" -eq 0 ]; then
  echo "Sintaxe, regras, segurança P0, versão e redesign premium OK. Leia os avisos dos itens 2 a 4 antes de publicar."
else
  echo "ERRO — nao publique antes de corrigir."
  exit 1
fi
