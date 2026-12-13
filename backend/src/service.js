import { prisma } from './db.js';
import {customerInput, invoiceInput, invoicePatch, id, status} from './validation.js';
export class AppError extends Error { constructor(message,code=400){super(message);this.status=code;} }
const fail = (msg,code=400)=>{throw new AppError(msg,code);};
const parsed=(schema,v)=>schema.parse(v);
const invInclude={customer:true,items:true};
const currency = n=>Math.round((n+Number.EPSILON)*100)/100;
export function calculate(items,tax=0,discount=0){
 const withAmounts=items.map(x=>({...x,amount:currency(x.quantity*x.unitPrice)}));
 const subtotal=currency(withAmounts.reduce((s,x)=>s+x.amount,0));
 const totalAmount=currency(subtotal+tax-discount);
 if(totalAmount<0) fail('Discount cannot exceed subtotal plus tax');
 return {items:withAmounts,subtotal,tax:currency(tax),discount:currency(discount),totalAmount};
}
export function dateOnly(d){return new Date(d+'T00:00:00.000Z');}
function filterInvoice(userId,ref){return {userId,OR:[{id:ref},{invoiceNumber:ref}]};}
export async function createCustomer(userId,input){return prisma.customer.create({data:{...parsed(customerInput,input),userId}});}
export async function getCustomer(userId,customerId){return await prisma.customer.findFirst({where:{id:parsed(id,customerId),userId}}) || fail('Customer not found',404);}
export async function listCustomers(userId,query=''){return prisma.customer.findMany({where:{userId,customerName:{contains:query,mode:'insensitive'}},orderBy:{createdAt:'desc'},take:200});}
export async function updateCustomer(userId,customerId,input){await getCustomer(userId,customerId);return prisma.customer.update({where:{id:customerId},data:parsed(customerInput.partial(),input)});}
export async function deleteCustomer(userId,customerId){await getCustomer(userId,customerId);if(await prisma.invoice.count({where:{customerId,userId}}))fail('Customer has invoices; delete or reassign invoices first',409);await prisma.customer.delete({where:{id:customerId}});return {deleted:true,id:customerId};}
async function resolveCustomer(tx,userId,data){
 if(data.customerId){const c=await tx.customer.findFirst({where:{id:data.customerId,userId}});return c?.id||fail('Customer not found',404);}
 const matches=await tx.customer.findMany({where:{userId,customerName:{equals:data.customerName,mode:'insensitive'}},take:2});
 if(matches.length>1)fail('Multiple customers share this name; use customerId',409);
 if(matches.length===1)return matches[0].id;
 if(!data.createCustomer)fail('Customer not found. Set createCustomer=true to add customer.',404);
 return (await tx.customer.create({data:{userId,customerName:data.customerName}})).id;
}
export async function createInvoice(userId,input){
 const data=parsed(invoiceInput,input);const totals=calculate(data.items,data.tax,data.discount);
 return prisma.$transaction(async tx=>{
  const customerId=await resolveCustomer(tx,userId,data);
  const owner=await tx.user.findUniqueOrThrow({where:{id:userId},select:{plan:true}});
  if(owner.plan==='FREE'){const count=await tx.invoice.count({where:{userId}});if(count>=20)fail('Free plan limit is 20 invoices. Upgrade to continue.',403);}
  const user=await tx.user.update({where:{id:userId},data:{invoiceSequence:{increment:1}},select:{invoiceSequence:true,invoicePrefix:true}});
  const invoiceNumber=`${user.invoicePrefix}-${String(user.invoiceSequence).padStart(6,'0')}`;
  return tx.invoice.create({data:{userId,customerId,invoiceNumber,invoiceDate:dateOnly(data.invoiceDate),dueDate:dateOnly(data.dueDate),subtotal:totals.subtotal,tax:totals.tax,discount:totals.discount,totalAmount:totals.totalAmount,paymentStatus:data.paymentStatus,notes:data.notes,items:{create:totals.items}},include:invInclude});
 });
}
export async function getInvoice(userId,reference){return await prisma.invoice.findFirst({where:filterInvoice(userId,reference),include:invInclude})||fail('Invoice not found',404);}
export async function listInvoices(userId,filters={}){
 const {customerName,invoiceNumber,paymentStatus,dateFrom,dateTo}=filters;
 if(paymentStatus)parsed(status,paymentStatus);
 if(dateFrom && dateTo && dateFrom>dateTo)fail('Invalid date range');
 return prisma.invoice.findMany({where:{userId,...(invoiceNumber?{invoiceNumber:{contains:invoiceNumber,mode:'insensitive'}}:{}),...(paymentStatus?{paymentStatus}:{}),...(customerName?{customer:{customerName:{contains:customerName,mode:'insensitive'}}}:{}),...(dateFrom||dateTo?{invoiceDate:{...(dateFrom?{gte:dateOnly(dateFrom)}:{}),...(dateTo?{lte:dateOnly(dateTo)}:{})}}:{})},include:invInclude,orderBy:{createdAt:'desc'},take:200});
}
export async function updateInvoice(userId,ref,input){
 const patch=parsed(invoicePatch,input);const current=await getInvoice(userId,ref);
 const combined={customerId:patch.customerId ?? current.customerId,invoiceDate:patch.invoiceDate ?? current.invoiceDate.toISOString().slice(0,10),dueDate:patch.dueDate ?? current.dueDate.toISOString().slice(0,10),items:patch.items ?? current.items.map(x=>({description:x.description,quantity:Number(x.quantity),unitPrice:Number(x.unitPrice)})),tax:patch.tax ?? Number(current.tax),discount:patch.discount ?? Number(current.discount),notes:patch.notes===undefined?current.notes:patch.notes,paymentStatus:patch.paymentStatus??current.paymentStatus};
 if(patch.customerName){delete combined.customerId;combined.customerName=patch.customerName;combined.createCustomer=patch.createCustomer;}
 const data=parsed(invoiceInput,combined);const totals=calculate(data.items,data.tax,data.discount);
 return prisma.$transaction(async tx=>{
  const customerId=await resolveCustomer(tx,userId,data);
  await tx.invoiceItem.deleteMany({where:{invoiceId:current.id}});
  return tx.invoice.update({where:{id:current.id},data:{customerId,invoiceDate:dateOnly(data.invoiceDate),dueDate:dateOnly(data.dueDate),subtotal:totals.subtotal,tax:totals.tax,discount:totals.discount,totalAmount:totals.totalAmount,notes:data.notes,paymentStatus:data.paymentStatus,items:{create:totals.items}},include:invInclude});
 });
}
export async function deleteInvoice(userId,ref){const inv=await getInvoice(userId,ref);await prisma.invoice.delete({where:{id:inv.id}});return {deleted:true,id:inv.id,invoiceNumber:inv.invoiceNumber};}
export async function markPaid(userId,ref){const inv=await getInvoice(userId,ref);return prisma.invoice.update({where:{id:inv.id},data:{paymentStatus:'PAID'},include:invInclude});}
export async function summary(userId){
 const now=new Date();const utcDate=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()));
 const [totalInvoices,totals,paidInvoices,paidTotals,pendingInvoices,overdueInvoices,recentInvoices]=await Promise.all([
 prisma.invoice.count({where:{userId}}),
 prisma.invoice.aggregate({where:{userId},_sum:{totalAmount:true}}),
 prisma.invoice.count({where:{userId,paymentStatus:'PAID'}}),
 prisma.invoice.aggregate({where:{userId,paymentStatus:'PAID'},_sum:{totalAmount:true}}),
 prisma.invoice.count({where:{userId,paymentStatus:'PENDING',dueDate:{gte:utcDate}}}),
 prisma.invoice.count({where:{userId,OR:[{paymentStatus:'OVERDUE'},{paymentStatus:'PENDING',dueDate:{lt:utcDate}}]}}),
 prisma.invoice.findMany({where:{userId},include:invInclude,orderBy:{createdAt:'desc'},take:5})
 ]);
 return {totalInvoices,totalValue:Number(totals._sum.totalAmount||0),paidInvoices,pendingInvoices,overdueInvoices,paidValue:Number(paidTotals._sum.totalAmount||0),recentInvoices};
}
