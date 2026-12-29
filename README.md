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
A API sobe em `http://localhost:3333`. Para produção: `npm run build && npm start`. Testes: `npm test`.

## Endpoints
| Método | Rota | Descrição |
|---|---|---|
| GET | `/health` | Status da API |
| GET | `/transactions` | Lista as transações (filtros opcionais: `?type=income\|expense`, `?category=Nome`, `?month=AAAA-MM`) |
| GET | `/transactions/summary` | Resumo financeiro: receitas, despesas, saldo e totais por categoria (filtro opcional: `?month=AAAA-MM`) |
| GET | `/transactions/:id` | Detalha uma transação |
| POST | `/transactions` | Cria uma transação |
| PUT | `/transactions/:id` | Atualiza uma transação |
| DELETE | `/transactions/:id` | Remove uma transação |

## Exemplo
```bash
curl -X POST http://localhost:3333/transactions \
  -H "Content-Type: application/json" \
  -d '{"title":"Mercado","amount":350,"type":"expense","category":"Alimentação"}'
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

## Validações e erros
- `title` e `category` são obrigatórios (texto, sem espaços sobrando nas pontas)
- `amount` deve ser um número maior que zero; valores são arredondados para centavos
- `type` aceita apenas `income` ou `expense`; `date` é opcional e deve ser uma data válida
- Filtros inválidos (`type` fora de `income`/`expense` ou `month` fora de `AAAA-MM`) retornam `400`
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
