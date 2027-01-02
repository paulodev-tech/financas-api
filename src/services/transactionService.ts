import { BudgetRepository } from '../repositories/budget.repository';
import { TransactionRepository } from '../repositories/transaction.repository';
import type { Budget, CreateTransactionInput, TransactionType } from '../types/transaction';

export class AppError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const MAX_TITLE_LENGTH = 120;
const MAX_CATEGORY_LENGTH = 60;

/**
 * Valida e normaliza a entrada, devolvendo apenas os campos permitidos.
 * Sem isso, valores com tipo errado (ex.: title numérico) quebravam com
 * erro 500, e um update podia sobrescrever campos internos como `id`.
 */
function sanitize(input: unknown, partial: boolean): Partial<CreateTransactionInput> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new AppError(400, 'Envie um objeto JSON com os dados da transação.');
  }
  const data = input as Record<string, unknown>;
  const clean: Partial<CreateTransactionInput> = {};

  if (data.title !== undefined) {
    if (typeof data.title !== 'string' || !data.title.trim()) {
      throw new AppError(400, 'O título é obrigatório.');
    }
    if (data.title.trim().length > MAX_TITLE_LENGTH) {
      throw new AppError(400, `O título deve ter no máximo ${MAX_TITLE_LENGTH} caracteres.`);
    }
    clean.title = data.title.trim();
  }

  if (data.amount !== undefined) {
    if (typeof data.amount !== 'number' || !Number.isFinite(data.amount) || data.amount <= 0) {
      throw new AppError(400, 'O valor deve ser maior que zero.');
    }
    // Arredonda para centavos para o resumo não acumular erro de ponto flutuante.
    const rounded = Math.round(data.amount * 100) / 100;
    if (rounded <= 0) throw new AppError(400, 'O valor deve ser maior que zero.');
    clean.amount = rounded;
  }

  if (data.type !== undefined) {
    if (data.type !== 'income' && data.type !== 'expense') {
      throw new AppError(400, 'Tipo inválido: use income ou expense.');
    }
    clean.type = data.type;
  }

  if (data.category !== undefined) {
    if (typeof data.category !== 'string' || !data.category.trim()) {
      throw new AppError(400, 'A categoria é obrigatória.');
    }
    if (data.category.trim().length > MAX_CATEGORY_LENGTH) {
      throw new AppError(400, `A categoria deve ter no máximo ${MAX_CATEGORY_LENGTH} caracteres.`);
    }
    clean.category = data.category.trim();
  }

  if (data.date !== undefined) {
    if (typeof data.date !== 'string' || Number.isNaN(Date.parse(data.date))) {
      throw new AppError(400, 'Data inválida: use um formato reconhecível, ex.: 2026-12-23.');
    }
    clean.date = new Date(data.date).toISOString();
  }

  if (!partial && (!clean.title || clean.amount === undefined || !clean.type || !clean.category)) {
    throw new AppError(400, 'Preencha título, valor, tipo e categoria.');
  }
  if (partial && Object.keys(clean).length === 0) {
    throw new AppError(400, 'Informe ao menos um campo para atualizar.');
  }
  return clean;
}

function validateMonth(month: string | undefined): void {
  if (month !== undefined && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new AppError(400, 'Filtro month inválido: use o formato AAAA-MM, ex.: 2026-12.');
  }
}

function validateYear(year: string | undefined): void {
  if (year !== undefined && !/^\d{4}$/.test(year)) {
    throw new AppError(400, 'Filtro year inválido: use o formato AAAA, ex.: 2026.');
  }
}

const MAX_LIMIT = 100;

/**
 * Converte um parâmetro de paginação vindo da query string (texto) ou de
 * chamada interna (número) para inteiro, rejeitando com 400 qualquer valor
 * que não seja um inteiro dentro da faixa permitida — sem isso, `limit=abc`
 * ou `limit=-5` virariam `NaN`/fatia vazia silenciosamente.
 */
function parsePaginationValue(
  value: string | number | undefined,
  name: 'limit' | 'offset',
  min: number,
  max?: number,
): number | undefined {
  if (value === undefined) return undefined;
  const parsed = typeof value === 'string'
    ? (/^\d+$/.test(value.trim()) ? Number(value.trim()) : Number.NaN)
    : value;
  if (!Number.isInteger(parsed) || parsed < min || (max !== undefined && parsed > max)) {
    const range = max === undefined ? `inteiro maior ou igual a ${min}` : `inteiro entre ${min} e ${max}`;
    throw new AppError(400, `Parâmetro ${name} inválido: use um ${range}.`);
  }
  return parsed;
}

