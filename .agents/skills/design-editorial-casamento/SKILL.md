---
name: design-editorial-casamento
description: Direção de design editorial e checklist anti-estética de IA para o portal de casamento Alisson e Thais. Use sempre que criar, revisar ou ajustar cores, tipografia, menus, layouts ou telas do convidado, painel dos noivos e portaria.
---

# Design Editorial — Portal Alisson & Thais (Anti-estética de IA)

Esta skill define a direção visual e os critérios de revisão de interface do portal de casamento. O objetivo é unir o cuidado de **papelaria editorial contemporânea** com a **precisão de um produto digital feito por um casal de tecnologia** — fugindo completamente de layouts genéricos gerados por IA.

## 1. Regras anti-cara de IA (nunca fazer)

- **Zero gradientes genéricos:** nada de degradês roxo/azul/índigo, glow neon ou fundos com blobs decorativos.
- **Zero glassmorfismo gratuito:** superfícies são opacas e táteis (papel algodão no modo claro; grafite floresta no modo escuro), com contraste real.
- **Zero sopa de cards:** não encapsular tudo em caixas aninhadas com sombras pesadas. Usar ritmo tipográfico, filetes sutis (`1px solid var(--linha)`) e superfícies elevadas somente quando separam contextos distintos.
- **Zero poluição de badges e emojis:** não colocar emojis decorativos ou pílulas coloridas ao lado de cada rótulo. Usar indicadores discretos somente para estados funcionais reais (confirmado, pendente, esgotado, offline, pago).
- **Zero hierarquia plana de botões:** nunca deixar ações secundárias ou destrutivas (`Trocar link`, `Corrigir nome`, `Pedir inclusão`, `Liberar`) com o mesmo peso visual sólido da ação principal da tela.
- **Zero grade quebrada:** evitar linhas órfãs (como 3 blocos de evento em grade de 2 colunas deixando 1 sobrando).

## 2. Sistema de cores (centralizado em `src/theme.css`)

Todas as cores vivem exclusivamente nas variáveis `:root` de `src/theme.css` para que o casal possa testar ou ajustar a paleta com a noiva em um único lugar.

### Modo claro (Papel Algodão & Botânico Profundo)
- `--fundo: #f5f1e8` (linho quente, acolhedor, sem branco clínico)
- `--papel: #fcfaf5` (cartão em papel marfim)
- `--papel-suave: #eee8dc` (recesso sutil para grupos de botões, campos de resumo e áreas secundárias)
- `--tinta: #1d2320` (grafite esverdeado profundo, leitura confortável)
- `--tinta-suave: #5a625c` (metadados e textos secundários com contraste AA)
- `--destaque: #284b3c` (verde-botânico sóbrio para ação primária e números-chave)
- `--destaque-hover: #1e3b2f`
- `--destaque-suave: #e4ede8` (realce suave de item selecionado/ativo)
- `--destaque-texto: #fbfaf7`
- `--acento: #967247` (bronze-champanhe fosco para ornamentos editoriais, rótulos de seção e avisos)
- `--acento-suave: #f3ece0`
- `--sucesso: #2c6248` / `--sucesso-suave: #e3f0e8`
- `--erro: #9c3d32` / `--erro-suave: #f8e9e7`
- `--linha: #ddd6c8` / `--linha-forte: #c6bdae`

### Modo escuro (Floresta Noturna & Linho Escuro)
- `--fundo: #111614`
- `--papel: #181f1c`
- `--papel-suave: #212a26`
- `--tinta: #ede9e0`
- `--tinta-suave: #a3aba4`
- `--destaque: #8cb9a2`
- `--destaque-hover: #a1cab5`
- `--destaque-suave: #1f332a`
- `--destaque-texto: #0f1b15`
- `--acento: #cfb084`
- `--acento-suave: #2b251c`
- `--sucesso: #82be9d` / `--sucesso-suave: #1a2d23`
- `--erro: #e38c82` / `--erro-suave: #331e1c`
- `--linha: #2a3430` / `--linha-forte: #3c4842`

