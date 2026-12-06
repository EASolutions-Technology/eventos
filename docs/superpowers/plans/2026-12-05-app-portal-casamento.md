# App e portal do casamento: plano de construção

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aplicativo web instalável para os convidados confirmarem presença, escolherem presentes e entrarem na festa com QR Code, com painel para os noivos.

**Architecture:** Site estático em React hospedado na EASolutions, falando direto com Firestore e Firebase Authentication; sem servidor próprio e sem Cloud Functions. A privacidade é garantida pelas regras do Firestore. Lógica de negócio em funções puras em `src/domain/`, testadas sem Firebase.

**Tech Stack:** Vite, React, TypeScript, react-router-dom (HashRouter), firebase, exceljs, qrcode, @zxing/browser, vite-plugin-pwa, vitest, @testing-library/react, @firebase/rules-unit-testing, Firebase Emulator Suite. Versões: as estáveis no dia da criação, fixadas no `package-lock.json`.

**Spec:** `docs/superpowers/specs/2026-12-05-app-portal-casamento-design.md`

## Global Constraints

- Textos da interface em português do Brasil; datas e horas em `America/Sao_Paulo`.
- Civil: `2028-10-21` (horário a definir). Igreja: `2028-10-28T11:00:00-03:00`.
- Cores somente em variáveis CSS em `src/theme.css` (ainda não aprovadas pela noiva).
- Convidado não cria conta nem senha. Convidado nunca lê telefones, outras famílias ou gastos.
- Nenhum pagamento é processado pelo aplicativo.
- Repositório sem chaves, senhas, telefones ou lista real. Testes usam dados inventados. `.env.local` e `*.xlsx` no `.gitignore`, exceto `tests/fixtures/*.xlsx`.
- Somente o plano gratuito do Firebase é pressuposto: nada que exija Cloud Functions.
- Link do convidado: `/#/c/<token>`; o token fica depois do `#` e não chega aos logs do servidor.
- `token` e `ingressoId`: 32 caracteres aleatórios de `crypto.getRandomValues`, alfabeto base62. São valores diferentes.

## Review Focus

1. Linha copiada na planilha (código repetido) ou sem código: a importação é bloqueada e diz quais linhas (Tarefa 4).
2. Dois convidados reservam a mesma vaga ao mesmo tempo: um consegue, o outro vê "Este presente acabou de ser reservado" (Tarefa 8).
3. Link trocado, digitado errado, ou resposta depois da data limite: mensagem clara, nunca tela em branco (Tarefas 3 e 6).
4. Duas portarias leem o mesmo QR ao mesmo tempo: o total que entrou nunca passa do confirmado (Tarefa 9).
5. QR de família sem ninguém confirmado, ou que mudou a resposta depois: a portaria vê o número atual (Tarefa 9).

## Modelo de dados (Firestore)

| Caminho | Campos | Quem lê | Quem grava |
|---|---|---|---|
| `config/publico` | `dataCivil, horaCivil?, igrejaData, igrejaNome?, igrejaEndereco?, festaHora, festaLocal?, festaEndereco?, roteiro: {hora, texto}[], mensagem, fotoDataUrl?, pixChave?, pixNome?, dataLimite?: Timestamp` | todos | noivos |
| `familias/{token}` | `codigo, nome, ingressoId, ativa: boolean` | quem sabe o token (`get`); noivos e portaria (`list`) | noivos |
| `familias/{token}/pessoas/{codigo}` | `nome, nomeNaPlanilha, nomeAnterior?, tipo: 'adulto'\|'crianca', presenca: 'aguardando'\|'confirmado'\|'nao', situacao: 'aprovada'\|'pendente'\|'recusada', removida: boolean` | quem sabe o token; noivos; portaria | noivos; convidado (limitado) |
| `privado/{codigoFamilia}` | `token, telefone?, convidadoDe?, mesa?` | noivos | noivos |
| `ingressos/{ingressoId}` | `token, nomeFamilia, mesa?, entraram: number, primeiraEntrada?: Timestamp` | noivos, portaria | noivos; portaria (só `entraram`, `primeiraEntrada`) |
| `presentes/{id}` | `titulo, tipo: 'item'\|'cota', quantidade, valor? (preço de referência), valorCota?, valorAtualizadoEm?, link? (https, ex.: Mercado Livre), imagem? (https, mlstatic.com), ativo` | todos | noivos |
| `presentes/{id}/vagas/{n}` | `ocupada: true` | todos | cria: convidado; apaga: noivos |
| `familias/{token}/reservas/{presenteId_n}` | `presenteId, vaga, nomeConvidado, pago: boolean, criadoEm` | quem sabe o token; noivos | cria: convidado; altera e apaga: noivos |
| `autorizados/{email}` | `papel: 'noivo'\|'portaria'` | o próprio e noivos | noivos (o primeiro é criado no console do Firebase) |

