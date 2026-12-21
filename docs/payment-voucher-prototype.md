# Payment Voucher

Payment Voucher uses authenticated backend APIs and shared MySQL storage. The earlier browser-only demonstration is retired. Approved PVs can create Purchase Invoices in Accurate; bank transfers and Purchase Payments remain separate from this integration.

## Requester progress after PV approval

Pengajuan PV preserves its original approval badge and shows a second badge only after Finance submits a PV List: **Masuk List** while awaiting Director and Services, **Dikembalikan Finance** when returned for list revision, **Pembayaran Diproses** after both approvals, and **Pembayaran Selesai** after completion. A PV not in a submitted list, including draft list selection, has no second badge. The same badge appears in PV details and refreshes with the existing polling/reload behavior.

Requesters with only Pengajuan PV access receive the related payment status and activity without receiving the full PV List or other vouchers. Submission, individual list approvals, returns, revisions, processing and completion are recorded with each participating PV in the existing locked, idempotent transaction. Entries identify the PV List number and its version. Removed PVs retain prior activity and an explicit removal entry, but stop following that list. Existing linked PVs display available legacy list history without a migration or invented event timestamps.

## Setup and first use

### Purchase invoice integration

One PV now represents one vendor invoice number and one Accurate Purchase Invoice. Multiple uploads with that same number remain separate source/description rows and their amounts are retained; different invoice numbers cannot be submitted together. Mixed currencies remain prohibited within a PV. Drafts can remain incomplete, and source files are retained unchanged.

The requester can enter No. Form alongside OCR invoice metadata. In the PV detail **Faktur Pembelian** tab, Checked by selects the Accurate supplier, items/units, ledger accounts for other expenses/tax, and payment terms (default C.O.D.). Quantity and unit price are reused from OCR only when their calculation matches the source row amount; missing values require review. Selecting an item defaults a blank quantity to 1 while preserving OCR/manual quantities. During Checked by, item and expense rows can be added or removed, descriptions edited, and signed expense amounts corrected. Saving updates PV description rows, subtotal, expenses and total atomically while preserving invoice source files; monetary edits lock after Checked by signs. Unchanged saves neither increment the purchase revision nor append activity. Approval requires a confirmation checkbox and the saved purchase revision, so a stale review cannot be approved. PPN and negative PPh amounts are sent as separate expense lines with native item tax disabled to avoid applying the tax twice. Description defaults to `NIS/MPI - Pembelian {products} - {supplier}` and remains editable during review. Standard transaction/shipping dates follow the invoice. Other optional information is omitted; undocumented custom Accurate fields are not guessed.

For new and resubmitted vouchers, final Checked by approval queues a durable delivery in the existing PV JSON record. The dedicated API worker is controlled by `RUN_PV_WORKER` (default true), separately from sales/receipt workers. It uses the PT's encrypted Accurate connection and existing target branch mapping; live delivery requires live mode and vendor/item/GL/payment-term lookup plus purchase-invoice read/save permissions. Database columns and migration history are unchanged. Queuing, claims, source versions, actor access, results and retries are checked under the existing workflow lock. Sending occurs outside the database transaction. Exact supplier, invoice/form numbers, date, branch, currency and total are verified from the saved Accurate record before reporting success.

PV List keeps unsynced PVs visible, with **Belum disinkron**, **Dalam proses**, **Gagal sinkron**, **Perlu diperiksa**, or **Berhasil**. Only successful PVs can be selected/submitted; this is enforced server-side as well. Checked by can find unresolved deliveries in Approval and retry after final voucher approval without resetting signatures. Unknown POST outcomes are reconciled by lookup before any further write; they are not blindly posted twice. Existing approved PVs without purchase mappings require Checked by review before sending. The integration creates a Purchase Invoice, not a Purchase Payment or a paid/lunas status.

Validation includes isolated MySQL HTTP tests using a fake Accurate server, concurrent claim and timeout-after-save reconciliation tests, OCR quantity/price tests, and desktop/mobile browser coverage. Vendor masters were checked read-only in the configured Mylab connection. Tests do not create real Accurate transactions.

1. Deploy matching frontend/backend versions and run `npm run db:migrate` in the backend. Migration 0007 creates six PV tables without changing existing sales tables.
2. Keep `data/payment-vouchers` on persistent storage with backend read/write access. Back up this directory with MySQL. Originals and optional payment proof are stored by UUID; MySQL retains their SHA-256 digests and metadata.
3. Use real active companies from Settings. In User Management, Super Admin opens **Penugasan Payment Voucher** to grant submenus and assign PT, department and business roles. Each role may have multiple PICs; one PIC approval completes that stage. Head assignments can be department-specific.
4. Open Pengajuan PV, choose PT, upload invoice documents with the same invoice number, verify/correct the PV and sign. Each assigned account performs its own approval using its actual login.

For initial testing by Super Admin, an unconfigured approval role defaults to that same logged-in Super Admin. Explicit PIC assignments take precedence. Every action records the actual actor; this fallback never impersonates another account. Configure actual PICs before routing work to the team. Existing documents retain their assigned approvers; assignment changes apply to new submissions and revisions.

## Workflow

