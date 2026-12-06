# Como publicar o portal do casamento

Este guia é para o Alisson. Eu (Claude) **não criei** o projeto no Firebase, **não publiquei** nada e
**não preenchi** nenhuma chave: tudo isso fica com você. Siga na ordem.

> Tudo aqui cabe no plano gratuito (Spark) do Firebase. Não use Cloud Functions.

## 1. Criar o projeto no Firebase

1. Entre em <https://console.firebase.google.com> com a conta que será a dona do projeto.
2. **Adicionar projeto** → dê um nome (ex.: `casamento-alisson-thais`). Pode desligar o Google Analytics.
3. No projeto: **Compilação → Firestore Database → Criar banco de dados**. Escolha o modo **produção** e a
   região `southamerica-east1` (São Paulo).
4. Em **Configurações do projeto → Seus apps**, adicione um app **Web** (`</>`). Anote os 4 valores:
   `apiKey`, `authDomain`, `projectId`, `appId`. (São públicos por natureza; quem protege os dados são as regras.)

## 2. Ativar o login dos noivos

1. **Compilação → Authentication → Começar → Método de login → Google → Ativar**.
2. Em **Authentication → Configurações → Domínios autorizados**, adicione o domínio onde o portal ficará
   (ex.: `casamento.easolutions.com.br`). Remova os que você não for usar.

## 3. Autorizar quem entra no painel

O primeiro acesso é criado à mão (depois os noivos podem cadastrar os outros pelo painel):

1. **Firestore → Iniciar coleção** → ID da coleção: `autorizados`.
2. ID do documento: **o seu e-mail Google, tudo em minúsculas** (ex.: `alisson@gmail.com`).
3. Campo `papel`, tipo texto, valor `noivo`.
4. Repita para a Thais. Para a portaria, use o e-mail de quem vai ler os QR Codes com `papel` = `portaria`.

> Se o e-mail for gravado com letra maiúscula, o acesso não funciona.

## 4. Publicar as regras de segurança

As regras estão em `firestore.rules`. No terminal, dentro da pasta do projeto (o primeiro comando instala as
ferramentas na versão certa):

```powershell
npm ci
npx firebase login
npx firebase deploy --only firestore:rules --project SEU-ID-DO-PROJETO
```

Teste logo depois: sem estar logado, tentar listar `familias` tem de ser **negado**.

## 5. Preencher as chaves (só no seu computador)

Copie `.env.example` para `.env.local` e preencha os 4 valores do passo 1. O arquivo `.env.local`
**nunca** vai para o repositório (já está no `.gitignore`).

## 6. Conferir antes de gerar o site

```powershell
npm run verificar
```

`npm run verificar` roda todos os testes com o emulador do Firebase (precisa do Java 21 ou mais novo) e o build.
Os testes da ferramenta da planilha rodam à parte: `python -m pytest tests/ferramentas`.

## 7. Gerar e copiar o site

```powershell
npm run build
```

Copie **o conteúdo** da pasta `dist/` (não a pasta em si) para a raiz do endereço do portal, no servidor da
EASolutions. **Não apague os arquivos antigos de `assets/` na hora de publicar**: abas abertas na versão velha
ainda pedem esses arquivos até recarregarem. O endereço precisa ter **HTTPS**: sem ele a câmera da portaria e a instalação no celular não funcionam.

Peça ao servidor (ou no painel de hospedagem):

- `Cache-Control: no-cache` para `index.html` e `sw.js`; os arquivos em `assets/` podem ter cache longo.
- `Referrer-Policy: no-referrer` e `X-Content-Type-Options: nosniff`.
- `Permissions-Policy: camera=(self)`.
- Se usar `Content-Security-Policy`: `default-src 'self'`; `img-src 'self' data:`; `connect-src` com
  `https://*.googleapis.com https://*.firebaseio.com wss:`; `frame-src` com o `authDomain`; e liberar
  `fonts.googleapis.com` / `fonts.gstatic.com` (ou hospedar as fontes no próprio site).

## 8. Primeira importação (com a planilha)

1. **Feche o Excel.** Rode a preparação da planilha (cria os códigos `C0001`, `F001`… e a coluna Idade):
   ```powershell
   python ferramentas/preparar_planilha.py "caminho\Casamento Alisson e Thais.xlsx" "caminho\saida.xlsx"
   ```
   Ela grava num arquivo novo; confira e só então substitua a planilha de verdade.
2. Abra `https://SEU-ENDERECO/#/painel` e entre com o Google.
3. **Importar** → escolha o arquivo → leia a prévia → **Confirmar importação**. Isso cria famílias, pessoas,
   telefones (área privada) e os dados do evento.
4. **Evento**: escreva a mensagem, escolha a foto, a chave Pix e a data limite.
5. **Pix**: use uma **chave aleatória**. A configuração pública é legível por qualquer pessoa; se a chave for
   CPF, telefone ou e-mail, ela fica visível no site.

## 9. Antes de mandar os links

- [ ] Regras publicadas e testadas (listar `familias` sem login é negado).
- [ ] Site em HTTPS.
- [ ] Abrir um link de convidado de teste e ver "Este link não é válido" num link errado.
- [ ] Nenhum link ou token aparece no console do navegador (DevTools, aba Console).
- [ ] Data limite definida.
- [ ] Chave Pix aleatória.
- [ ] Domínios autorizados conferidos.
- [ ] Lista impressa da portaria gerada (Portaria → "Imprimir lista da portaria", como noivo).

