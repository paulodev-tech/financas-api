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
| GET | `/transactions` | Lista as transações (filtros opcionais: `?type=income\|expense`, `?category=Nome` e `?month=AAAA-MM`) |
| GET | `/transactions/summary` | Resumo (receitas, despesas, saldo) |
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

## Validações e erros
- `title` e `category` são obrigatórios (texto, sem espaços sobrando nas pontas)
- `amount` deve ser um número maior que zero; valores são arredondados para centavos
- `type` aceita apenas `income` ou `expense`; `date` é opcional e deve ser uma data válida
- Filtros inválidos na listagem (`type` fora de `income`/`expense` ou `month` fora do formato `AAAA-MM`) retornam `400`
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
