import { notFound } from 'next/navigation';
import { getPeriod } from '../../db';
import AttendanceRecap from './AttendanceRecap';

export const dynamic = 'force-dynamic';

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pengupahan?: string }>;
}) {
  const { id } = await params;
  const data = await getPeriod(id);
  if (!data) notFound();
  const { pengupahan } = await searchParams;
  return (
    <main className="min-w-0">
      <AttendanceRecap data={data} settings={pengupahan === 'atur'} />
    </main>
  );
}
