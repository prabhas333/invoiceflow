CREATE TABLE "users" (
 "id" TEXT PRIMARY KEY,"name" TEXT NOT NULL,"email" TEXT NOT NULL UNIQUE,"password_hash" TEXT NOT NULL,
 "plan" TEXT NOT NULL DEFAULT 'FREE',"business_name" TEXT,"business_email" TEXT,"business_address" TEXT,
 "business_phone" TEXT,"invoice_prefix" TEXT NOT NULL DEFAULT 'INV',"invoice_sequence" INTEGER NOT NULL DEFAULT 0,
 "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "customers" (
 "id" TEXT PRIMARY KEY,"user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
 "customer_name" TEXT NOT NULL,"email" TEXT,"phone" TEXT,"billing_address" TEXT,
 "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updated_at" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "customers_id_user_id_key" ON "customers"("id","user_id");
CREATE INDEX "customers_user_id_customer_name_idx" ON "customers"("user_id","customer_name");
CREATE TABLE "invoices" (
 "id" TEXT PRIMARY KEY,"user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
 "customer_id" TEXT NOT NULL,"invoice_number" TEXT NOT NULL,"invoice_date" DATE NOT NULL,"due_date" DATE NOT NULL,
 "subtotal" DECIMAL(14,2) NOT NULL,"tax" DECIMAL(14,2) NOT NULL DEFAULT 0,"discount" DECIMAL(14,2) NOT NULL DEFAULT 0,
 "total_amount" DECIMAL(14,2) NOT NULL,"payment_status" TEXT NOT NULL DEFAULT 'PENDING',"notes" TEXT,
 "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updated_at" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "invoices_customer_id_user_id_fkey" FOREIGN KEY ("customer_id","user_id") REFERENCES "customers"("id","user_id") ON DELETE RESTRICT
);
CREATE UNIQUE INDEX "invoices_user_id_invoice_number_key" ON "invoices"("user_id","invoice_number");
CREATE INDEX "invoices_user_id_payment_status_due_date_idx" ON "invoices"("user_id","payment_status","due_date");
CREATE INDEX "invoices_user_id_invoice_date_idx" ON "invoices"("user_id","invoice_date");
CREATE TABLE "invoice_items" (
 "id" TEXT PRIMARY KEY,"invoice_id" TEXT NOT NULL REFERENCES "invoices"("id") ON DELETE CASCADE,
 "description" TEXT NOT NULL,"quantity" DECIMAL(12,2) NOT NULL,"unit_price" DECIMAL(14,2) NOT NULL,
 "amount" DECIMAL(14,2) NOT NULL
);
CREATE INDEX "invoice_items_invoice_id_idx" ON "invoice_items"("invoice_id");
ALTER TABLE "users" ADD CONSTRAINT "users_invoice_sequence_check" CHECK ("invoice_sequence" >= 0);
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_status_check" CHECK ("payment_status" IN ('PENDING','PAID','OVERDUE','CANCELLED'));
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_totals_check" CHECK ("subtotal" >= 0 AND "tax" >= 0 AND "discount" >= 0 AND "total_amount" >= 0);
ALTER TABLE "invoice_items" ADD CONSTRAINT "invoice_items_values_check" CHECK ("quantity" > 0 AND "unit_price" >= 0 AND "amount" >= 0);
