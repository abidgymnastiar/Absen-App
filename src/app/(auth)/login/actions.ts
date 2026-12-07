'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { verifyPassword } from '@/lib/password';
import { createSessionToken, SESSION_COOKIE } from '@/lib/session';

export type LoginState = { error?: string };

export async function loginAction(
  _previousState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const username = String(formData.get('username') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  if (!username || !password) return { error: 'Masukkan username dan password.' };
  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
    return { error: 'Konfigurasi autentikasi belum lengkap. Hubungi administrator.' };
  }

  try {
    const user = await prisma.user.findUnique({ where: { username } });
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return { error: 'Username atau password salah.' };
    }

    const remember = formData.get('remember') === 'on';
    const maxAge = remember ? 60 * 60 * 24 * 30 : 60 * 60 * 12;
    const expiresAt = Date.now() + maxAge * 1000;
    const token = await createSessionToken(user.username, expiresAt);
    const cookieStore = await cookies();

    cookieStore.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge,
    });
  } catch {
    return { error: 'Login gagal diproses. Periksa koneksi database dan coba lagi.' };
  }

  redirect('/periode-absensi');
}

export async function logoutAction() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  redirect('/login');
}
