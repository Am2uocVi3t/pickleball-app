'use client';

import { FormEvent, ReactNode, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [access, setAccess] = useState<'checking' | 'allowed' | 'denied' | 'error'>('checking');
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!supabase) return;
    // Keep the auth callback synchronous; database calls run in a separate effect.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setAccess('checking');
      setReady(true);
      setMessage('');
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session || !supabase) return;
    let active = true;
    const check = async () => {
      try {
        const { data, error } = await supabase!.rpc('is_club_member');
        if (active) setAccess(error ? 'error' : data === true ? 'allowed' : 'denied');
      } catch {
        if (active) setAccess('error');
      }
    };
    void check();
    return () => { active = false; };
  }, [session]);

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || sending) return;
    setSending(true);
    setMessage('');
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: false, emailRedirectTo: window.location.origin + '/' },
      });
      setMessage(error
        ? 'Chưa gửi được liên kết. Hãy dùng email đã được mời hoặc liên hệ quản trị viên.'
        : 'Nếu email đã được mời, bạn sẽ nhận được liên kết đăng nhập. Hãy kiểm tra cả thư rác.');
    } catch {
      setMessage('Không kết nối được. Hãy kiểm tra mạng và thử lại.');
    } finally {
      setSending(false);
    }
  };

  const signOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) setMessage('Chưa đăng xuất được. Hãy thử lại.');
  };

  if (session && access === 'allowed') {
    return <>
      <div className="auth-session-bar">
        <span>Đã đăng nhập: {session.user.email}</span>
        <button type="button" className="btn-secondary" onClick={signOut}>Đăng xuất</button>
      </div>
      {children}
    </>;
  }

  const loading = Boolean(supabase) && (!ready || Boolean(session && access === 'checking'));
  return <main className="auth-screen">
    <section className="card auth-card" aria-labelledby="auth-title">
      <p className="auth-club-name">CLB Pickleball</p>
      <h1 id="auth-title">{loading ? 'Đang kiểm tra đăng nhập…' : 'Đăng nhập câu lạc bộ'}</h1>
      {!supabase ? <p role="alert">Chưa cấu hình kết nối. Hãy liên hệ quản trị viên.</p>
        : loading ? <p role="status">Vui lòng chờ trong giây lát.</p>
        : session ? <>
          <p role="alert">{access === 'error'
            ? 'Chưa kiểm tra được quyền truy cập. Hãy thử tải lại hoặc liên hệ quản trị viên.'
            : 'Tài khoản này chưa có quyền truy cập câu lạc bộ. Hãy liên hệ quản trị viên để được mời.'}</p>
          <button type="button" className="btn-secondary" onClick={signOut}>Đăng xuất</button>
        </> : <>
          <p>Chỉ thành viên được mời mới có thể xem và cập nhật trận đấu, quỹ nhóm.</p>
          <form onSubmit={signIn} className="auth-form">
            <label htmlFor="club-email">Email đã được mời</label>
            <input id="club-email" type="email" autoComplete="email" required className="input-field" value={email} onChange={e => setEmail(e.target.value)} placeholder="ban@example.com" />
            <button type="submit" className="btn-primary" disabled={sending}>{sending ? 'Đang gửi…' : 'Gửi liên kết đăng nhập'}</button>
          </form>
        </>}
      {message && <p role="status">{message}</p>}
    </section>
  </main>;
}
