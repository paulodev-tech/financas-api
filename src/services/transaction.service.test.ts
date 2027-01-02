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
  // Fora de ordem de propósito: a resposta deve vir do mês mais antigo ao mais recente.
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
  // Com filtro de ano, o acumulado começa do primeiro mês retornado.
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
test('paginação corta a listagem com limit/offset e informa o total filtrado',()=>{
  const s=new TransactionService();
  for(let day=1;day<=5;day++){
    s.create({title:`Despesa ${day}`,amount:day*10,type:'expense',category:'Teste',date:`2026-12-0${day}`});
  }
  s.create({title:'Salário',amount:4000,type:'income',category:'Trabalho',date:'2026-12-06'});
  // Ordem decrescente por data: a primeira página traz as mais recentes.
  const page=s.listPaginated({type:'expense',limit:2,offset:1});
  assert.deepEqual(page.transactions.map((t)=>t.title),['Despesa 4','Despesa 3']);
  assert.equal(page.total,5);
  assert.equal(page.limit,2);
  assert.equal(page.offset,1);
  // Valores como texto, do jeito que chegam da query string.
  assert.deepEqual(s.list({limit:'2'}).map((t)=>t.title),['Salário','Despesa 5']);
  // Sem limit, devolve tudo a partir do offset; offset além do fim é página vazia, não erro.
  assert.equal(s.list({offset:4}).length,2);
  assert.deepEqual(s.listPaginated({offset:99}),{transactions:[],total:6,limit:null,offset:99});
  assert.equal(s.list().length,6);
});
test('paginação rejeita limit/offset inválidos com erro 400',()=>{
  const s=new TransactionService();
  s.create({title:'Mercado',amount:100,type:'expense',category:'Alimentação'});
  for(const limit of ['0','-1','abc','1.5','101','',0,-3,2.5,101]){
    assert.throws(()=>s.list({limit}),(err:unknown)=>{
      assert.equal((err as {status:number}).status,400);
      assert.match((err as Error).message,/Parâmetro limit inválido/);
      return true;
    },`limit=${JSON.stringify(limit)} deveria ser rejeitado`);
  }
  for(const offset of ['-1','abc','0.5','',-1,1.5]){
    assert.throws(()=>s.list({offset}),(err:unknown)=>{
      assert.equal((err as {status:number}).status,400);
      assert.match((err as Error).message,/Parâmetro offset inválido/);
      return true;
    },`offset=${JSON.stringify(offset)} deveria ser rejeitado`);
  }
  // Nos limites da faixa é aceito.
  assert.equal(s.list({limit:100,offset:0}).length,1);
});
test('exportação CSV respeita filtros e escapa vírgulas, aspas e fórmulas',()=>{
  const s=new TransactionService();
  s.create({title:'Salário',amount:4500,type:'income',category:'Trabalho',date:'2026-12-05'});
  s.create({title:'Mercado, feira e "extras"',amount:350.5,type:'expense',category:'Alimentação',date:'2026-12-10'});
  s.create({title:'=SOMA(A1:A2)',amount:10,type:'expense',category:'Teste',date:'2026-11-01'});
  const csv=s.exportCsv({type:'expense',month:'2026-12'});
  const lines=csv.replace(/^\uFEFF/,'').trimEnd().split('\r\n');
  assert.ok(csv.startsWith('\uFEFF')); // BOM p/ Excel abrir acentos em UTF-8
  assert.equal(lines[0],'id,title,amount,type,category,date');
  assert.equal(lines.length,2); // só a despesa de dezembro passa nos filtros
  assert.match(lines[1],/,"Mercado, feira e ""extras""",350\.50,expense,Alimentação,2026-12-10/);
  // Título que parece fórmula ganha apóstrofo para a planilha não executá-lo.
  assert.match(s.exportCsv(),/,'=SOMA\(A1:A2\),10\.00,expense,Teste,/);
  // Sem transações, exporta só o cabeçalho.
  assert.equal(new TransactionService().exportCsv(),'\uFEFFid,title,amount,type,category,date\r\n');
});
test('exportação CSV rejeita filtros inválidos com erro 400',()=>{
  const s=new TransactionService();
  for(const filters of [{type:'outro'},{month:'2026-13'}]){
    assert.throws(()=>s.exportCsv(filters),(err:unknown)=>{
      assert.equal((err as {status:number}).status,400);
      return true;
    });
  }
});
test('orçamento mensal acompanha gasto, restante, percentual e estouro no mês',()=>{
  const s=new TransactionService();
  assert.equal(s.setBudget({category:'Alimentação',monthlyLimit:500}).created,true);
  s.create({title:'Mercado',amount:350.5,type:'expense',category:'alimentação',date:'2026-12-10'});
  s.create({title:'Feira',amount:200,type:'expense',category:'Alimentação',date:'2026-12-11'});
  // Fora do mês e receita da categoria não contam como gasto do orçamento.
  s.create({title:'Mercado nov',amount:999,type:'expense',category:'Alimentação',date:'2026-11-10'});
  s.create({title:'Reembolso',amount:100,type:'income',category:'Alimentação',date:'2026-12-12'});
  assert.deepEqual(s.listBudgets({month:'2026-12'}),{
    month:'2026-12',
    budgets:[{category:'Alimentação',monthlyLimit:500,spent:550.5,remaining:-50.5,usagePercent:110.1,exceeded:true}],
  });
  // Mês sem gasto: orçamento aparece zerado, sem estouro.
  assert.deepEqual(s.listBudgets({month:'2027-02'}).budgets,
    [{category:'Alimentação',monthlyLimit:500,spent:0,remaining:500,usagePercent:0,exceeded:false}]);
});
test('orçamento da mesma categoria atualiza o limite sem duplicar e valida a entrada',()=>{
  const s=new TransactionService();
  s.setBudget({category:'Moradia',monthlyLimit:1500});
  const updated=s.setBudget({category:' moradia ',monthlyLimit:1600.555});
  assert.equal(updated.created,false);
  assert.deepEqual(updated.budget,{category:'moradia',monthlyLimit:1600.56});
  assert.equal(s.listBudgets({month:'2026-12'}).budgets.length,1);
  for(const input of [{category:'',monthlyLimit:100},{category:'X'},{category:'X',monthlyLimit:0},
    {category:'X',monthlyLimit:-5},{category:'X',monthlyLimit:'100'},{category:'X',monthlyLimit:0.001},null,'x']){
    assert.throws(()=>s.setBudget(input),(err:unknown)=>{
      assert.equal((err as {status:number}).status,400);
      return true;
    },`input=${JSON.stringify(input)} deveria ser rejeitado`);
  }
});
test('remover orçamento existente funciona e inexistente retorna 404',()=>{
  const s=new TransactionService();
  s.setBudget({category:'Lazer',monthlyLimit:300});
  s.deleteBudget('lazer');
  assert.deepEqual(s.listBudgets({month:'2026-12'}).budgets,[]);
  assert.throws(()=>s.deleteBudget('Lazer'),(err:unknown)=>{
    assert.equal((err as {status:number}).status,404);
    return true;
  });
  assert.throws(()=>s.listBudgets({month:'2026-13'}),/Filtro month inválido/);
});
