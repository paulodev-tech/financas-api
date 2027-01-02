# Finanças API

API REST de controle financeiro pessoal construída com **Node.js, TypeScript e Express**. Permite cadastrar receitas e despesas, consultar o histórico e obter um resumo com total de entradas, saídas e saldo.

## Stack
- Node.js + TypeScript
- Express
- Arquitetura em camadas: rotas → controllers → services → repositories
- Testes com o runner nativo do Node (`node:test`)

## Como rodar
```bash
npm install
npm run dev
```
A API sobe em `http://localhost:3333`. Para produção: `npm run build && npm start`. Testes: `npm test` (23 testes).

## Endpoints
| Método | Rota | Descrição |
|---|---|---|
| GET | `/health` | Status da API |
| GET | `/transactions` | Lista as transações, da mais recente para a mais antiga (filtros opcionais: `?type=income\|expense`, `?category=Nome`, `?month=AAAA-MM`; paginação opcional: `?limit=1..100`, `?offset=0..`) |
| GET | `/transactions/summary` | Resumo financeiro: receitas, despesas, saldo e totais por categoria (filtro opcional: `?month=AAAA-MM`) |
| GET | `/transactions/monthly-evolution` | Evolução mês a mês com saldo acumulado (filtro opcional: `?year=AAAA`) |
| GET | `/transactions/export` | Exporta as transações em CSV para download (mesmos filtros da listagem: `?type=`, `?category=`, `?month=`; sem paginação) |
| GET | `/transactions/:id` | Detalha uma transação |
| POST | `/transactions` | Cria uma transação |
| PUT | `/transactions/:id` | Atualiza uma transação |
| DELETE | `/transactions/:id` | Remove uma transação |
| GET | `/budgets` | Situação dos orçamentos mensais por categoria (filtro opcional: `?month=AAAA-MM`; padrão: mês atual) |
| POST | `/budgets` | Define ou atualiza o limite mensal de uma categoria (`201` se novo, `200` se só atualizou) |
| DELETE | `/budgets/:category` | Remove o orçamento da categoria |

## Exemplo
```bash
curl -X POST http://localhost:3333/transactions \
  -H "Content-Type: application/json" \
  -d '{"title":"Mercado","amount":350,"type":"expense","category":"Alimentação"}'
```

### Paginação da listagem
`GET /transactions` aceita `?limit=` (inteiro de 1 a 100) e `?offset=` (inteiro a partir de 0), combináveis com os filtros. Sem `limit`, retorna todas as transações a partir do `offset`. O corpo continua sendo o array de transações; os metadados vão nos headers de resposta: `X-Total-Count` (total após os filtros, antes do corte da página), `X-Offset` e `X-Limit` (este só quando `limit` é informado). Um `offset` além do fim retorna lista vazia; `limit`/`offset` fora da faixa ou não inteiros retornam `400`.

```bash
curl -i "http://localhost:3333/transactions?type=expense&limit=10&offset=20"
```

### Exportação CSV
`GET /transactions/export` baixa um arquivo `transacoes.csv` com todas as transações que passam nos filtros (`type`, `category`, `month` — os mesmos da listagem, sem paginação), na ordem da mais recente para a mais antiga. Colunas: `id,title,amount,type,category,date`, com `amount` em duas casas decimais. Campos com vírgula, aspas ou quebra de linha vão entre aspas (aspas internas duplicadas); título ou categoria começando com `=`, `+`, `-` ou `@` ganha um apóstrofo na frente para a planilha não executá-lo como fórmula. O arquivo começa com BOM UTF-8 para o Excel abrir os acentos corretamente. Filtro inválido retorna `400`, como na listagem.

```bash
curl -OJ "http://localhost:3333/transactions/export?type=expense&month=2026-12"
```

### Resumo financeiro
`GET /transactions/summary` retorna os totais gerais e o agrupamento por categoria (sem diferenciar maiúsculas/minúsculas no nome da categoria). Com `?month=AAAA-MM`, considera apenas as transações daquele mês; sem o filtro, `month` volta `null` e os totais são de todo o histórico.

