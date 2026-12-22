import { TransactionRepository } from "../repositories/transaction.repository";
import { CreateTransactionInput, Transaction, TransactionSummary } from "../types/transaction";

export class ValidationError extends Error {}

function validate(input: Partial<CreateTransactionInput>, partial = false): void {
  if (!partial || input.title !== undefined) { if (!input.title?.trim()) throw new ValidationError("title é obrigatório"); }
  if (!partial || input.amount !== undefined) { if (typeof input.amount !== "number" || !(input.amount > 0)) throw new ValidationError("amount deve ser um número maior que zero"); }
  if (!partial || input.type !== undefined) { if (input.type !== "income" && input.type !== "expense") throw new ValidationError("type deve ser income ou expense"); }
  if (!partial || input.category !== undefined) { if (!input.category?.trim()) throw new ValidationError("category é obrigatória"); }
}

export class TransactionService {
  constructor(private repository = new TransactionRepository()) {}

  list(): Transaction[] { return this.repository.findAll(); }
  getById(id: string): Transaction | undefined { return this.repository.findById(id); }

  create(input: CreateTransactionInput): Transaction {
    validate(input);
    return this.repository.create({ ...input, date: input.date ?? new Date().toISOString() });
  }

  update(id: string, input: Partial<CreateTransactionInput>): Transaction | undefined { validate(input, true); return this.repository.update(id, input); }
  delete(id: string): boolean { return this.repository.delete(id); }

  summary(): TransactionSummary {
    const all = this.repository.findAll();
    const income = all.filter((t) => t.type === "income").reduce((sum, t) => sum + t.amount, 0);
    const expense = all.filter((t) => t.type === "expense").reduce((sum, t) => sum + t.amount, 0);
    return { income, expense, balance: income - expense, total: all.length };
  }
}