Requester signs/submits → Head Departemen → Director → Checked by → PV ready → Admin PV List signs/submits → Director and Services approve in either order → Proses → assigned Services manually marks Selesai. In-flight vouchers retain their original approval order. Checked by can return the voucher to its requester without saving purchase changes. Resubmission starts a new version at Head Departemen. Completion sets Paid Date using server time, displayed DD MMM YYYY in WIB. Payment proof is optional, persisted and downloadable by authorized users.

A PV contains uploads with one shared vendor invoice number as separate Description/Amount rows and one Paid to destination. A PV List contains fully signed PVs from one PT only; the same PV cannot enter another list. Four-digit reference counters are independent per PT and calendar year (WIB), start at 0001, and reset each 1 January. The confirmation preview displays four boxes with the next number; the server allocates the definitive number transactionally when saving. Existing references seed the current-year counter and are never renumbered. Revisions preserve the number; exhaustion at 9999 reports an error.

A return requires an explanation and goes directly to the requester or original list admin. Resubmission increments the document version, resets relevant approvals and retains activity history. Server checks stage, PIC, menu, PT, department, signatures and version before accepting changes. Mutations are transactional and serialized; command IDs make retries idempotent. Uploaded sources remain immutable and attached to their PV. Users/companies with PV history cannot be deleted.

## Documents and verification

The preview follows the supplied Narwastu layout. Five printed positions: Made by (requester), Checked by (voucher checker), Department Head, Services (list approval), Passed for Receipt (initial Director). Finance list signature and additional Director list approval remain in list tracking. Optional account/bookkeeping fields can be edited directly in the request confirmation and again during list preparation. They persist with the PV without changing invoice amounts. Inputs inside the editable paper use square edges; shared controls elsewhere retain their existing shape. The confirmation footer is outside its scrolling content and remains flush with the dialog bottom.

QR signatures contain server-issued links at `/payment-voucher/verify/<token>`. The public page displays approver name/role, reference, version and approval time. Returned or superseded versions invalidate their previous proofs. Uploaded/drawn signatures remain supported. This is application approval evidence, not a certified electronic signature service.

## Invoice reader

Authenticated uploads include company ID and enforce actual file signature, size, session, menu and PT permission checks. Browser batches allow ten files/25 MB total, 10 MB per file. PDF text and local Tesseract OCR support scanned PDF/PNG/JPEG/WebP. Worker limits: 20 PDF pages, five scanned pages, 14 megapixels and 120 seconds per file. At most two readers run concurrently, with per-user rate limits.

Extraction method, confidence and warnings remain with each invoice. Readable fields populate the editable PV. Supported but unreadable files are retained with blank fields for manual correction; failed uploads must be retried before saving. Heuristic OCR cannot guarantee every vendor layout, so source review is required. No external OCR provider receives the files.

## Retiring demonstration data

Opening PV removes only `intgrte.pv-prototype.v1:*` and `intgrte.pv-prototype.assignments.v1` from that browser. Demo records/identities are not imported or seeded into MySQL. Existing sales invoices, receipts, accounts and integration mode remain intact. PV data is shared across authorized accounts/devices and survives browser storage removal.

## Validation

Changing a PIC through User Management also transfers still-pending approval steps on active PVs and PV Lists for the affected PTs. A transfer requires one explicitly assigned active PIC with Approval access. Approved signatures, document content versions, source amounts and references remain unchanged. Drafts and returned documents resolve their approvers when submitted again. Transfers appear in document history under the actual Super Admin and are audited in the same locked transaction as the assignment change. Overlapping approvers are rejected before saving (Department Heads may cover separate departments).

Backend: strict typecheck/build, architecture checks, `test/payment-voucher.test.ts` using disposable MySQL and authenticated HTTP requests, vendor parser/OCR tests, and user-access/company regressions. Browser: `tests/e2e/payment-voucher.spec.ts` exercises the UI with isolated API fixtures, alongside existing workspace/user access tests. Tests do not create PVs in the application database or contact Accurate.

The Description/Amount table has independent Recorded and Paid sections, each initially five editable rows with an add-row action (up to 100 rows per section). OCR fills the first empty Recorded rows; Paid starts empty. Description is free text, Amount is an optional whole-rupiah value, and empty amounts remain blank. Manual edits and Paid entries survive additional uploads. Invoice source metadata is maintained separately in an expandable review panel. The server calculates the PV total from both sections, retains source invoice totals, and records differences in history; the UI warns reviewers when they differ. Older vouchers fall back to their source invoice rows without altering saved references or approval state.

Account profile: authenticated users can edit their own uppercase employee code and optional photo through GET/PATCH `/api/profile`. Names remain read-only, updates reject identity/role fields and stale profile versions, and profile changes are audited. Migration `0008_user_profile.sql` adds `user_profiles` without changing existing user columns. Photos are validated raster bytes and normalized to bounded 256px JPEGs. The shell avatar falls back to the first letter when no photo exists.

PV save requires an employee code; an unset code opens a modal that persists the profile before continuing the original draft/submit action. Cancelling preserves the form. Saved PVs snapshot the actor ID, employee code and save instant in `endOfData`; later profile changes do not rewrite historical documents. Read-only PVs draw End of Data only across trailing empty Description/Amount rows, without changing row values or totals. Editing keeps those rows available; a subsequent save updates the stamp. A full table has no empty-area marker. Dates follow the existing WIB document calendar. Existing PVs gain a stamp on their next authorized save, never by rewriting signed history.
