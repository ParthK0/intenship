'use client';

import { use } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { CompanyDetailDrawer } from '@/components/CompanyDetailDrawer';

export default function CompanyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  return (
    <div className="space-y-4">
      <div>
        <Link
          href="/companies"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-400 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Company Database
        </Link>
      </div>
      <div className="overflow-hidden rounded-lg border border-neutral-800 bg-neutral-950">
        <CompanyDetailDrawer companyId={id} embedded />
      </div>
    </div>
  );
}
