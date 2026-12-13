import test from 'node:test';import assert from 'node:assert/strict';
import {calculate,dateOnly} from './service.js';
import {invoiceInput,customerInput} from './validation.js';
test('invoice totals are calculated accurately',()=>{assert.deepEqual(calculate([{description:'Work',quantity:2,unitPrice:7500}],1500,500),{items:[{description:'Work',quantity:2,unitPrice:7500,amount:15000}],subtotal:15000,tax:1500,discount:500,totalAmount:16000});});
test('discount cannot create negative invoice',()=>assert.throws(()=>calculate([{quantity:1,unitPrice:1}],0,2)));
test('invoice dates and items are validated',()=>{assert.equal(invoiceInput.safeParse({customerName:'Rahul',invoiceDate:'2026-12-13',dueDate:'2026-12-20',items:[{description:'Web',quantity:1,unitPrice:15000}]}).success,true);assert.equal(invoiceInput.safeParse({customerName:'Rahul',invoiceDate:'2026-12-22',dueDate:'2026-12-20',items:[]}).success,false);});
test('customer requires a name',()=>assert.equal(customerInput.safeParse({customerName:''}).success,false));
test('date conversion preserves UTC day',()=>assert.equal(dateOnly('2026-12-20').toISOString().slice(0,10),'2026-12-20'));
