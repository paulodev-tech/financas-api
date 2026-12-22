import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { TransactionService, ValidationError } from "./transaction.service";
import { TransactionRepository } from "../repositories/transaction.repository";
import type { CreateTransactionInput } from "../types/transaction";

const makeService = (): TransactionService =>
  new TransactionService(new TransactionRepository());

const validInput: CreateTransactionInput = {
  title: "Salário",
  amount: 5000,
  type: "income",
  category: "trabalho",
  date: "2026-12-01",
};

describe("TransactionService.create", () => {
  it("cria uma transação válida e a persiste no repositório", () => {
    const service = makeService();
    const created = service.create(validInput);
    assert.ok(created.id);
    assert.equal(created.title, "Salário");
    assert.equal(created.amount, 5000);
    assert.equal(created.type, "income");
    assert.equal(created.category, "trabalho");
    assert.equal(created.date, "2026-12-01");
    assert.ok(created.createdAt);
    assert.equal(service.list().length, 1);
    assert.deepEqual(service.getById(created.id), created);
  });

  it("usa a data atual quando nenhuma data é informada", () => {
    const service = makeService();
    const { date: _date, ...withoutDate } = validInput;
    const created = service.create(withoutDate);
    assert.match(created.date, /^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("TransactionService - validação", () => {
  it("rejeita título vazio ou só com espaços", () => {
    const service = makeService();
    assert.throws(
      () => service.create({ ...validInput, title: "   " }),
      (error: unknown) =>
        error instanceof ValidationError && /title é obrigatório/.test(error.message),
    );
    assert.equal(service.list().length, 0);
  });

  it("rejeita valor zero, negativo ou não numérico", () => {
    const service = makeService();
    [0, -10, Number.NaN].forEach((amount) => {
      assert.throws(
        () => service.create({ ...validInput, amount }),
        (error: unknown) =>
          error instanceof ValidationError &&
          /amount deve ser um número maior que zero/.test(error.message),
      );
    });
    assert.equal(service.list().length, 0);
  });

  it("rejeita tipo diferente de income ou expense", () => {
    const service = makeService();
    const invalid = { ...validInput, type: "transfer" } as unknown as CreateTransactionInput;
    assert.throws(
      () => service.create(invalid),
      (error: unknown) =>
        error instanceof ValidationError &&
        /type deve ser 'income' ou 'expense'/.test(error.message),
    );
    assert.equal(service.list().length, 0);
  });

  it("rejeita categoria vazia", () => {
    const service = makeService();
    assert.throws(
      () => service.create({ ...validInput, category: "" }),
      (error: unknown) =>
        error instanceof ValidationError && /category é obrigatória/.test(error.message),
    );
    assert.equal(service.list().length, 0);
  });
});

describe("TransactionService.summary", () => {
  it("calcula income, expense e balance a partir das transações", () => {
    const service = makeService();
    service.create({ title: "Salário", amount: 5000, type: "income", category: "trabalho" });
    service.create({ title: "Freelance", amount: 500, type: "income", category: "trabalho" });
    service.create({ title: "Aluguel", amount: 1500, type: "expense", category: "moradia" });
    service.create({ title: "Mercado", amount: 250.5, type: "expense", category: "alimentação" });
    assert.deepEqual(service.summary(), {
      income: 5500,
      expense: 1750.5,
      balance: 3749.5,
      totalTransactions: 4,
    });
  });

  it("retorna zeros quando não há transações", () => {
    const service = makeService();
    assert.deepEqual(service.summary(), {
      income: 0,
      expense: 0,
      balance: 0,
      totalTransactions: 0,
    });
  });
});
