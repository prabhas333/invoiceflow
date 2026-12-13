import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import * as svc from './service.js';
import {customerInput,itemInput,status,date,id,money} from './validation.js';
import { prisma } from './db.js';
import {createPdfBuffer} from './pdf.js';
const ref=z.string().min(1);
const customerFields=customerInput.shape;
const invoiceFields={customerId:id.optional(),customerName:z.string().min(1).optional(),createCustomer:z.boolean().optional(),invoiceDate:date,dueDate:date,items:z.array(itemInput).min(1),tax:money.optional(),discount:money.optional(),notes:z.string().nullable().optional(),paymentStatus:status.optional()};
const result=async fn=>{try{const data=await fn();return {content:[{type:'text',text:JSON.stringify(data)}],structuredContent: Array.isArray(data) ? {items:JSON.parse(JSON.stringify(data))} : JSON.parse(JSON.stringify(data))};}catch(e){return {isError:true,content:[{type:'text',text:e.message}]};}};
export function buildMcpServer(userId){
 const server=new McpServer({name:'invoiceflow',version:'1.0.0'});
 const add=(name,description,schema,handler)=>server.tool(name,description,schema,(args)=>result(()=>handler(args)));
 add('create_customer','Persist a new customer',customerFields,a=>svc.createCustomer(userId,a));
 add('get_customer','Get a customer belonging to this account',{customerId:id},a=>svc.getCustomer(userId,a.customerId));
 add('list_customers','Find saved customers',{query:z.string().optional()},a=>svc.listCustomers(userId,a.query));
 add('update_customer','Edit an existing customer',{customerId:id,...Object.fromEntries(Object.entries(customerFields).map(([k,v])=>[k,v.optional()]))},({customerId,...data})=>svc.updateCustomer(userId,customerId,data));
 add('delete_customer','Delete a customer with no attached invoices',{customerId:id},a=>svc.deleteCustomer(userId,a.customerId));
 add('create_invoice','Create and persist a calculated invoice',invoiceFields,a=>svc.createInvoice(userId,a));
 add('get_invoice','Look up invoice by UUID or invoice number',{reference:ref},a=>svc.getInvoice(userId,a.reference));
 add('list_invoices','Filter invoices by customer, status, number, or date range',{customerName:z.string().optional(),invoiceNumber:z.string().optional(),paymentStatus:status.optional(),dateFrom:date.optional(),dateTo:date.optional()},a=>svc.listInvoices(userId,a));
 add('update_invoice','Edit an existing invoice by UUID or number',{reference:ref,...Object.fromEntries(Object.entries(invoiceFields).map(([k,v])=>[k,v.optional()]))},({reference,...data})=>svc.updateInvoice(userId,reference,data));
 add('delete_invoice','Delete an invoice owned by this account',{reference:ref},a=>svc.deleteInvoice(userId,a.reference));
 add('mark_invoice_as_paid','Set invoice status to PAID',{reference:ref},a=>svc.markPaid(userId,a.reference));
 add('get_invoice_summary','Return live invoice counts and totals',{},()=>svc.summary(userId));
 add('generate_invoice_pdf','Generate a real invoice PDF and provide its base64 data',{reference:ref},async a=>{const invoice=await svc.getInvoice(userId,a.reference);const business=await prisma.user.findUnique({where:{id:userId}});const pdf=await createPdfBuffer(invoice,business);return {filename:`${invoice.invoiceNumber}.pdf`,mimeType:'application/pdf',base64:pdf.toString('base64')};});
 return server;
}
export async function handleMcp(req,res,userId){
 const server=buildMcpServer(userId);
 const transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined});
 res.on('close',()=>{transport.close().catch(()=>{});server.close().catch(()=>{});});
 await server.connect(transport);
 await transport.handleRequest(req,res,req.body);
}
