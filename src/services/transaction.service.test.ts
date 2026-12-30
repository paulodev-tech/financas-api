import assert from 'node:assert/strict';
import test from 'node:test';
import { TransactionService } from './transactionService';
test('cria transação e calcula o resumo',()=>{
  const s=new TransactionService();
  s.create({title:'Salário',amount:4000,type:'income',category:'Trabalho'});
  s.create({title:'Mercado',amount:350,type:'expense',category:'Alimentação'});
  assert.deepEqual(s.summary(),{
    month:null,income:4000,expense:350,balance:3650,totalTransactions:2,
    byCategory:[
      {category:'Alimentação',income:0,expense:350,balance:-350,totalTransactions:1},
      {category:'Trabalho',income:4000,expense:0,balance:4000,totalTransactions:1},
    ],
  });
});
test('rejeita valor inválido',()=>{
  const s=new TransactionService();
  assert.throws(()=>s.create({title:'X',amount:0,type:'expense',category:'Teste'}));
});
test('rejeita título com tipo errado sem quebrar',()=>{
  const s=new TransactionService();
  assert.throws(
    ()=>s.create({title:123,amount:10,type:'expense',category:'Teste'} as never),
    /título é obrigatório/,
  );
});
test('rejeita data inválida e aceita data válida normalizando para ISO',()=>{
  const s=new TransactionService();
  assert.throws(
    ()=>s.create({title:'X',amount:10,type:'expense',category:'Teste',date:'não-é-data'}),
    /Data inválida/,
  );
  const tx=s.create({title:'X',amount:10,type:'expense',category:'Teste',date:'2026-12-23'});
  assert.equal(tx.date,'2026-12-23T00:00:00.000Z');
});
test('update apara espaços e não permite trocar o id',()=>{
  const s=new TransactionService();
  const tx=s.create({title:'Mercado',amount:100,type:'expense',category:'Alimentação'});
  const updated=s.update(tx.id,{title:'  Feira  ',id:'outro-id'} as never);
  assert.equal(updated.title,'Feira');
  assert.equal(updated.id,tx.id);
});
test('update sem nenhum campo válido é rejeitado',()=>{
  const s=new TransactionService();
  const tx=s.create({title:'Mercado',amount:100,type:'expense',category:'Alimentação'});
  assert.throws(()=>s.update(tx.id,{}),/ao menos um campo/);
});
test('buscar id inexistente retorna erro 404',()=>{
  const s=new TransactionService();
  assert.throws(()=>s.get('inexistente'),(err:unknown)=>{
    assert.equal((err as {status:number}).status,404);
    return true;
  });
});
test('valores são arredondados para centavos no resumo',()=>{
  const s=new TransactionService();
  s.create({title:'A',amount:0.1,type:'income',category:'Teste'});
  s.create({title:'B',amount:0.2,type:'income',category:'Teste'});
  assert.equal(s.summary().income,0.3);
});
test('filtra a listagem por tipo, categoria e mês',()=>{
  const s=new TransactionService();
  s.create({title:'Salário',amount:4000,type:'income',category:'Trabalho',date:'2026-12-05'});
  s.create({title:'Mercado',amount:350,type:'expense',category:'Alimentação',date:'2026-12-10'});
  s.create({title:'Feira',amount:120,type:'expense',category:'alimentação',date:'2026-11-10'});
  assert.equal(s.list({type:'expense'}).length,2);
  assert.equal(s.list({category:'Alimentação'}).length,2);
  assert.deepEqual(s.list({month:'2026-12'}).map((t)=>t.title),['Mercado','Salário']);
  assert.equal(s.list({type:'expense',month:'2026-12'}).length,1);
});
test('rejeita filtros inválidos com erro 400',()=>{
  const s=new TransactionService();
  assert.throws(()=>s.list({type:'outro'}),/Filtro type inválido/);
  assert.throws(()=>s.list({month:'2026-13'}),/Filtro month inválido/);
  assert.throws(()=>s.list({month:'12/2026'}),/Filtro month inválido/);
});
test('resumo agrupa totais por categoria sem diferenciar maiúsculas',()=>{
  const s=new TransactionService();
  s.create({title:'Salário',amount:4000,type:'income',category:'Trabalho',date:'2026-12-05'});
  s.create({title:'Freela',amount:500,type:'income',category:'trabalho',date:'2026-12-06'});
  s.create({title:'Mercado',amount:350,type:'expense',category:'Alimentação',date:'2026-12-10'});
  s.create({title:'Feira',amount:120.5,type:'expense',category:'alimentação',date:'2026-12-11'});
  s.create({title:'Reembolso',amount:50,type:'income',category:'Alimentação',date:'2026-12-12'});
  const summary=s.summary();
  assert.equal(summary.income,4550);
  assert.equal(summary.expense,470.5);
  assert.equal(summary.balance,4079.5);
  assert.deepEqual(summary.byCategory,[
    {category:'Alimentação',income:50,expense:470.5,balance:-420.5,totalTransactions:3},
    {category:'Trabalho',income:4500,expense:0,balance:4500,totalTransactions:2},
  ]);
});
test('resumo filtra por mês e mês sem transações retorna zeros',()=>{
  const s=new TransactionService();
  s.create({title:'Salário',amount:4000,type:'income',category:'Trabalho',date:'2026-12-05'});
  s.create({title:'Mercado',amount:350,type:'expense',category:'Alimentação',date:'2026-12-10'});
  s.create({title:'Feira',amount:120,type:'expense',category:'Alimentação',date:'2026-11-10'});
  assert.deepEqual(s.summary({month:'2026-11'}),{
    month:'2026-11',income:0,expense:120,balance:-120,totalTransactions:1,
    byCategory:[{category:'Alimentação',income:0,expense:120,balance:-120,totalTransactions:1}],
  });
  assert.deepEqual(s.summary({month:'2027-01'}),{
    month:'2027-01',income:0,expense:0,balance:0,totalTransactions:0,byCategory:[],
  });
});
test('resumo rejeita mês inválido com erro 400',()=>{
  const s=new TransactionService();
  for(const month of ['2026-13','12/2026','2026-1','dezembro']){
    assert.throws(()=>s.summary({month}),(err:unknown)=>{
      assert.equal((err as {status:number}).status,400);
      assert.match((err as Error).message,/Filtro month inválido/);
      return true;
    });
  }
});
test('evolução mensal agrupa por mês em ordem cronológica com saldo acumulado',()=>{
  const s=new TransactionService();
  s.create({title:'Salário jan',amount:4000,type:'income',category:'Trabalho',date:'2027-01-05'});
  s.create({title:'Mercado',amount:350.25,type:'expense',category:'Alimentação',date:'2026-12-10'});
  s.create({title:'Salário dez',amount:4000,type:'income',category:'Trabalho',date:'2026-12-05'});
  s.create({title:'Aluguel',amount:1200,type:'expense',category:'Moradia',date:'2027-01-10'});
  assert.deepEqual(s.monthlyEvolution(),[
    {month:'2026-12',income:4000,expense:350.25,balance:3649.75,accumulatedBalance:3649.75,totalTransactions:2},
    {month:'2027-01',income:4000,expense:1200,balance:2800,accumulatedBalance:6449.75,totalTransactions:2},
  ]);
});
test('evolução mensal filtra por ano e ano sem transações retorna lista vazia',()=>{
  const s=new TransactionService();
  s.create({title:'Salário',amount:4000,type:'income',category:'Trabalho',date:'2026-12-05'});
  s.create({title:'Salário',amount:4200,type:'income',category:'Trabalho',date:'2027-01-05'});
  assert.deepEqual(s.monthlyEvolution({year:'2027'}),[
    {month:'2027-01',income:4200,expense:0,balance:4200,accumulatedBalance:4200,totalTransactions:1},
  ]);
  assert.deepEqual(s.monthlyEvolution({year:'2025'}),[]);
  assert.deepEqual(new TransactionService().monthlyEvolution(),[]);
});
test('evolução mensal rejeita ano inválido com erro 400',()=>{
  const s=new TransactionService();
  for(const year of ['26','2026-12','ano','20261']){
    assert.throws(()=>s.monthlyEvolution({year}),(err:unknown)=>{
      assert.equal((err as {status:number}).status,400);
      assert.match((err as Error).message,/Filtro year inválido/);
      return true;
    });
  }
});