`config/publico` é legível por qualquer pessoa: se a chave Pix for telefone ou CPF, ela fica visível. Recomendar chave aleatória.

## Estrutura de arquivos

```
src/domain/      contagem.ts, tipos.ts, importacao.ts, resumo.ts, presentes.ts, entrada.ts, token.ts
src/data/        firebase.ts, familias.ts, config.ts, importar.ts, presentes.ts, ingressos.ts, auth.ts
src/planilha/    ler.ts, exportar.ts
src/paginas/     convidado/{Inicio,Confirmacao,Presentes,Ingresso}.tsx
                 painel/{Presenca,Convidados,Aprovacoes,PresentesAdmin,Importar,Evento}.tsx
                 portaria/Portaria.tsx
src/theme.css, src/App.tsx
firestore.rules
tests/domain/  tests/rules/  tests/ui/  tests/fixtures/
ferramentas/preparar_planilha.py
docs/publicacao.md
```

---

### Tarefa 1: Planilha com códigos fixos e aba "Portal"

**Files:** Create: `ferramentas/preparar_planilha.py`; Test: `tests/ferramentas/test_preparar_planilha.py`

**Interfaces:**
- Produces: aba `Convidados`, linhas 5–404, coluna `O` = "Idade da criança (anos)" (já existe, opcional, não é alterada) e colunas novas `P` = "Código" (`C0001`…) e `Q` = "Código da família" (`F001`…). Aba `Portal` com chave na coluna A e valor na B: `dataCivil, horaCivil, igrejaData, igrejaHora, igrejaNome, igrejaEndereco, festaHora, festaLocal, festaEndereco`. Aba `Roteiro do dia` ganha a coluna `E` = "Mostrar no site" (`Sim`/`Não`, padrão `Não`).
- `preparar(caminho_entrada: str, caminho_saida: str) -> dict[str, int]` retorna `{"codigos_criados": n, "familias_criadas": m}`.

- [ ] **Step 1:** Testes: `test_cria_codigos_unicos`; `test_segunda_execucao_nao_muda_codigos` (retorno `{"codigos_criados": 0, "familias_criadas": 0}`); `test_mesma_familia_mesmo_codigo`; `test_sem_familia_recebe_codigo_proprio`; `test_formulas_preservadas` (mesma contagem de fórmulas antes e depois).
- [ ] **Step 2:** Rodar `pytest tests/ferramentas -v`; esperado: FAIL, módulo inexistente.
- [ ] **Step 3:** Implementar com openpyxl, sem alterar células existentes. Códigos novos continuam do maior já usado e nunca são reaproveitados. Valores da aba `Portal` só são preenchidos se vazios (`dataCivil` 21/10/2028, `igrejaData` 28/10/2028, `igrejaHora` 11:00, `festaHora` 12:00).
- [ ] **Step 4:** `pytest tests/ferramentas -v`; esperado: PASS.
- [ ] **Step 5:** Commit `feat: codigos fixos e aba Portal na planilha`. Rodar na planilha real somente com autorização de Alisson e com o arquivo fechado no Excel.

### Tarefa 2: Projeto base, tema e contagem regressiva

**Files:** Create: projeto Vite `react-ts`, `.gitignore`, `src/theme.css`, `src/App.tsx`, `src/domain/tipos.ts`, `src/domain/contagem.ts`, `src/paginas/convidado/Inicio.tsx`; Test: `tests/domain/contagem.test.ts`, `tests/ui/inicio.test.tsx`

**Interfaces:**
- Produces: `faltam(alvo: {data: string; hora?: string}, agora: Date): {passou: boolean; hoje: boolean; dias: number}`; tipos `ConfigPublica, Familia, Pessoa, Presente, Reserva, Ingresso` com os campos do modelo de dados; `Inicio({config}: {config: ConfigPublica})`.

- [ ] **Step 1:** Testes: em `2026-12-05T12:00:00-03:00`, `faltam({data:'2028-10-28',hora:'11:00'}).dias === 693`; sem hora para `2028-10-21` → `dias === 686`; no próprio dia → `hoje: true, dias: 0`; no dia seguinte → `passou: true`; `2028-10-27T23:30-03:00` → `dias: 1`. Na tela: sem `igrejaNome` aparece "Igreja a confirmar"; sem `festaLocal`, "Local a confirmar"; os itens de `roteiro` aparecem na ordem recebida.
- [ ] **Step 2:** `npx vitest run`; esperado: FAIL.
- [ ] **Step 3:** Implementar. Dias contados por data de calendário em `America/Sao_Paulo`.
- [ ] **Step 4:** `npx vitest run && npm run build`; esperado: PASS e build sem erros.
- [ ] **Step 5:** Commit `feat: base do app com contagem regressiva`.

