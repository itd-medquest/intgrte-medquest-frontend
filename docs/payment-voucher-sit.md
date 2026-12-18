## Summary

This branch introduces the Payment Voucher workflow and updates Sales Invoice review so Finance can correct PDF discrepancies with an explicit audit trail.

## Changes

- Add per-user workspace and menu access, profile settings and role-aware navigation.
- Support voucher submission, approval, return and revision, PV List preparation, payment completion and signature verification. Add the Intgrte logogram to QR signatures with a fallback when the logo is unavailable.
- Standardize mobile summaries, filters and document cards. Group approval history by document while keeping each role, decision and timestamp visible. Improve invoice previews, purchase line editing and Accurate picker pagination.
- Display rupiah as Rp and add CNY alongside IDR, USD, EUR and GBP. Keep totals separate by currency.
- Allow Finance to mark or unmark redeemed services, record a reason and review corrected amounts. Request discrepancy confirmation at final submission. Preserve source payments and show accepted findings in the invoice details.

## Database and release dependency

The frontend does not run migrations. Deploy the matching backend first. Relative to main, MySQL migrations 0006, 0007 and 0008 add eight tables for access policies, Payment Voucher records and user profiles. Back up MySQL and attachment storage before migration. Follow the backend deployment and rollback instructions in `docs/payment-voucher-sit.md`.

## Validation

- Frontend build and TypeScript checks passed.
- All 72 Payment Voucher browser scenarios passed, including one desktop selector scenario that passed on rerun. The focused Finance confirmation and cancellation test also passed.
- Browser tests used simulated API responses. Live Accurate delivery remains part of SIT.

## SIT checklist

- [ ] Check menu access and company scope with separate requester, approver, Finance and Services accounts.
- [ ] Submit, return, revise and approve a voucher. Scan a signature from a printed document.
- [ ] Verify mobile filters, approval history, mixed-currency lists and payment completion with proof.
- [ ] Cancel and then accept a corrected PDF submission. Compare the Accurate test invoice with the corrected total, original payment, outstanding balance and audit notes.
