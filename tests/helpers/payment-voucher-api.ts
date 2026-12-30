import {
  defaultApprovalTitles,
  voucherJobTitles,
  approvalTitleRoles,
} from '../../src/features/payment-voucher/lib/approval-title';
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { workspaceRoutingApi } from './workspace-routing-api';
import type {
  PurchaseMaster,
  PurchaseMasterKind,
} from '../../src/features/payment-voucher/purchase-types';
import {
  businessRoles,
  type PVSnapshot,
  type Approval,
  type Voucher,
  type PVList,
  type BusinessRole,
} from '../../src/features/payment-voucher/types';

export async function paymentVoucherAPI(page: Page) {
  const workspace = await workspaceRoutingApi(page);
  const state: PVSnapshot = {
    schema: 1,
    revision: 0,
    vouchers: [],
    lists: [],
    companies: [{ id: 'pt-real', name: 'PT Operasional', short: 'OP' }],
    directory: businessRoles.map((role) => ({
      id: 'routing-user',
      name: 'Routing User',
      role,
      companyIds: ['pt-real'],
      department: 'Operasional',
    })),
    approvers: [],
  };
  const approval = (role: BusinessRole, status: Approval['status'] = 'pending'): Approval => ({
    role,
    personId: 'routing-user',
    name: 'Routing User',
    status,
    ...(status === 'approved'
      ? {
          signature: { method: 'qr' },
          employeeCode: workspace.actor.employeeCode,
          at: new Date().toISOString(),
          verificationUrl:
            'http://localhost:3000/payment-voucher/verify/11111111-1111-4111-8111-111111111111',
        }
      : {}),
  });
  state.approvers = ['checker', 'head', 'director'].map((role) => ({
    companyId: 'pt-real',
    ...approval(role as BusinessRole),
  }));
  const commands: { path: string; body: Record<string, unknown> }[] = [];
  let sources = 0;
  const purchaseMasters: Record<PurchaseMasterKind, PurchaseMaster[]> = {
    vendor: [{ id: 'vendor-1', code: 'V.00037', name: 'PT Vendor Accurate' }],
    item: [
      { id: 'item-1', code: 'ITEM-1', name: 'Barang Accurate', unitName: 'PCS' },
      {
        id: 'service-1',
        code: 'SERVICE-1',
        name: 'Jasa Accurate',
        itemType: 'SERVICE',
        unitName: '',
      },
    ],
    glaccount: [
      { id: 'vat', code: '125002', name: 'Input VAT NIS' },
      { id: 'pph', code: '210001', name: 'PPh 23' },
    ],
    'payment-term': [
      { id: 'cod', code: 'C.O.D', name: 'C.O.D' },
      { id: 'net15', code: 'net 15', name: 'net 15' },
    ],
  };
  await page.route('**/api/payment-vouchers/**', async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname.replace('/api/payment-vouchers', '');
    if (path === '/notifications') return route.fulfill({ json: { items: [], publicKey: null } });
    if (path === '/state') return route.fulfill({ json: state });
    if (path === '/purchase-masters') {
      const kind = (['vendor', 'item', 'glaccount', 'payment-term'] as const).find(
        (kind) => kind === new URL(request.url()).searchParams.get('kind'),
      );
      const masterId = new URL(request.url()).searchParams.get('masterId');
      return route.fulfill({
        json: {
          items: kind
            ? purchaseMasters[kind].filter((item) => !masterId || item.id === masterId)
            : [],
          databaseId: 'database-1',
        },
      });
    }
    if (path.startsWith('/files/'))
      return route.fulfill({ contentType: 'application/pdf', body: Buffer.from('%PDF-1.4 test') });
    if (path === '/read-invoice') {
      sources++;
      expect(request.postDataBuffer()?.toString()).toContain('pt-real');
      return route.fulfill({
        json: {
          sourceId: `source-${sources}`,
          pageCount: 1,
          invoices: [
            {
              vendor: 'Vendor Operasional',
              invoiceNumber: 'INV-1',
              date: '2026-12-08',
              dueDate: '2026-12-25',
              description: `Pembelian alat ${sources}`,
              subtotal: 1000000,
              tax: 0,
              paidTo: { name: 'Vendor Operasional', bank: 'BCA', accountNumber: '0012345678' },
              reading: { method: 'text', warnings: [] },
            },
          ],
        },
      });
    }
    const body = request.postDataJSON();
    commands.push({ path, body });
    if (path.endsWith('/purchase')) {
      const document = state.vouchers.find((item) => item.id === path.split('/')[2])!;
      document.purchaseReview = {
        ...body.review,
        masters: Object.fromEntries(
          body.review.lines.map((line: { rowId: string; masterId: string; kind: string }) => [
            line.rowId,
            (line.kind === 'item' ? purchaseMasters.item : purchaseMasters.glaccount).find(
              (master) => master.id === line.masterId,
            )!,
          ]),
        ),
        vendorNo: 'V.00037',
        vendorName: 'PT Vendor Accurate',
        databaseId: 'database-1',
        branchId: 'branch-1',
        reviewedBy: 'routing-user',
        reviewedAt: new Date().toISOString(),
      };
      document.purchaseRevision = (document.purchaseRevision ?? 0) + 1;
      document.date = body.review.date;
      document.invoiceNumber = body.review.invoiceNumber;
      if (!document.purchaseReview) throw new Error('Purchase review fixture was not saved.');
      const lines = document.purchaseReview.lines;
      const originals = [
        ...(document.descriptionRows?.recorded ?? []),
        ...(document.descriptionRows?.paid ?? []),
      ];
      const paidIds = new Set(document.descriptionRows?.paid.map((row) => row.id) ?? []);
      const rows = lines.map((line) => ({
        id: line.rowId,
        description:
          line.description ?? originals.find((row) => row.id === line.rowId)?.description ?? '',
        amount: line.amount ?? originals.find((row) => row.id === line.rowId)?.amount ?? 0,
      }));
      document.descriptionRows = {
        recorded: rows.filter((row) => !paidIds.has(row.id)),
        paid: rows.filter((row) => paidIds.has(row.id)),
      };
      document.total = rows.reduce((total, row) => total + row.amount, 0);
      document.subtotal = lines
        .filter((line) => line.kind === 'item')
        .reduce((total, line) => total + (line.amount ?? 0), 0);
      document.tax = document.total - document.subtotal;
      document.description = rows.map((row) => row.description).join('; ');
      return route.fulfill({ json: { id: document.id } });
    }
    if (path.endsWith('/purchase/retry')) {
      const document = state.vouchers.find((item) => item.id === path.split('/')[2])!;
      document.purchaseSync = { status: 'queued' };
      return route.fulfill({ json: { id: document.id } });
    }
    if (path.endsWith('/approval-title')) {
      const document = state.vouchers.find((item) => item.id === path.split('/')[2]);
      if (!document) return route.fulfill({ status: 404, json: { error: 'Not found' } });
      document.approvalJobTitles = { ...voucherJobTitles(document), [body.role]: body.jobTitle };
      return route.fulfill({ json: { id: document.id } });
    }
    if (path === '/vouchers' || (/^\/vouchers\/[^/]+$/.test(path) && request.method() === 'POST')) {
      const voucher: Voucher = {
        ...body,
        id: 'pv-real',
        number: 'PV/OP/2026/0001',
        referenceNumber: '0001',
        companyId: body.companyId,
        currency: body.invoices[0]?.currency ?? 'IDR',
        department: body.department,
        vendor: body.invoices[0].vendor,
        invoiceNumber: body.invoices
          .map((i: { invoiceNumber: string }) => i.invoiceNumber)
          .join(', '),
        date: body.invoices[0].date,
        dueDate: body.invoices[0].dueDate,
        description: body.invoices.map((i: { description: string }) => i.description).join('; '),
        subtotal: body.invoices.reduce(
          (sum: number, line: { subtotal: number }) => sum + line.subtotal,
          0,
        ),
        total: body.descriptionRows
          ? [...body.descriptionRows.recorded, ...body.descriptionRows.paid].reduce(
              (sum: number, row: { amount: number | null }) => sum + (row.amount ?? 0),
              0,
            )
          : body.invoices.length * 1000000,
        tax: 0,
        endOfData: {
          employeeCode: workspace.actor.employeeCode ?? 'RU',
          actorId: workspace.actor.id,
          at: new Date().toISOString(),
        },
        fileName: body.invoices[0].fileName,
        sourceKind: 'manual',
        requesterId: 'routing-user',
        requester: 'Routing User',
        status: body.submit ? 'head' : 'draft',
        version: 1,
        approvalFlow: 'checked-last',
        history: [],
        createdAt: new Date().toISOString(),
        approvals: (['requester', 'head', 'director', 'checker'] as const).map((role) => ({
          ...approval(role, role === 'requester' && body.submit ? 'approved' : 'pending'),
          ...(role === 'requester'
            ? {
                jobTitle:
                  body.approvalJobTitles?.requester ||
                  body.jobTitle ||
                  defaultApprovalTitles.requester,
              }
            : {}),
        })),
      };
      state.vouchers = [voucher];
      return route.fulfill({
        status: path === '/vouchers' ? 201 : 200,
        json: { id: voucher.id },
      });
    }
    if (path === '/lists') {
      const list: PVList = {
        id: 'pvl-real',
        number: 'PVL/OP/2026/0001',
        companyId: body.companyId,
        voucherIds: body.voucherIds,
        fundingBanks: body.fundingBanks,
        checkedById: 'routing-user',
        checkedBy: 'Routing User',
        status: 'approval',
        version: (state.lists.find((list) => list.id === body.previousId)?.version ?? 0) + 1,
        createdAt: new Date().toISOString(),
        notes: body.notes,
        history: [],
        approvals: [approval('finance', 'approved'), approval('director'), approval('services')],
      };
      state.lists = [list];
      return route.fulfill({ status: 201, json: { id: list.id } });
    }
    if (path.endsWith('/decision')) {
      const documentId = path.split('/')[2];
      const doc = path.startsWith('/vouchers/')
        ? state.vouchers.find((doc) => doc.id === documentId)!
        : state.lists.find((doc) => doc.id === documentId)!;
      if (body.returned) {
        doc.status = 'returned';
        doc.approvals = doc.approvals.map((step) =>
          step.role === body.role ? { ...step, status: 'returned', reason: body.reason } : step,
        );
        return route.fulfill({ json: { id: doc.id } });
      }
      const titles = 'requesterId' in doc ? voucherJobTitles(doc) : null;
      if ('requesterId' in doc) doc.approvalJobTitles = titles ?? undefined;
      doc.approvals = doc.approvals.map((item) =>
        item.role === body.role
          ? {
              ...approval(body.role, 'approved'),
              jobTitle: (() => {
                const role = approvalTitleRoles.find((role) => role === item.role);
                return titles && role ? titles[role] : defaultApprovalTitles[item.role];
              })(),
            }
          : item,
      );
      if ('requesterId' in doc)
        doc.status =
          doc.approvalFlow === 'checked-last'
            ? body.role === 'head'
              ? 'director'
              : body.role === 'director'
                ? 'checker'
                : 'ready'
            : body.role === 'checker'
              ? 'head'
              : body.role === 'head'
                ? 'director'
                : 'ready';
      else
        doc.status = doc.approvals.every((item) => item.status === 'approved')
          ? 'processing'
          : 'approval';
      if ('requesterId' in doc && doc.status === 'ready')
        doc.purchaseSync = { status: 'synced', accurateNumber: 'Synthetic purchase' };
      return route.fulfill({ json: { id: doc.id } });
    }
    if (path.endsWith('/delete')) {
      state.vouchers = state.vouchers.filter((item) => item.id !== path.split('/')[2]);
      return route.fulfill({ json: { id: path.split('/')[2] } });
    }
    if (path.endsWith('/complete')) {
      state.lists[0].status = 'done';
      state.lists[0].paidAt = new Date().toISOString();
      state.vouchers[0].payment = {
        status: 'done',
        paidAt: state.lists[0].paidAt,
        servicesApproval: state.lists[0].approvals.find((approval) => approval.role === 'services'),
      };
      return route.fulfill({ json: { id: 'pvl-real' } });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected PV request ${path}` } });
  });
  return { ...workspace, state, commands };
}