### Tarefa 3: Regras de segurança

**Files:** Create: `firestore.rules`, `firebase.json`, `src/data/firebase.ts`, `src/domain/token.ts`; Test: `tests/rules/familias.test.ts`, `tests/domain/token.test.ts`

**Interfaces:**
- Produces: `novoToken(): string`; `db`, `auth` (usam o emulador quando `VITE_EMULADOR=1`); regras do modelo de dados; funções de regra `ehNoivo()`, `ehPortaria()`, `dentroDoPrazo()`.

- [ ] **Step 1:** Testes sem login: `get familias/{token}` permitido; `list familias` negado; `get privado/F001` negado; consulta de grupo `pessoas` negada; `get ingressos/{id}` negado. Convidado: altera `presenca` permitido; altera `nome` permitido somente com `nomeAnterior` igual ao nome antigo; altera `situacao`, `tipo` ou `removida` negado; cria pessoa com `situacao:'pendente'` e `presenca:'confirmado'` permitido; com `situacao:'aprovada'` negado; apaga negado. Depois de `dataLimite`: toda escrita de convidado negada. Família com `ativa:false`: leitura de pessoas e escrita negadas. Portaria: não lê `privado`.
- [ ] **Step 2:** `firebase emulators:exec --only firestore "npx vitest run tests/rules"`; esperado: FAIL.
- [ ] **Step 3:** Escrever as regras com negação por padrão. Nome limitado a 80 caracteres.
- [ ] **Step 4:** Mesmo comando; esperado: PASS.
- [ ] **Step 5:** Commit `feat: regras de seguranca do Firestore`.

### Tarefa 4: Importação da planilha

**Files:** Create: `src/planilha/ler.ts`, `src/domain/importacao.ts`, `src/data/importar.ts`, `src/paginas/painel/Importar.tsx`; Test: `tests/domain/importacao.test.ts`, `tests/fixtures/convidados.xlsx` (inventado)

**Interfaces:**
- Consumes: colunas da Tarefa 1 (`P` e `Q`); tipos da Tarefa 2; `novoToken`.
- Produces: `lerPlanilha(arquivo: ArrayBuffer): Promise<{linhas: LinhaPlanilha[]; evento: Partial<ConfigPublica>}>` com `LinhaPlanilha = {linha, codigo, codigoFamilia, nome, familia?, convidadoDe?, telefone?, mesa?, adultos, criancas}`; `planejarImportacao(linhas: LinhaPlanilha[], atual: EstadoAtual): {erros: string[]; avisos: string[]; novas; alteradas; removidas}`; `aplicarImportacao(plano): Promise<void>`.

- [ ] **Step 1:** Testes: código repetido → `erros` cita as duas linhas; linha com nome e sem código → erro; `adultos + criancas !== 1` → erro "cada linha deve ter uma pessoa"; reimportar o mesmo arquivo → listas vazias; presença confirmada permanece após mudar nome e família na planilha; pessoa ausente → `removidas`, sem apagar; pessoa removida que volta é reativada; nome corrigido no portal é mantido e gera aviso; do `Roteiro do dia` entram somente as linhas (a partir da 5; `A` = hora, `B` = texto) com `E` = `Sim`; pessoa adicionada pelo portal nunca vira removida; família mantém `token` e `ingressoId`.
- [ ] **Step 2:** `npx vitest run tests/domain/importacao.test.ts`; esperado: FAIL.
- [ ] **Step 3:** Implementar. A tela mostra o plano e só grava após "Confirmar importação"; com `erros`, o botão fica desativado. Gravação em lotes de até 400 operações; reimportar depois de falha parcial completa o restante.
- [ ] **Step 4:** Testes e `npm run build`; esperado: PASS.
- [ ] **Step 5:** Commit `feat: importacao da planilha com previa`.

### Tarefa 5: Login dos noivos, lista de convidados e dados do evento

**Files:** Create: `src/data/auth.ts`, `src/data/familias.ts`, `src/data/config.ts`, `src/paginas/painel/Convidados.tsx`, `src/paginas/painel/Evento.tsx`; Test: `tests/ui/convidados.test.tsx`

