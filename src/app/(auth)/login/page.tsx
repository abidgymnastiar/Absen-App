import type { Metadata } from 'next';
import Image from 'next/image';
import logo from '@/assets/images/absen-app-logo.png';
import LoginForm from './LoginForm';

export const metadata: Metadata = { title: 'Masuk | Absen App' };

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-body-bg px-4 py-10 text-default-900">
      <section className="w-full max-w-md rounded-2xl border border-default-200 bg-card p-7 shadow-lg shadow-slate-900/5 sm:p-9">
        <div className="mb-7 flex justify-center">
          <Image src={logo} alt="Absen App" priority width={240} className="h-auto w-48" />
        </div>

        <div className="mb-7 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Masuk ke akun Anda</h1>
          <p className="mt-2 text-sm text-default-500">Masukkan username dan password Anda.</p>
        </div>

        <LoginForm />

        <p className="mt-7 text-center text-xs text-default-500">© {new Date().getFullYear()} Absen App</p>
      </section>
    </main>
  );
}
