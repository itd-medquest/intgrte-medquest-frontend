'use client';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Modal } from '@/components/ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { SelectField, SelectFieldOption } from '@/components/ui/select-field';
import type { Actor } from '@/types';
import { pvAccessChanged } from '@/features/payment-voucher/lib/assignments';
import {
  assignmentContext,
  savePVAssignment,
} from '@/features/payment-voucher/services/payment-voucher-api';
import {
  businessRoles,
  departments,
  pvMenuLabels,
  pvViews,
  roleNames,
  type Assignment,
  type PVCompany,
} from '@/features/payment-voucher/types';

export function PVAssignmentEditor({ user, onClose }: { user: Actor; onClose: () => void }) {
  const [value, setValue] = useState<Assignment>(() => ({
    userId: user.id,
    name: user.name,
    menus: [],
    scopes: [],
  }));
  const [error, setError] = useState('');
  const [companies, setCompanies] = useState<PVCompany[]>([]);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let ignore = false;
    assignmentContext(user.id)
      .then((result) => {
        if (!ignore) {
          setCompanies(result.companies);
          setValue(result.assignment);
          setVersion(result.assignment.version);
          setLoading(false);
        }
      })
      .catch((failure) => {
        if (!ignore)
          setError(failure instanceof Error ? failure.message : 'Penugasan belum dapat dimuat.');
      });
    return () => {
      ignore = true;
    };
  }, [user.id]);
  return (
    <Modal
      title="Penugasan Payment Voucher"
      onClose={onClose}
      className="w-[min(650px,calc(100vw-2rem))]"
    >
      <form
        className="flex flex-col gap-5 p-6 mobile:p-4"
        onSubmit={async (event) => {
          event.preventDefault();
          try {
            if (
              value.scopes.some((scope) =>
                scope.roles.some((role) =>
                  ['checker', 'head', 'director', 'services'].includes(role),
                ),
              ) &&
              !value.menus.includes('pvApprovals')
            )
              throw new Error(
                'Aktifkan submenu Approval untuk pengguna yang ditugaskan sebagai approver.',
              );
            setSaving(true);
            await savePVAssignment(user.id, { menus: value.menus, scopes: value.scopes, version });
            window.dispatchEvent(new Event(pvAccessChanged));
            toast.success('Penugasan Payment Voucher disimpan.');
            onClose();
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Pengaturan belum tersimpan.');
          } finally {
            setSaving(false);
          }
        }}
      >
        <div>
          <strong>{user.name}</strong>
          <p className="mt-1 text-xs text-muted-foreground">{user.email}</p>
        </div>
        <Alert variant="info" role="status">
          <AlertDescription>
            Atur akses menu, PT, dan peran pengguna. Tugas approval yang masih pending akan
            mengikuti PIC terbaru pada PT terkait. Persetujuan yang sudah ditandatangani tetap
            tersimpan.
          </AlertDescription>
        </Alert>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <FieldGroup>
          <FieldSet>
            <FieldLegend>Submenu yang dapat diakses</FieldLegend>
            {pvViews.map((view) => (
              <Field key={view} orientation="horizontal">
                <Checkbox
                  id={`pv-access-${view}`}
                  checked={value.menus.includes(view)}
                  onCheckedChange={(checked) =>
                    setValue({
                      ...value,
                      menus:
                        checked === true
                          ? [...value.menus, view]
                          : value.menus.filter((item) => item !== view),
                    })
                  }
                />
                <FieldLabel htmlFor={`pv-access-${view}`}>{pvMenuLabels[view]}</FieldLabel>
              </Field>
            ))}
          </FieldSet>
          <FieldSet>
            <FieldLegend>Penugasan per PT</FieldLegend>
            {companies.map((company) => {
              const scope = value.scopes.find((item) => item.companyId === company.id);
              return (
                <div key={company.id} className="rounded-xl border border-border p-4">
                  <Field orientation="horizontal">
                    <Checkbox
                      id={`pv-assign-${company.id}`}
                      checked={!!scope}
                      onCheckedChange={(checked) =>
                        setValue({
                          ...value,
                          scopes:
                            checked === true
                              ? [
                                  ...value.scopes,
                                  { companyId: company.id, department: 'Operasional', roles: [] },
                                ]
                              : value.scopes.filter((item) => item.companyId !== company.id),
                        })
                      }
                    />
                    <FieldLabel htmlFor={`pv-assign-${company.id}`}>{company.name}</FieldLabel>
                  </Field>
                  {scope && (
                    <div className="mt-4 flex flex-col gap-4">
                      <Field>
                        <FieldLabel htmlFor={`pv-department-${company.id}`}>Departemen</FieldLabel>
                        <SelectField
                          id={`pv-department-${company.id}`}
                          value={scope.department}
                          onValueChange={(department) =>
                            setValue({
                              ...value,
                              scopes: value.scopes.map((item) =>
                                item.companyId === company.id ? { ...item, department } : item,
                              ),
                            })
                          }
                        >
                          {[...departments, 'Semua departemen'].map((department) => (
                            <SelectFieldOption key={department} value={department}>
                              {department}
                            </SelectFieldOption>
                          ))}
                        </SelectField>
                      </Field>
                      <div className="grid grid-cols-2 gap-3 mobile:grid-cols-1">
                        {businessRoles.map((role) => (
                          <Field key={role} orientation="horizontal">
                            <Checkbox
                              id={`pv-role-${company.id}-${role}`}
                              checked={scope.roles.includes(role)}
                              onCheckedChange={(checked) =>
                                setValue({
                                  ...value,
                                  menus:
                                    checked === true &&
                                    ['checker', 'head', 'director', 'services'].includes(role) &&
                                    !value.menus.includes('pvApprovals')
                                      ? [...value.menus, 'pvApprovals']
                                      : value.menus,
                                  scopes: value.scopes.map((item) =>
                                    item.companyId === company.id
                                      ? {
                                          ...item,
                                          roles:
                                            checked === true
                                              ? [...item.roles, role]
                                              : item.roles.filter((value) => value !== role),
                                        }
                                      : item,
                                  ),
                                })
                              }
                            />
                            <FieldLabel
                              htmlFor={`pv-role-${company.id}-${role}`}
                              className="font-normal"
                            >
                              {roleNames[role]}
                            </FieldLabel>
                          </Field>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </FieldSet>
        </FieldGroup>
        <p className="m-0 text-xs leading-relaxed text-muted-foreground">
          Satu tahap dapat memiliki beberapa PIC; cukup salah satu menyetujui untuk melanjutkan.
          Akses submenu menentukan halaman yang terlihat. Penugasan per PT menentukan dokumen yang
          dapat diperiksa dan disetujui. Super Admin tetap dapat membuka semua submenu untuk
          meninjau dokumen.
        </p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" disabled={loading || saving}>
            {saving ? 'Menyimpan…' : 'Simpan penugasan'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
