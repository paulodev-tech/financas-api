import assert from 'node:assert/strict';
import test from 'node:test';
import { TransactionService } from './transactionService';
test('cria transação e calcula o resumo',()=>{
  const s=new TransactionService();
  s.create({title:'Salário',amount:4000,type:'income',category:'Trabalho'});
  s.create({title:'Mercado',amount:350,type:'expense',category:'Alimentação'});
  assert.deepEqual(s.summary(),{income:4000,expense:350,balance:3650,totalTransactions:2});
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