```bash
curl "http://localhost:3333/transactions/summary?month=2026-12"
```
```json
{
  "month": "2026-12",
  "income": 4500,
  "expense": 470.5,
  "balance": 4029.5,
  "totalTransactions": 4,
  "byCategory": [
    { "category": "Alimentação", "income": 0, "expense": 470.5, "balance": -470.5, "totalTransactions": 2 },
    { "category": "Trabalho", "income": 4500, "expense": 0, "balance": 4500, "totalTransactions": 2 }
  ]
}
```
Um `month` fora do formato `AAAA-MM` (ex.: `2026-13`) retorna `400`.

### Evolução mensal
`GET /transactions/monthly-evolution` retorna os totais de cada mês em ordem cronológica, com o saldo acumulado até aquele mês — útil para gráfico de evolução do saldo. Só entram meses que têm transação (mês sem movimento não aparece zerado). Com `?year=AAAA`, considera apenas as transações daquele ano e o acumulado começa do primeiro mês retornado; um `year` fora do formato `AAAA` retorna `400`.

```bash
curl "http://localhost:3333/transactions/monthly-evolution?year=2026"
```
```json
[
  { "month": "2026-11", "income": 4000, "expense": 120, "balance": 3880, "accumulatedBalance": 3880, "totalTransactions": 2 },
  { "month": "2026-12", "income": 4500, "expense": 470.5, "balance": 4029.5, "accumulatedBalance": 7909.5, "totalTransactions": 4 }
]
```

### Orçamentos mensais por categoria
Defina um teto mensal de gasto por categoria e acompanhe quanto já foi usado. A categoria não diferencia maiúsculas/minúsculas (`Alimentação` e `alimentação` são o mesmo orçamento), e só despesas do mês contam — receita na categoria não abate o gasto. `remaining` fica negativo quando o limite estoura, e `exceeded` sinaliza o estouro.

```bash
curl -X POST http://localhost:3333/budgets \
  -H "Content-Type: application/json" \
  -d '{"category":"Alimentação","monthlyLimit":500}'
curl "http://localhost:3333/budgets?month=2026-12"
```
```json
{
  "month": "2026-12",
  "budgets": [
    { "category": "Alimentação", "monthlyLimit": 500, "spent": 550.5, "remaining": -50.5, "usagePercent": 110.1, "exceeded": true }
  ]
}
```
Repetir o `POST` para a mesma categoria atualiza o limite (sem duplicar). `monthlyLimit` deve ser maior que zero (arredondado para centavos); `month` fora de `AAAA-MM` retorna `400` e remover orçamento inexistente retorna `404`.

## Validações e erros
- `title` e `category` são obrigatórios (texto, sem espaços sobrando nas pontas)
- `amount` deve ser um número maior que zero; valores são arredondados para centavos
- `type` aceita apenas `income` ou `expense`; `date` é opcional e deve ser uma data válida
- Filtros inválidos (`type` fora de `income`/`expense`, `month` fora de `AAAA-MM` ou `year` fora de `AAAA`) retornam `400`; idem paginação inválida (`limit` fora de 1–100, `offset` negativo ou valores não inteiros)
- Orçamento: `category` obrigatória e `monthlyLimit` maior que zero; um orçamento por categoria, sem diferenciar maiúsculas/minúsculas
- Erros respondem em JSON no formato `{ "error": "mensagem" }`: `400` para dados inválidos ou JSON malformado, `404` para transação ou rota não encontrada

## Estrutura
```
src/
  controllers/   # entrada HTTP
  routes/        # definição das rotas
  services/      # regras de negócio e validações
  repositories/  # persistência (em memória nesta versão)
  types/         # tipos compartilhados
```

## Autor
Paulo Geovany da Silva Júnior — [LinkedIn](https://www.linkedin.com/in/paulogeovany)
