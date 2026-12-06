# Projeto do app e portal do casamento Alisson e Thais

Aprovado por Alisson em 05/12/2026. Documento original: https://claude.ai/artifact/8VEubpZRzjvamy4kkYWVDR

## Objetivo
Convidados acessam um aplicativo web, veem as informações do casamento, confirmam presença e escolhem um presente. Alisson e Thais acompanham tudo em um portal e continuam atualizando a planilha. Telas hospedadas na estrutura da EASolutions, dados no Firebase.

## Escopo
Entra: página inicial (foto, nomes, locais, mensagem, contagem regressiva para o cartório e a igreja); confirmação de presença; correção de nome e pedido de nova pessoa; painel dos noivos; lista de presentes com Pix e links de lojas; importação da planilha e exportação das confirmações; entrada na festa com QR Code.

Não entra: gastos, fornecedores e pagamentos da festa; cobrança ou processamento de pagamento; publicação em lojas de aplicativos; área de padrinhos; previsão do tempo; catraca ou equipamento próprio de leitura.

O projeto falha se: um convidado vê telefones, respostas de outras famílias ou valores gastos; uma importação apaga confirmações; uma pessoa nova conta sem aprovação; o convidado precisa de conta ou senha.

## Funcionamento
- Cada família recebe por WhatsApp um link único, longo, que abre somente o grupo dela. Quem não tem família na planilha recebe link individual. Os noivos podem trocar um link.
- "Vou" / "Não vou" por pessoa; atualiza na hora e pode ser alterado até a data limite. Depois, só os noivos alteram.
- Correção de nome vale na hora; o painel mostra o nome anterior.
- Pessoa nova (adulto ou criança) fica "aguardando aprovação" e só conta depois do sim.
- Presente: item aceita uma reserva; cota tem quantidade definida pelos noivos. Pagamento por Pix ou na loja; baixa manual; os noivos liberam reservas.
- Noivos entram com conta Google. Áreas: Presença, Convidados (ordem alfabética, busca, grupo, link, WhatsApp), Aprovações, Presentes.

## Planilha e dados
A planilha manda em nomes, famílias, adultos, crianças, data, locais e roteiro; o portal manda em respostas, presentes, foto e mensagem. Códigos fixos por convidado e por família. Importação por arquivo, com prévia; quem sumiu é marcado como removido, sem apagar histórico; nome corrigido no portal é mantido, com aviso. Exportação gera Excel.

## Contagem regressiva, cores
Civil em 21/10/2028 (horário a definir; confirmar se o cartório atende no sábado). Igreja em 28/10/2028 às 11h. Cores serão validadas com a noiva; tema trocável em um único lugar.

## Entrada com QR Code
Depois de confirmar, a família vê o ingresso com QR Code próprio. Uma pessoa autorizada lê com a câmera do celular; a tela mostra a família, quantas pessoas confirmadas ainda podem entrar e registra quem chegou. Quando todos entraram, nova leitura avisa que o ingresso já foi usado. O QR leva somente um código. Sem internet ou com falha no celular do convidado, a portaria procura o nome na lista.

## Caminhos considerados
| Decisão | Opções | Escolha |
|---|---|---|
| Aplicativo | Web instalável (sem loja, Android e iPhone) ou Flutter nas lojas (taxas, revisão, instalação) | Web instalável |
| Presentes | Lista própria com Pix e links (dinheiro direto ao casal, baixa manual), serviço pronto (tarifa, fora do portal) ou pagamento no app (intermediador, taxa) | Lista própria |

## A critério de quem construir
Aparência detalhada, organização do banco e proteção dos links.
