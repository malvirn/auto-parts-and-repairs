# Centric Auto Mobile: implementation notes

This file records the remaining work honestly. Do not expose placeholder screens or label an incomplete workflow as complete.

## Existing workflows in the repository

- **Receipts and billing:** receipt history, printable receipt detail, sharing by WhatsApp/email, repair-job and Quick Sale receipts, receipt voiding and credit-note workflows.
- **POS:** Quick Sale cart, customer/walk-in checkout, cash/EcoCash/bank/swipe/credit tenders, discounts, stock checks, and a database routine named `complete_quick_sale` intended to deduct stock and post the sale atomically.
- **Cashbook:** cash, bank and EcoCash account activity, petty cash, cash drawer reconciliation, staff advances and audit history where the supporting migrations are installed.
- **Taxes:** business VAT registration and rate settings, VAT snapshots on sales documents, and FDMS configuration status fields. This is not a live ZIMRA FDMS integration.
- **HR and payroll:** technician/staff records, payroll runs and payslips. This is not yet a full HR suite.

## Remaining implementation and verification

1. **Stock adjustments:** the manager-only UI and atomic audit RPC are now in source control. Apply `supabase/migrations/20261231190000_audited_stock_adjustments.sql` to the intended database before the controls appear. Then test denied roles, mandatory reasons, negative-stock rejection, and concurrent adjustments. Do not treat editing a part's quantity field as an audited adjustment.
2. **Banking:** add bank-statement import, matching, unmatched-item review, statement reconciliation and an audit trail. Existing cashbook bank-account entries are not a substitute for statement reconciliation.
3. **Taxes:** complete tax reporting and filing support, and implement a real FDMS integration only after the required ZIMRA credentials, device registration and API access are configured.
4. **HR:** add employee lifecycle records, attendance, leave and approvals if required by the business. Keep these screens hidden until the data model and permissions exist.
5. **POS verification:** verify that the target Supabase project has the required Quick Sale migrations installed, then run concurrent-checkout and insufficient-stock regression tests. The database routine is in source control; this repository change does not apply it to Supabase.
6. **Payroll verification:** verify the atomic payroll and payslip migrations on the target database, then test duplicate-period prevention, authorization and balanced payroll posting.

## Database safety

No Supabase migrations or database mutations were applied as part of this UI and password-reset update. SQL migrations in this repository remain source files until an authorized administrator reviews and applies them to the intended project.
