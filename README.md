# Controle de Gastos

Aplicativo web para registrar entradas e saídas, acompanhar o saldo e ver para onde o dinheiro vai, por categoria.

**Abrir o app:** https://carloscostaotimize-lab.github.io/Gastos/

## O que ele faz

- Registra entradas e saídas com descrição, valor, categoria e data
- Mostra o saldo, o total de entradas e o total de saídas
- Mostra os gastos por categoria, com porcentagem e barras
- Filtra os lançamentos por entradas ou saídas
- Salva os dados no próprio navegador
- Pode ser instalado no celular e funciona sem internet (PWA)

## Tecnologias

- HTML5
- CSS3
- JavaScript (sem bibliotecas)
- `localStorage` para guardar os dados
- Service Worker e Web App Manifest para o modo aplicativo

## O que aprendi

- Guardar valores em centavos para evitar erros de arredondamento do JavaScript
- Manipular a página com o DOM e inserir textos de forma segura com `textContent`
- Salvar e carregar dados com `localStorage`
- Transformar um site em aplicativo instalável (PWA)

## Limitações

Os dados ficam salvos apenas no navegador do aparelho. Não há login nem sincronização entre dispositivos.

## Próximos passos

- Filtrar por mês
- Editar lançamentos
- Exportar os dados em CSV
- Login e sincronização entre aparelhos

## Autor

Carlos Costa
- GitHub: https://github.com/carloscostaotimize-lab
- LinkedIn: https://www.linkedin.com/in/carlos-daniel-marciano-costa-16554b19b/
