import Link from 'next/link';
import { getPeriods } from '../../periode-absensi/db';
import PageBreadcrumb from '@/components/PageBreadcrumb';
import { Metadata } from 'next';
import React from 'react';
import EmployeeDetails from './components/EmployeeDetails';
import EditEmployeeData from './components/EditEmployeeData';
import EmployeeDelete from './components/EmployeeDelete';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Employee List' };
const Page = async () => {
  const periods = await getPeriods();
  return (
    <>
      <main>
        <PageBreadcrumb title="Employee List" subtitle="Menu" />
        <details className="card mb-5 p-4">
          <summary className="cursor-pointer font-semibold text-heading">
            Atur Jenis Pengupahan
          </summary>
          <div className="mt-3 flex flex-wrap gap-2">
            {periods.map(period => (
              <Link
                key={period.id}
                href={`/periode-absensi/${period.id}/rekap?pengupahan=atur#jenis-pengupahan`}
                className="btn btn-sm border border-default-200"
              >
                {period.name} · {period.start} – {period.end}
              </Link>
            ))}
            {!periods.length && <p className="text-sm">Belum ada periode absensi.</p>}
          </div>
        </details>
        <EmployeeDetails />
      </main>
      <EditEmployeeData />
      <EmployeeDelete />
    </>
  );
};

export default Page;
