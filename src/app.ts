import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import budgetRoutes from './routes/budget.routes';
import transactionRoutes from './routes/transaction.routes';
import { AppError } from './services/transactionService';

const app = express();
app.use(cors());
app.use(express.json());
app.get('/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/transactions', transactionRoutes);
app.use('/budgets', budgetRoutes);

// Rota desconhecida responde 404 em JSON, no mesmo formato dos demais erros.
app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Rota não encontrada.' });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) return res.status(err.status).json({ error: err.message });
  // JSON malformado no corpo da requisição é erro do cliente (400), não do servidor.
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ error: 'JSON inválido no corpo da requisição.' });
  }
  console.error(err);
  return res.status(500).json({ error: 'Erro interno do servidor.' });
});

export default app;