**Interfaces:**
- Produces: `usarPapel(): 'carregando'|'noivo'|'portaria'|null`; `ouvirFamilias(cb)`; `trocarLink(token: string): Promise<string>`; `linkFamilia(base: string, token: string): string`; `linkWhatsApp(telefone: string|undefined, texto: string): string`.

- [ ] **Step 1:** Testes: lista em ordem alfabética pt-BR (`Érico` entre `Edu` e `Fábio`); busca ignora acentos; telefone `(14) 99999-0000` → `https://wa.me/5514999990000?text=…`; sem telefone abre o WhatsApp sem destinatário; usuário Google não autorizado vê "Acesso não autorizado"; `trocarLink` copia pessoas e reservas, desativa o antigo, mantém `ingressoId` e atualiza o `token` em `ingressos` e em `privado`.
- [ ] **Step 2:** `npx vitest run tests/ui/convidados.test.tsx`; esperado: FAIL.
- [ ] **Step 3:** Implementar. Tela Evento edita mensagem, foto (reduzida no navegador para até 300 KB), Pix e data limite. Envio por WhatsApp é sempre um toque do noivo; nada é enviado sozinho.
- [ ] **Step 4:** Testes; esperado: PASS.
- [ ] **Step 5:** Commit `feat: painel de convidados e evento`.

### Tarefa 6: Página do convidado

**Files:** Create: `src/paginas/convidado/Confirmacao.tsx`; Modify: `src/App.tsx`, `src/data/familias.ts`; Test: `tests/ui/confirmacao.test.tsx`

**Interfaces:**
- Produces: `responder(token, codigo, presenca: 'confirmado'|'nao')`, `corrigirNome(token, pessoa, novo: string)`, `pedirPessoa(token, nome: string, tipo: 'adulto'|'crianca')`.

- [ ] **Step 1:** Testes: "Vou" / "Não vou" por pessoa e troca de resposta; corrigir "Carlos" para "Carlos Renato"; nome vazio ou só espaços é recusado; pessoa pedida aparece como "aguardando aprovação"; link inexistente ou desativado → "Este link não é válido. Peça um novo aos noivos."; após a data limite os botões somem e aparece "Confirmações encerradas. Fale com os noivos."; sem internet → "Não foi possível salvar. Tente novamente."
- [ ] **Step 2:** `npx vitest run tests/ui/confirmacao.test.tsx`; esperado: FAIL.
- [ ] **Step 3:** Implementar, pensando primeiro em celular; alvos de toque com pelo menos 44 px.
- [ ] **Step 4:** Testes; esperado: PASS.
- [ ] **Step 5:** Commit `feat: confirmacao de presenca`.

### Tarefa 7: Presença, aprovações e exportação

**Files:** Create: `src/domain/resumo.ts`, `src/planilha/exportar.ts`, `src/paginas/painel/Presenca.tsx`, `src/paginas/painel/Aprovacoes.tsx`; Test: `tests/domain/resumo.test.ts`

**Interfaces:**
- Produces: `resumir(pessoas: Pessoa[]): {confirmados, naoVao, semResposta, adultos, criancas, pendentes}` (`adultos` e `criancas` contam confirmados); `decidir(token, codigo, 'aprovada'|'recusada')`; `exportar(familias): Promise<Blob>` com colunas `Código, Código da família, Nome, Família, Tipo, Presença, Nome anterior, Origem`.

- [ ] **Step 1:** Testes: pendentes, recusadas e removidas não entram em nenhum total além de `pendentes`; aprovada confirmada passa a contar; totais por família; arquivo exportado relido tem as colunas acima; nome iniciado por `=`, `+`, `-` ou `@` é gravado como texto.
- [ ] **Step 2:** `npx vitest run tests/domain/resumo.test.ts`; esperado: FAIL.
- [ ] **Step 3:** Implementar; painel atualiza em tempo real. O noivo pode alterar qualquer resposta.
- [ ] **Step 4:** Testes; esperado: PASS.
- [ ] **Step 5:** Commit `feat: presenca, aprovacoes e exportacao`.

### Tarefa 8: Lista de presentes

**Files:** Create: `src/domain/presentes.ts`, `src/data/presentes.ts`, `src/paginas/convidado/Presentes.tsx`, `src/paginas/painel/PresentesAdmin.tsx`; Modify: `firestore.rules`; Test: `tests/rules/presentes.test.ts`, `tests/ui/presentes.test.tsx`

**Interfaces:**
- Produces: `vagasLivres(presente, ocupadas: number[]): number[]` (item tem `quantidade` 1); `reservar(token, presenteId, nomeConvidado): Promise<'ok'|'esgotado'>`; `marcarPago(token, reservaId, pago)`; `liberar(token, reservaId)`.

