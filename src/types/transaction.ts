export type TransactionType = 'income' | 'expense';
export interface Transaction { id: string; title: string; amount: number; type: TransactionType; category: string; date: string; createdAt: string; }
export interface CreateTransactionInput { title: string; amount: number; type: TransactionType; category: string; date?: string; }
export interface Budget { category: string; monthlyLimit: number; }
