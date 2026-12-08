import { NextResponse } from 'next/server';
import { buildExportWorkbook } from '@/lib/exporter';

export async function GET() {
  const buf = buildExportWorkbook([], []);
  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition':
        'attachment; filename="Internship_CRM_Import_Template_Blank.xlsx"',
    },
  });
}