- [ ] **Step 1:** Testes: criar vaga exige, na mesma transação, a reserva correspondente; vaga ocupada não pode ser recriada; `n >= quantidade` negado; presente inativo negado; convidado não lê reservas de outra família nem apaga a própria; duas chamadas simultâneas de `reservar` na última vaga → exatamente um `'ok'`; quem recebe `'esgotado'` vê "Este presente acabou de ser reservado"; sem `pixChave` o botão "Copiar Pix" não aparece; link de loja só aceita `https://`.
- [ ] **Step 2:** `firebase emulators:exec --only firestore "npx vitest run tests/rules/presentes.test.ts tests/ui/presentes.test.tsx"`; esperado: FAIL.
- [ ] **Step 3:** Implementar com `runTransaction`, usando `existsAfter` nas regras.
- [ ] **Step 4:** Mesmo comando; esperado: PASS.
- [ ] **Step 5:** Commit `feat: lista de presentes com reserva`.

### Tarefa 9: Ingresso com QR Code e portaria

**Files:** Create: `src/domain/entrada.ts`, `src/data/ingressos.ts`, `src/paginas/convidado/Ingresso.tsx`, `src/paginas/portaria/Portaria.tsx`; Modify: `firestore.rules`; Test: `tests/domain/entrada.test.ts`, `tests/rules/ingressos.test.ts`

**Interfaces:**
- Produces: `avaliar(confirmados: number, entraram: number): {estado: 'liberado'|'usado'|'ninguem'; restam: number}`; `registrarEntrada(ingressoId, quantos): Promise<{ok: boolean; restam: number}>`. Conteúdo do QR: `AT1:<ingressoId>`.

- [ ] **Step 1:** Testes: `avaliar(4,0)` → liberado, 4; `(4,4)` → usado; `(0,0)` → ninguem; `(2,3)` → usado, `restam: 0`; convidado não grava em `ingressos`; portaria só aumenta `entraram` e não altera outros campos; duas chamadas simultâneas de `registrarEntrada(id,4)` com 4 confirmados → `entraram === 4`; QR sem prefixo `AT1:` ou desconhecido → "Código não reconhecido"; resposta alterada após emitir o QR muda o número mostrado.
- [ ] **Step 2:** `firebase emulators:exec --only firestore "npx vitest run tests/domain/entrada.test.ts tests/rules/ingressos.test.ts"`; esperado: FAIL.
- [ ] **Step 3:** Implementar. Ingresso só aparece com pelo menos uma pessoa confirmada e aprovada. Portaria: câmera, busca por nome, correção de entrada somente pelos noivos, aviso "Sem internet: use a lista impressa" e botão para os noivos imprimirem a lista antes da festa.
- [ ] **Step 4:** Mesmo comando; esperado: PASS. Teste manual com dois celulares reais lendo o mesmo QR.
- [ ] **Step 5:** Commit `feat: ingresso com QR Code e portaria`.

### Tarefa 10: Instalação no celular e publicação

**Files:** Modify: `vite.config.ts`; Create: ícones em `public/`, `.env.example`, `docs/publicacao.md`; Test: `tests/ui/rotas.test.tsx`

**Interfaces:**
- Consumes: todas as páginas. Rotas: `/c/:token`, `/c/:token/presentes`, `/c/:token/ingresso`, `/painel/*`, `/portaria`.

- [ ] **Step 1:** Teste: cada rota abre sua página; rota desconhecida mostra a página inicial; `/painel` sem login pede entrada com Google.
- [ ] **Step 2:** `npx vitest run tests/ui/rotas.test.tsx`; esperado: FAIL.
- [ ] **Step 3:** Implementar rotas e PWA. `docs/publicacao.md`: criar o projeto Firebase, ativar login Google, autorizar o domínio, criar o primeiro `autorizados/{email}` no console, publicar regras, preencher `.env.local`, gerar o build e copiar `dist/` para o servidor com HTTPS.
- [ ] **Step 4:** `firebase emulators:exec "npx vitest run" && npm run build`; esperado: tudo PASS.
- [ ] **Step 5:** Commit `feat: PWA e guia de publicacao`. Publicar e criar o projeto Firebase real ficam com Alisson.

---

## Marcos para conferir

| Depois da tarefa | Alisson e Thais conseguem ver |
|---|---|
| 2 | Página inicial com contagem regressiva |
| 6 | Importar a planilha, enviar link e confirmar presença |
| 8 | Painel completo e presentes |
| 10 | Ingresso, portaria e app instalável |
