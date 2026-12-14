'use client';

import { FormEvent, ReactNode, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { ClubAccessContext, ClubRole } from './ClubAccess';

export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<ClubRole>('viewer');
  const [checking, setChecking] = useState(true);
  const [showLogin, setShowLogin] = useState(false);
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!supabase) { setChecking(false); return; }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setRole('viewer');
      setChecking(Boolean(next));
      setMessage('');
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session || !supabase) return;
    let active = true;
    const check = async () => {
      try {
        const { data, error } = await supabase!.rpc('club_access_role');
        if (!active) return;
        setRole(!error && (data === 'admin' || data === 'editor') ? data : 'viewer');
        if (error) setMessage('Chưa xác minh được quyền chỉnh sửa. Bạn vẫn có thể xem dữ liệu.');
        else setShowLogin(false);
      } catch {
        if (active) setMessage('Chưa xác minh được quyền chỉnh sửa. Bạn vẫn có thể xem dữ liệu.');
      } finally {
        if (active) setChecking(false);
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

  return <ClubAccessContext.Provider value={role}>
    <div className="auth-session-bar">
      <span>{checking ? 'Đang kiểm tra quyền…' : role === 'admin' ? 'Admin' : role === 'editor' ? 'Người được mời · Có quyền chỉnh sửa' : 'Chỉ xem'}{session?.user.email && ` · ${session.user.email}`}</span>
      {session
        ? <button type="button" className="btn-secondary" onClick={signOut}>Đăng xuất</button>
        : <button type="button" className="btn-secondary" onClick={() => setShowLogin(v => !v)} aria-expanded={showLogin}>{showLogin ? 'Đóng đăng nhập' : 'Đăng nhập để chỉnh sửa'}</button>}
      {role === 'admin' && <a className="btn-secondary" href="https://supabase.com/dashboard/project/umfrxgshugchjzoiekyu/auth/users" target="_blank" rel="noopener noreferrer">Quản lý lời mời</a>}
    </div>
    {showLogin && !session && <section className="card auth-card mx-auto my-4" aria-labelledby="auth-title">
      <h1 id="auth-title">Đăng nhập để chỉnh sửa</h1>
      <p>Khách có thể xem dữ liệu. Tài khoản được mời mới có quyền thêm, sửa và xóa.</p>
      {supabase ? <form onSubmit={signIn} className="auth-form">
        <label htmlFor="club-email">Email đã được mời</label>
        <input id="club-email" type="email" autoComplete="email" required className="input-field" value={email} onChange={e => setEmail(e.target.value)} placeholder="ban@example.com" />
        <button type="submit" className="btn-primary" disabled={sending}>{sending ? 'Đang gửi…' : 'Gửi liên kết đăng nhập'}</button>
      </form> : <p role="alert">Chưa cấu hình kết nối. Hãy liên hệ quản trị viên.</p>}
    </section>}
    {message && <p role="status" className="app-main py-2">{message}</p>}
    {children}
  </ClubAccessContext.Provider>;
}