export class TransactionService {
  constructor(private repo = new TransactionRepository(), private budgets = new BudgetRepository()) {}

  list(filters: { type?: string; category?: string; month?: string; limit?: string | number; offset?: string | number } = {}) {
    return this.listPaginated(filters).transactions;
  }

  /**
   * Listagem com paginação opcional (`limit`/`offset`), mantendo a ordem
   * decrescente por data e os filtros de tipo/categoria/mês. Sem `limit`,
   * devolve tudo a partir de `offset` (comportamento anterior à paginação).
   * `total` é a quantidade após os filtros, antes do corte da página, para
   * o cliente saber quantas páginas existem.
   */
  listPaginated(filters: { type?: string; category?: string; month?: string; limit?: string | number; offset?: string | number } = {}) {
    const { type, category, month } = filters;
    if (type !== undefined && type !== 'income' && type !== 'expense') {
      throw new AppError(400, 'Filtro type inválido: use income ou expense.');
    }
    validateMonth(month);
    const limit = parsePaginationValue(filters.limit, 'limit', 1, MAX_LIMIT);
    const offset = parsePaginationValue(filters.offset, 'offset', 0) ?? 0;
    const wantedCategory = category?.trim().toLowerCase();
    const filtered = this.repo.list().filter((t) =>
      (type === undefined || t.type === (type as TransactionType)) &&
      (!wantedCategory || t.category.toLowerCase() === wantedCategory) &&
      (month === undefined || t.date.startsWith(month)),
    );
    return {
      transactions: filtered.slice(offset, limit === undefined ? undefined : offset + limit),
      total: filtered.length,
      limit: limit ?? null,
      offset,
    };
  }

  /**
   * Exporta as transações em CSV (sem paginação: vai tudo que passar nos
   * filtros de tipo/categoria/mês, na mesma ordem da listagem). Campos com
   * vírgula, aspas ou quebra de linha vão entre aspas, com aspas internas
   * duplicadas (RFC 4180); título/categoria começando com `=`, `+`, `-` ou
   * `@` ganha um apóstrofo na frente para a planilha não executá-lo como
   * fórmula. O BOM inicial faz o Excel abrir os acentos em UTF-8.
   */
  exportCsv(filters: { type?: string; category?: string; month?: string } = {}): string {
    const escape = (value: string): string => {
      const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
      return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
    };
    const lines = ['id,title,amount,type,category,date'];
    for (const t of this.list(filters)) {
      lines.push([t.id, escape(t.title), t.amount.toFixed(2), t.type, escape(t.category), t.date].join(','));
    }
    return `\uFEFF${lines.join('\r\n')}\r\n`;
  }

  get(id: string) {
    const tx = this.repo.findById(id);
    if (!tx) throw new AppError(404, 'Transação não encontrada.');
    return tx;
  }

  create(input: CreateTransactionInput) {
    return this.repo.create(sanitize(input, false) as CreateTransactionInput);
  }

  update(id: string, input: Partial<CreateTransactionInput>) {
    const tx = this.repo.update(id, sanitize(input, true));
    if (!tx) throw new AppError(404, 'Transação não encontrada.');
    return tx;
  }

  delete(id: string) {
    if (!this.repo.delete(id)) throw new AppError(404, 'Transação não encontrada.');
  }

  summary(filters: { month?: string } = {}) {
    const { month } = filters;
    validateMonth(month);
    const txs = this.repo.list().filter((t) => month === undefined || t.date.startsWith(month));
    const round = (v: number) => Math.round(v * 100) / 100;

    let income = 0;
    let expense = 0;
    // Agrupa por categoria sem diferenciar maiúsculas/minúsculas, como o
    // filtro `category` da listagem. Percorre da mais antiga para a mais
    // recente (list() vem em ordem decrescente) para o nome exibido ser o
    // da ocorrência mais antiga, de forma determinística.
    const byCategoryMap = new Map<string, { category: string; income: number; expense: number; totalTransactions: number }>();
    for (const t of [...txs].reverse()) {
      const key = t.category.trim().toLowerCase();
      let group = byCategoryMap.get(key);
      if (!group) {
        group = { category: t.category.trim(), income: 0, expense: 0, totalTransactions: 0 };
        byCategoryMap.set(key, group);
      }
      if (t.type === 'income') {
        income += t.amount;
        group.income += t.amount;
      } else {
        expense += t.amount;
        group.expense += t.amount;
      }
      group.totalTransactions += 1;
    }

    const byCategory = [...byCategoryMap.values()]
      .sort((a, b) => a.category.localeCompare(b.category, 'pt-BR'))
      .map((g) => ({
        category: g.category,
        income: round(g.income),
        expense: round(g.expense),
        balance: round(g.income - g.expense),
        totalTransactions: g.totalTransactions,
      }));

    return {
      month: month ?? null,
      income: round(income),
      expense: round(expense),
      balance: round(income - expense),
      totalTransactions: txs.length,
      byCategory,
    };
  }