Os links são enviados em **Convidados → Enviar por WhatsApp**, um toque por família.

## 10. Teste com dois celulares (antes da festa)

1. Instale o app pelo botão **Instalar aplicativo** (Android e computador, na página inicial e na confirmação). No
   iPhone a página mostra a dica: Compartilhar → "Adicionar à Tela de Início".
2. Abra um link de convidado, confirme presença e veja o QR Code em "Ingresso da festa".
3. Em **dois** aparelhos da portaria, leia o **mesmo** QR ao mesmo tempo: o total que entrou nunca pode passar
   do confirmado.
4. Repita em modo avião: a portaria mostra "Sem internet: use a lista impressa".
5. No iPhone, abra o app instalado: como ele não enxerga o que o Safari guardou, aparece o campo **Link do seu
   convite**. Cole a mensagem ou o link do WhatsApp e confira que o convite abre; da próxima vez aparece
   "Abrir meu convite".
6. Segure o ícone do app no Android: os atalhos **Painel** e **Portaria** abrem direto nessas telas.

## Login dos noivos ou da portaria num iPhone com o app instalado (só se precisar)

Hoje os noivos usam Android, onde a janela de login do Google funciona. No app instalado do iPhone o login vai
por redirecionamento, e o Safari só o completa se o login vier do próprio domínio do site. O `vercel.json` já serve
`/__/auth` pelo domínio; falta ligar:

1. No [Google Cloud Console](https://console.cloud.google.com/apis/credentials?project=casamento-991cf), no cliente
   OAuth "Web client (auto created by Google Service)", adicione o URI de redirecionamento
   `https://casamento-alisson-thais.vercel.app/__/auth/handler`.
2. Só depois, na Vercel, troque `VITE_FIREBASE_AUTH_DOMAIN` para `casamento-alisson-thais.vercel.app` e publique de
   novo. Na ordem inversa, o login para de funcionar em todos os aparelhos.

Pelo Safari, sem instalar o app, o painel funciona sem esses passos.

## Publicar na Play Store (opcional)

O portal continua sendo o mesmo site; a Play Store só distribui um "atalho oficial" (Trusted Web Activity) que
abre o site em tela cheia pelo Chrome. Login Google, câmera e download da planilha funcionam como no navegador.

1. Publique a versão atual na Vercel (`npx vercel --prod`) e abra <https://casamento-alisson-thais.vercel.app>
   uma vez no Chrome para conferir. Se trocar para um domínio próprio, gere o pacote já com ele: o app fica
   preso ao domínio escolhido aqui.
2. Entre em <https://www.pwabuilder.com>, cole o endereço do portal e escolha **Package for stores → Android**.
   Use um ID de pacote seu (ex.: `br.com.easolutions.casamento`). Guarde **o arquivo de assinatura e as senhas**
   que ele gerar: sem eles não dá para publicar atualizações.
3. O pacote traz um `assetlinks.json`. Copie-o para `public/.well-known/assetlinks.json` e publique de novo com
   `npx vercel --prod`. Confira em `https://casamento-alisson-thais.vercel.app/.well-known/assetlinks.json`.
   Sem esse arquivo o app abre com a barra de endereço do Chrome no topo.
4. Envie o `.aab` no Google Play Console (conta de desenvolvedor, taxa única). Depois que o Google assinar o app,
   acrescente ao `assetlinks.json` a impressão digital SHA-256 que aparece em **Integridade do app**.

Atualizações do portal não precisam de nova versão na loja: o app sempre carrega o site publicado.

Para o iPhone, o caminho é "Adicionar à Tela de Início". A App Store costuma recusar apps que só abrem um site
(diretriz 4.2), e o pacote iOS do PWABuilder exige um Mac com Xcode.

## Publicar na Vercel (alternativa ao servidor da EASolutions)

O arquivo `vercel.json` já traz os cabeçalhos de segurança e o cache. A CSP está em modo **só relatório**
(`Content-Security-Policy-Report-Only`): confira no console do navegador se algo seria bloqueado antes de trocar
para `Content-Security-Policy`.

1. Faça o passo 1 a 5 acima (projeto Firebase, login, `autorizados`, regras).
2. Na Vercel, em **Settings → Environment Variables**, crie `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`,
   `VITE_FIREBASE_PROJECT_ID` e `VITE_FIREBASE_APP_ID` (Production e Preview).
3. No Firebase, em **Authentication → Domínios autorizados**, adicione o domínio `*.vercel.app` do projeto
   (ou o domínio próprio).
4. No terminal: `npx vercel login` (abre o navegador; só você consegue), depois `npx vercel` para um teste e
   `npx vercel --prod` para publicar.
5. A Vercel já serve em HTTPS, que a câmera e o app instalado exigem.


## Para testar no computador

- Ver o portal sem Firebase, com dados inventados: `npm run dev -- --mode demo` (a tela do convidado fica em
  `/#/c/DEMODEMODEMODEMODEMODEMODEMODEMO`, o painel em `/#/painel`).
- Testes completos: `npm run verificar`.

## Riscos conhecidos

- Quem tem o link da família pode pedir inclusão de várias pessoas. Elas só contam depois da aprovação.
- A portaria é um papel de confiança: as regras limitam cada escrita, mas o limite pelo total confirmado é
  garantido pelo app (não há Cloud Functions).
- Se a rede cair no meio de uma troca de link, o que um convidado mudou naquele instante pode ficar só no link
  antigo. É raro; repita a troca depois.
