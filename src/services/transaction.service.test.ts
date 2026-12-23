import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { TransactionService, ValidationError } from "./transactionService";

describe("TransactionService", () => {
  it("cria uma transação válida", () => {
    const service = new TransactionService();
    const transaction = service.create({
      title: " Salário ",
      amount: 5000,
      type: "income",
      category: " trabalho ",
      date: "2026-12-01",
    });

    assert.equal(transaction.title, "Salário");
    assert.equal(transaction.category, "trabalho");
    assert.equal(service.list().length, 1);
  });

  it("rejeita título vazio ou só com espaços", () => {
    const service = new TransactionService();
    assert.throws(
      () =>
        service.create({
          title: "   ",
          amount: 10,
          type: "expense",
          category: "mercado",
        }),
      ValidationError,
    );
  });

  it("rejeita valor zero, negativo ou não finito", () => {
    const service = new TransactionService();
    for (const amount of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.throws(
        () =>
          service.create({
            title: "Mercado",
            amount,
            type: "expense",
            category: "mercado",
          }),
        ValidationError,
      );
    }
  });

  it("rejeita datas inválidas ou fora do formato ISO", () => {
    const service = new TransactionService();
    for (const date of ["2026-02-31", "31/12/2026", "não é data"]) {
      assert.throws(
        () =>
          service.create({
            title: "Mercado",
            amount: 10,
            type: "expense",
            category: "mercado",
            date,
          }),
        ValidationError,
      );
    }
  });

  it("aceita data ISO válida e resume receitas e despesas", () => {
    const service = new TransactionService();
    service.create({
      title: "Salário",
      amount: 5000,
      type: "income",
      category: "trabalho",
      date: "2026-12-31",
    });
    service.create({
      title: "Mercado",
      amount: 250.5,
      type: "expense",
      category: "mercado",
    });

    assert.deepEqual(service.summary(), {
      income: 5000,
      expense: 250.5,
      balance: 4749.5,
    });
  });
});
