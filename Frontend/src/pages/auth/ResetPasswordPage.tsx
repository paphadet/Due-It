// หน้าตั้งรหัสผ่านใหม่ (เปิดจากลิงก์ในอีเมลรีเซ็ตรหัสผ่าน)
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../../features/auth/AuthLayout';
import { FormMessage, PillButton, TextField, authSwitchClass } from '../../features/auth/AuthFields';
import { api, ApiError } from '../../lib/api';

/** ลิงก์ในอีเมลรีเซ็ตของ Supabase จะพามาหน้านี้ พร้อม "#access_token=…&type=recovery" ใน URL */
function readRecoveryToken() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  if (params.get('type') !== 'recovery') return null;
  return params.get('access_token');
}

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [token] = useState(readRecoveryToken);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ password?: string; confirm?: string; form?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    const found: typeof errors = {};
    if (password.length < 8) found.password = 'Password must be at least 8 characters.';
    if (confirm !== password) found.confirm = 'Passwords do not match.';
    setErrors(found);
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      await api.resetPassword(token, password);
      navigate('/sign-in', { replace: true, state: { notice: 'Your password was changed. Sign in with the new one.' } });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setErrors({ form: 'This reset link has expired. Ask for a new one.' });
      } else if (err instanceof ApiError && err.field === 'password') {
        setErrors({ password: err.message });
      } else {
        setErrors({ form: (err as Error).message });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="New Password">
      {!token ? (
        <>
          <FormMessage>This reset link is not valid or has expired.</FormMessage>
          <p className={authSwitchClass}>
            <Link to="/forgot-password">Send a new reset link</Link>
          </p>
        </>
      ) : (
        <form className="flex w-full flex-col items-center" onSubmit={handleSubmit} noValidate>
          <div className="mt-[22px] flex w-full flex-col gap-[17px]">
            <TextField
              label="New Password"
              type="password"
              autoComplete="new-password"
              value={password}
              error={errors.password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <TextField
              label="Confirmed Password"
              type="password"
              autoComplete="new-password"
              value={confirm}
              error={errors.confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </div>
          {errors.form && <FormMessage>{errors.form}</FormMessage>}
          <PillButton type="submit" disabled={submitting} className={errors.form ? 'mt-3' : undefined}>
            {submitting ? 'Saving…' : 'Save password'}
          </PillButton>
        </form>
      )}
    </AuthLayout>
  );
}
