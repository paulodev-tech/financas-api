import type { Budget } from '../types/transaction';

/**
 * Orçamentos mensais por categoria (em memória nesta versão, como as
 * transações). A chave é a categoria em minúsculas, para "Alimentação" e
 * "alimentação" serem o mesmo orçamento — mesmo critério do filtro
 * `category` e do agrupamento do resumo.
 */
export class BudgetRepository {
  private items = new Map<string, Budget>();

  list(): Budget[] {
    return [...this.items.values()].sort((a, b) => a.category.localeCompare(b.category, 'pt-BR'));
  }

  /** Cria ou atualiza o orçamento da categoria; informa se ele é novo. */
  upsert(budget: Budget): { budget: Budget; created: boolean } {
    const key = budget.category.trim().toLowerCase();
    const created = !this.items.has(key);
    const saved: Budget = { category: budget.category.trim(), monthlyLimit: budget.monthlyLimit };
    this.items.set(key, saved);
    return { budget: saved, created };
  }

  delete(category: string): boolean {
    return this.items.delete(category.trim().toLowerCase());
  }
}
