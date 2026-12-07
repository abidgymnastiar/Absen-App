import type { Metadata } from 'next';
import { logoutAction } from '../login/actions';

export const metadata: Metadata = { title: 'Keluar | Absen App' };

export default function LogoutPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-body-bg px-4 py-10 text-default-900">
      <section className="w-full max-w-sm rounded-2xl border border-default-200 bg-card p-8 text-center shadow-lg shadow-slate-900/5">
        <h1 className="text-2xl font-semibold">Keluar dari Absen App?</h1>
        <p className="mt-2 text-sm text-default-500">Sesi Anda akan diakhiri di perangkat ini.</p>
        <form action={logoutAction} className="mt-6">
          <button className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-600">
            Keluar
          </button>
        </form>
      </section>
    </main>
  );
}