## 3. Tipografia e escala

- **Títulos e números de celebração:** `Cormorant Garamond` (`400`, `500`, `600`, `italic`) com `text-wrap: balance`.
- **Interface, formulários e tabelas:** `Figtree` (`400`, `500`, `600`) com `font-variant-numeric: tabular-nums` em datas, horários, contagens e valores em reais.
- **Sobretítulos (eyebrows):** `Figtree` `0.72rem`, `600`, caixa alta, `letter-spacing: 0.14em`, cor `--acento` ou `--tinta-suave`.
- **Alvos de toque e acessibilidade:** todo botão, link interativo, aba e input mantém `min-height: 44px`, `:focus-visible` nítido com `outline: 2px solid var(--destaque)` e `outline-offset: 2px`.

## 4. Arquitetura por área do portal

### Área do Convidado (`Inicio`, `InicioPublico`, `Confirmacao`, `Presentes`, `Ingresso`)
- **Navegação superior leve** (quando autenticado por link da família) conectando `Convite`, `Presentes` e `Ingresso` sem obrigar o convidado a rolar até o rodapé.
- **Abertura editorial:** monograma/data sutil, foto do casal com moldura natural (quando houver), nomes em display serifa, mensagem com medida confortável (`max-width: 36ch–46ch`) e contagem regressiva com presença visual sem exagero.
- **Agenda em 3 colunas equilibradas** no desktop (`Cerimônia civil`, `Igreja`, `Festa`) e empilhamento limpo no celular, cada bloco com hierarquia de data, local e endereço.
- **Confirmação de presença:** resumo da família ao lado do título, controle segmentado claro (`Vou` / `Não vou`) separado das ações discretas (`Corrigir nome`, `Informar idade`), e formulário `Falta alguém?` tratado como bloco secundário subordinado.
- **Presentes:** bloco Pix em superfície própria com botão de cópia claro, campo de identificação destacado acima da lista, itens com status explícito e seção `Suas reservas` serena.
- **Ingresso:** apresentado como cartão/bilhete oficial com borda editorial, contagem de pessoas em destaque e QR Code em alto contraste sobre fundo branco puro.

### Painel dos Noivos (`Painel`, `Acesso`, `Presenca`, `Convidados`, `Aprovacoes`, `PresentesAdmin`, `Evento`, `Importar`)
- **Cabeçalho fixo de trabalho:** identidade discreta `Alisson & Thais · Painel`, abas horizontais roláveis no celular com indicador inferior fino, atalho rápido para `Portaria` e ação `Sair`.
- **Métricas em grade:** em `Presença`, exibir os totais em grade clara mantendo os rótulos exatos esperados pelos testes.
- **Ações com hierarquia:** `Enviar por WhatsApp` / `Salvar` / `Aprovar` como primárias; `Copiar link` / `Editar` / `Exportar planilha` como secundárias; `Trocar link` / `Desativar` / `Liberar` / `Recusar` como discretas ou de atenção.

### Portaria (`Portaria`)
- **Operação rápida no dia da festa:** cabeçalho claro com status de conexão destacado quando offline, câmera e busca em destaque, cartão do ingresso com status imediato (`podem entrar`, `já foi usado`, `ninguém confirmado`) e modo `@media print` sempre preservado.

## 5. Checklist antes de finalizar qualquer mudança visual

1. Todos os testes de domínio e UI passam (`npm test`) sem alterar contratos de acessibilidade, labels ou textos validados.
2. Build de produção passa (`npm run build`).
3. Conferência visual no navegador em desktop e mobile para checar contraste, alinhamento, quebras de linha e ausência de elementos sobrepostos.
4. Alterações permanecem locais até aprovação explícita antes de publicar na Vercel.
