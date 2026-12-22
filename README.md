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
| GET | `/transactions` | Lista as transações |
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
