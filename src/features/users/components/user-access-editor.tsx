'use client';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldDescription, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import {
  menuLabels,
  roleAccess,
  workspaceIds,
  workspaceLabels,
  workspaceMenus,
  type WorkspaceGrant,
} from '@/lib/access';

export function UserAccessEditor({
  role,
  value,
  onChange,
  disabled,
}: {
  role: string;
  value: WorkspaceGrant[];
  onChange: (value: WorkspaceGrant[]) => void;
  disabled: boolean;
}) {
  const protectedAccess = role === 'super_admin';
  return (
    <FieldSet disabled={disabled} className="gap-4">
      <FieldLegend>Akses ruang kerja dan menu</FieldLegend>
      <FieldDescription>
        Role memberi paket akses awal. Sesuaikan menu yang diperlukan pengguna; seluruh tindakan
        dalam menu tersebut mengikuti akses ini.
      </FieldDescription>
      {protectedAccess ? (
        <Alert role="status">
          <AlertDescription>
            Super Admin memiliki akses penuh dan tetap dapat mengelola pengguna. Akses ini tidak
            dapat dibatasi.
          </AlertDescription>
        </Alert>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => onChange(roleAccess(role))}
        >
          Gunakan paket role
        </Button>
      )}
      {workspaceIds.map((workspace) => {
        const grant = value.find((item) => item.workspace === workspace);
        const enabled = !!grant;
        const menus = workspaceMenus[workspace].filter(
          (menu) => menu !== 'users' || protectedAccess,
        );
        return (
          <div key={workspace} className="rounded-2xl border border-border bg-muted/20 p-4">
            <Field orientation="horizontal">
              <Checkbox
                id={`access-${workspace}`}
                checked={enabled}
                disabled={protectedAccess || disabled}
                onCheckedChange={(checked) => {
                  const next = value.filter((item) => item.workspace !== workspace);
                  const preset = roleAccess(role).find((item) => item.workspace === workspace)
                    ?.menus ?? ['dashboard'];
                  onChange(checked === true ? [...next, { workspace, menus: [...preset] }] : next);
                }}
              />
              <FieldLabel htmlFor={`access-${workspace}`} className="flex-1">
                {workspaceLabels[workspace]}
              </FieldLabel>
              <Badge variant="secondary">{grant?.menus.length ?? 0} menu</Badge>
            </Field>
            <div
              className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 mobile:grid-cols-1"
              role="group"
              aria-label={`Menu ${workspaceLabels[workspace]}`}
            >
              {menus.map((menu) => (
                <Field key={menu} orientation="horizontal">
                  <Checkbox
                    id={`access-${workspace}-${menu}`}
                    checked={grant?.menus.includes(menu) ?? false}
                    disabled={!enabled || protectedAccess || disabled}
                    onCheckedChange={(checked) => {
                      if (!grant) return;
                      const selected =
                        checked === true
                          ? [...grant.menus, menu]
                          : grant.menus.filter((item) => item !== menu);
                      onChange(
                        value.flatMap((item) =>
                          item.workspace !== workspace
                            ? [item]
                            : selected.length
                              ? [{ workspace, menus: selected }]
                              : [],
                        ),
                      );
                    }}
                  />
                  <FieldLabel htmlFor={`access-${workspace}-${menu}`} className="font-normal">
                    {menuLabels[menu]}
                  </FieldLabel>
                </Field>
              ))}
            </div>
          </div>
        );
      })}
      {!value.length && (
        <Alert role="status">
          <AlertDescription>
            Pengguna dapat login, tetapi belum dapat membuka ruang kerja. Anda dapat memberikan
            akses kembali melalui halaman ini.
          </AlertDescription>
        </Alert>
      )}
    </FieldSet>
  );
}
