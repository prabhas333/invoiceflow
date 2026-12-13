import PDFDocument from 'pdfkit';
import { PassThrough } from 'node:stream';
export function createPdfStream(invoice,business){
 const doc=new PDFDocument({size:'A4',margin:48});const stream=new PassThrough();doc.pipe(stream);
 const fmt=n=>'INR '+Number(n).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
 doc.fontSize(24).fillColor('#1d4ed8').text(business.businessName||business.name||'InvoiceFlow');
 doc.fontSize(10).fillColor('#333').text([business.businessEmail,business.businessPhone,business.businessAddress].filter(Boolean).join(' | '));
 doc.moveDown(2);doc.fontSize(19).text('INVOICE');doc.fontSize(11).text(invoice.invoiceNumber);
 doc.moveDown().text(`Bill to: ${invoice.customer.customerName}`);
 for(const x of [invoice.customer.email,invoice.customer.phone,invoice.customer.billingAddress])if(x)doc.text(x);
 doc.moveDown().text(`Invoice date: ${invoice.invoiceDate.toISOString().slice(0,10)}`);
 doc.text(`Due date: ${invoice.dueDate.toISOString().slice(0,10)}`);doc.text(`Status: ${invoice.paymentStatus}`);
 doc.moveDown(1.5);doc.fontSize(10).font('Helvetica-Bold').text('Description                                    Qty       Unit price         Amount');doc.font('Helvetica');doc.moveDown();
 for(const item of invoice.items){if(doc.y>680)doc.addPage();doc.text(`${item.description.slice(0,35)}   x${item.quantity}   ${fmt(item.unitPrice)}   ${fmt(item.amount)}`);doc.moveDown(.4);}
 doc.moveDown().text(`Subtotal: ${fmt(invoice.subtotal)}`,{align:'right'});doc.text(`Tax: ${fmt(invoice.tax)}`,{align:'right'});doc.text(`Discount: ${fmt(invoice.discount)}`,{align:'right'});
 doc.font('Helvetica-Bold').fontSize(14).text(`TOTAL: ${fmt(invoice.totalAmount)}`,{align:'right'});
 if(invoice.notes)doc.moveDown().font('Helvetica').fontSize(10).text(`Notes: ${invoice.notes}`);
 doc.end();return stream;
}
export async function createPdfBuffer(invoice,business){const parts=[];for await(const part of createPdfStream(invoice,business))parts.push(part);return Buffer.concat(parts);}
