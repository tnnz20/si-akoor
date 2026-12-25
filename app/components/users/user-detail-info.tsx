import { type ReactNode, useEffect, useRef, useState } from 'react';

import { toast } from 'sonner';

import { copyToClipboard } from '@/lib/clipboard';

import { DASHBOARD_PANEL_CLASS } from '@/components/shared/ui-classes';
import { Button } from '@/components/ui/button';

import type { UserDetail } from '@/types/users';

import { EMPLOYEE_TYPE_LABELS, GENDER_LABELS } from '@/constants/users';

import {
  BadgeCheck,
  Briefcase,
  Building2,
  Check,
  Copy,
  IdCard,
  type LucideIcon,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';

interface UserDetailInfoProps {
  user: UserDetail;
  departmentLabel: string;
}

interface DetailInfoRowProps {
  icon: LucideIcon;
  label: string;
  value: string;
  tabularNums?: boolean;
  truncate?: boolean;
  action?: ReactNode;
}

function DetailInfoRow({
  icon: Icon,
  label,
  value,
  tabularNums = false,
  truncate = false,
  action,
}: DetailInfoRowProps) {
  return (
    <div
      className={`border-rule bg-paper flex gap-3 rounded-2xl border p-3.5 ${
        action ? 'items-center' : 'items-start'
      }`}
    >
      <Icon
        aria-hidden="true"
        className={`size-4 shrink-0 text-amber-600 ${action ? '' : 'mt-0.5'}`}
      />
      <div className={`min-w-0 ${action ? 'flex-1' : ''}`}>
        <dt className="text-ink-muted font-medium">{label}</dt>
        <dd
          className={`mt-0.5 font-bold text-neutral-900 ${tabularNums ? 'tabular-nums' : ''} ${
            truncate ? 'truncate' : ''
          }`}
        >
          {value}
        </dd>
      </div>
      {action ? action : null}
    </div>
  );
}

export function UserDetailInfo({ user, departmentLabel }: UserDetailInfoProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(copyTimerRef.current), []);

  function handleCopyEmail() {
    if (!user.email) return;
    const email = user.email;
    void copyToClipboard(email, () => {
      setCopiedEmail(true);
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedEmail(false), 2000);
      toast.success('Email dinas disalin.', { description: email });
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section
        className={`${DASHBOARD_PANEL_CLASS} sm:p-6`}
        aria-labelledby="employment-info-heading"
      >
        <h2 id="employment-info-heading" className="text-sm font-bold text-neutral-900">
          Data Kepegawaian
        </h2>
        <p className="text-muted-foreground mt-0.5 text-xs">
          Informasi ASN dan penempatan unit kerja di Sekretariat DPRD.
        </p>

        <dl className="mt-4 space-y-2.5 text-xs">
          <DetailInfoRow icon={IdCard} label="NIP" value={user.nip ?? '-'} tabularNums />
          <DetailInfoRow
            icon={ShieldCheck}
            label="Status Kepegawaian"
            value={EMPLOYEE_TYPE_LABELS[user.employeeType]}
          />
          <DetailInfoRow icon={Building2} label="Bagian / Unit Kerja" value={departmentLabel} />
          <DetailInfoRow icon={Briefcase} label="Jabatan" value={user.position ?? '-'} />
        </dl>
      </section>

      <section className={`${DASHBOARD_PANEL_CLASS} sm:p-6`} aria-labelledby="account-info-heading">
        <h2 id="account-info-heading" className="text-sm font-bold text-neutral-900">
          Akun & Kontak
        </h2>
        <p className="text-muted-foreground mt-0.5 text-xs">
          Identitas login dan saluran komunikasi internal pegawai.
        </p>

        <dl className="mt-4 space-y-2.5 text-xs">
          <DetailInfoRow icon={BadgeCheck} label="Username" value={`@${user.username}`} />
          <DetailInfoRow
            icon={Mail}
            label="Email Dinas"
            value={user.email ?? 'Belum terdaftar'}
            truncate
            action={
              user.email ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleCopyEmail}
                  className="border-rule bg-paper-card h-8 shrink-0 rounded-lg px-2.5 text-xs font-semibold"
                >
                  {copiedEmail ? (
                    <>
                      <Check aria-hidden="true" className="size-3.5 text-emerald-700" />
                      Tersalin
                    </>
                  ) : (
                    <>
                      <Copy aria-hidden="true" className="size-3.5" />
                      Salin
                    </>
                  )}
                </Button>
              ) : null
            }
          />
          <DetailInfoRow icon={Phone} label="Nomor Telepon" value={user.phone ?? '-'} tabularNums />
          <DetailInfoRow icon={User} label="Jenis Kelamin" value={GENDER_LABELS[user.gender]} />
        </dl>
      </section>
    </div>
  );
}
