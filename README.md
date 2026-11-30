# Horas Extras — lançamento e consulta

![Tampermonkey](https://img.shields.io/badge/Userscript-Tampermonkey-161b22?style=for-the-badge&logo=tampermonkey&logoColor=9cdd64) ![Versão](https://img.shields.io/badge/versão-4.6.0--beta.27-6e9f43?style=for-the-badge)

Userscript criado por **Nilson Cruz** para tornar mais simples o cadastro e a conferência de horas extras no navegador. É um complemento independente: os registros oficiais continuam no sistema original.

## O que faz

- Prepara vários dias de horas extras em um único lote e mostra o cálculo antes do envio.
- Organiza a página inicial com acesso ao Cadastro, à Consulta e à alteração de senha.
- Reconhece a página inicial, o cadastro e a consulta mesmo quando `/folha/` ou o nome do arquivo mudam entre letras maiúsculas e minúsculas.
- Padroniza a apresentação da página de login e acrescenta o rodapé de autoria nela e na página inicial, preservando os campos e o envio do formulário oficial.
- Permite escolher a carga horária do formulário oficial: 04:00, 06:00, 08:00 ou 12:00.
- No preenchimento rápido, copia o intervalo de almoço configurado nos campos de horário padrão para dias úteis em todas as cargas. Em cargas diferentes de 04:00, deixa o almoço vazio enquanto os campos padrão não formarem um intervalo válido.
- Em dias úteis com quatro marcações e carga 04:00, mantém o cálculo e a adaptação técnica de horários já usados, sem impor teto de 4 horas extras.
- Aceita sábados, domingos, feriados e jornadas com apenas entrada e saída em todas as cargas. Nesses casos, envia os horários informados e usa a HE devolvida pelo sistema oficial, sem presumir intervalo de almoço ou substituir HE pela duração total.
- Os atalhos de dias incluem fins de semana e feriados; desmarcar “Considerar feriados?” mantém a opção de bloquear feriados nacionais.
- Consulta dias já registrados e sinaliza possíveis duplicidades ou divergências.
- Na conferência da Consulta, reconhece HE em horas e minutos, horas decimais e uma categoria de HE vazia quando a outra contém valor. Compara cada categoria aos totais oficiais antes de liberar o envio.
- Organiza relatórios e exclusões, com confirmação e conferência do resultado.
- Consulta feriados nacionais pela BrasilAPI e apresenta avisos para datas que exigem revisão.
- Guarda rascunhos e operações pendentes no navegador para ajudar a recuperar respostas incertas.

## Instalação

1. Instale a extensão Tampermonkey no navegador autorizado para uso do sistema.
2. Abra [o arquivo do userscript](Horas_Extras_v4_6_BETA.user.js) e cole o conteúdo no script já instalado no Tampermonkey. Se for a primeira instalação, crie um novo script.
3. Salve e acesse a página de cadastro ou consulta de horas extras com sua própria conta.

O `@match` permite variações de maiúsculas nos endereços do domínio oficial. O código só inicia nas páginas de login, principal, cadastro e consulta. Os links da página inicial continuam usando os endereços fornecidos pelo próprio sistema. O script não fornece acesso ao sistema nem substitui a autenticação.

## Situação e cuidados

Esta é uma **versão beta**. Os testes locais reproduziram os exemplos enviados pelo usuário: carga 12:00 com 18:30–06:30 retornando 12:00 de HE; carga 12:00 com 17:00–20:00 retornando 03:00; e carga 08:00 com 07:06–12:00 / 13:00–18:57 retornando 02:51. O contrato de cálculo, inclusão e consulta foi testado com respostas WebForms controladas. Ainda é necessária homologação na intranet: o simulador não comprova todas as regras do servidor, especialmente para cargas e horários não exemplificados. Confira a HE devolvida pelo sistema, os feriados e a consulta antes de considerar uma operação concluída. Em caso de resposta incerta, não repita o envio automaticamente.

Para lançar apenas entrada e saída, mantenha **os dois campos de almoço vazios**. O preenchimento padrão de 04:00 em dia útil ainda traz horários intermediários para preservar o fluxo anterior; apague-os quando a unidade não os registra.

Os testes automatizados cobrem dias úteis, sábados, domingos e feriados com duas ou quatro marcações, consulta, envio, duplicidades, horários incompletos e a regra anterior de 04:00. Execute `npm ci` e `npm test` com Microsoft Edge instalado; em outros sistemas, instale o Chromium do Playwright ou informe `HE_BROWSER_PATH`.

Se aparecer “Consulta não confirmada”, o envio continua bloqueado quando houver HE ilegível, valores ausentes nas duas categorias, totais divergentes ou uma consulta incompleta. Uma coluna vazia acompanhada de HE válida na outra categoria é tratada como zero. Depois de atualizar o userscript, clique em **Atualizar** e calcule os dias antes do envio.

Quando os totais da Consulta divergirem da soma das linhas, a mensagem mostra a categoria, a soma calculada e o total exibido pelo sistema. Na página Consulta, os registros originais permanecem visíveis em uma tabela de somente leitura, identificada como não confirmada. Esse diagnóstico não libera envios, exclusões ou inclusões pendentes: confira os lançamentos na Consulta oficial antes de tentar outra inclusão.

O código publicado omite o número funcional e o telefone pessoal presentes no material de distribuição local. Para relatar um problema, use [GitHub Issues](https://github.com/deadidlemmo/horas-extras-userscript/issues), sem incluir dados de servidores, senhas ou capturas não anonimizadas.

## Arquivos

| Arquivo | Conteúdo |
| --- | --- |
| [`Horas_Extras_v4_6_BETA.user.js`](Horas_Extras_v4_6_BETA.user.js) | Userscript 4.6.0-beta.27 |
| [`tests/horas-extras.test.js`](tests/horas-extras.test.js) | Testes automatizados do cadastro e da consulta |

## Autoria

Projeto independente de **Nilson Cruz**. A autoria se refere ao userscript, e não ao sistema oficial de banco de horas. Não há licença de reutilização definida neste repositório.
