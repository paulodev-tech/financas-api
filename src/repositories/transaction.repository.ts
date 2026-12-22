import { randomUUID } from "crypto";
import { CreateTransactionInput, Transaction } from "../types/transaction";

/** Repositório em memória: isola a persistência dos services/controllers. */
export class TransactionRepository {
  private transactions: Transaction[] = [];

  findAll(): Transaction[] { return [...this.transactions].sort((a, b) => b.date.localeCompare(a.date)); }

  findById(id: string): Transaction | undefined { return this.transactions.find((t) => t.id === id); }

  create(input: CreateTransactionInput): Transaction {
    const transaction: Transaction = { ...input, id: randomUUID(), createdAt: new Date().toISOString() };
    this.transactions.push(transaction); return transaction;
  }

  update(id: string, input: Partial<CreateTransactionInput>): Transaction | undefined {
    const index = this.transactions.findIndex((t) => t.id === id);
    if (index === -1) return undefined;
    this.transactions[index] = { ...this.transactions[index], ...input };
    return this.transactions[index];
  }

  delete(id: string): boolean {
    const before = this.transactions.length;
    this.transactions = this.transactions.filter((t) => t.id !== id);
    return this.transactions.length < before;
  }
}