  /**
   * Evolução mês a mês: totais de cada mês em ordem cronológica, com o
   * saldo acumulado até aquele mês. Só entram meses que têm transação
   * (mês sem movimento não aparece zerado). Com `year`, considera apenas
   * as transações daquele ano e o acumulado começa do primeiro mês
   * retornado.
   */
  monthlyEvolution(filters: { year?: string } = {}) {
    const { year } = filters;
    validateYear(year);
    const round = (v: number) => Math.round(v * 100) / 100;

    const byMonthMap = new Map<string, { month: string; income: number; expense: number; totalTransactions: number }>();
    for (const t of this.repo.list()) {
      if (year !== undefined && !t.date.startsWith(`${year}-`)) continue;
      const month = t.date.slice(0, 7);
      let group = byMonthMap.get(month);
      if (!group) {
        group = { month, income: 0, expense: 0, totalTransactions: 0 };
        byMonthMap.set(month, group);
      }
      if (t.type === 'income') group.income += t.amount;
      else group.expense += t.amount;
      group.totalTransactions += 1;
    }

    let accumulated = 0;
    return [...byMonthMap.values()]
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((g) => {
        accumulated += g.income - g.expense;
        return {
          month: g.month,
          income: round(g.income),
          expense: round(g.expense),
          balance: round(g.income - g.expense),
          accumulatedBalance: round(accumulated),
          totalTransactions: g.totalTransactions,
        };
      });
  }

  /**
   * Define (ou atualiza) o orçamento mensal de uma categoria. O limite é
   * arredondado para centavos, como os valores das transações, e precisa
   * continuar maior que zero depois do arredondamento.
   */
  setBudget(input: unknown): { budget: Budget; created: boolean } {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new AppError(400, 'Envie um objeto JSON com category e monthlyLimit.');
    }
    const data = input as Record<string, unknown>;
    if (typeof data.category !== 'string' || !data.category.trim()) {
      throw new AppError(400, 'A categoria é obrigatória.');
    }
    if (data.category.trim().length > MAX_CATEGORY_LENGTH) {
      throw new AppError(400, `A categoria deve ter no máximo ${MAX_CATEGORY_LENGTH} caracteres.`);
    }
    if (typeof data.monthlyLimit !== 'number' || !Number.isFinite(data.monthlyLimit) || data.monthlyLimit <= 0) {
      throw new AppError(400, 'O limite mensal deve ser maior que zero.');
    }
    const monthlyLimit = Math.round(data.monthlyLimit * 100) / 100;
    if (monthlyLimit <= 0) throw new AppError(400, 'O limite mensal deve ser maior que zero.');
    return this.budgets.upsert({ category: data.category.trim(), monthlyLimit });
  }

  /**
   * Situação dos orçamentos em um mês (padrão: mês atual): quanto já foi
   * gasto em despesas da categoria naquele mês, quanto resta do limite
   * (negativo quando estoura), o percentual usado e se o limite foi
   * ultrapassado. Receitas da categoria não abatem o gasto.
   */
  listBudgets(filters: { month?: string } = {}) {
    validateMonth(filters.month);
    const month = filters.month ?? new Date().toISOString().slice(0, 7);
    const round = (v: number) => Math.round(v * 100) / 100;
    const expenses = this.repo.list().filter((t) => t.type === 'expense' && t.date.startsWith(month));
    return {
      month,
      budgets: this.budgets.list().map((budget) => {
        const key = budget.category.trim().toLowerCase();
        const spent = round(expenses
          .filter((t) => t.category.trim().toLowerCase() === key)
          .reduce((sum, t) => sum + t.amount, 0));
        return {
          category: budget.category,
          monthlyLimit: budget.monthlyLimit,
          spent,
          remaining: round(budget.monthlyLimit - spent),
          usagePercent: round((spent / budget.monthlyLimit) * 100),
          exceeded: spent > budget.monthlyLimit,
        };
      }),
    };
  }

  deleteBudget(category: string) {
    if (!this.budgets.delete(category)) throw new AppError(404, 'Orçamento não encontrado.');
  }
}
