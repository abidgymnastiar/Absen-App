import { notFound } from 'next/navigation';
import { getPeriod } from '../db';
import AttendancePeriodData from './AttendancePeriodData';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getPeriod(id);
  if (!data) notFound();
  return (
    <main className="min-w-0">
      <AttendancePeriodData data={data} />
    </main>
  );
}
