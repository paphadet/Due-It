// หน้าลืมรหัสผ่าน: กรอกอีเมลเพื่อรับลิงก์รีเซ็ตรหัสผ่าน (Supabase เป็นคนส่งอีเมล)
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from '../../features/auth/AuthLayout';
import { FormMessage, PillButton, TextField, authSwitchClass } from '../../features/auth/AuthFields';
import { api } from '../../lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Forgot Password?">
      {sent ? (
        <FormMessage tone="notice">
          If an account uses {email.trim()}, we sent it a link to reset the password. Check your inbox.
        </FormMessage>
      ) : (
        <form className="flex w-full flex-col items-center" onSubmit={handleSubmit} noValidate>
          <p className="mt-4 text-center text-sm text-body">Enter the email of your account and we will send you a reset link.</p>
          <div className="mt-[22px] w-full">
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {error && <FormMessage>{error}</FormMessage>}
          <PillButton type="submit" disabled={submitting} className={error ? 'mt-3' : undefined}>
            {submitting ? 'Sending…' : 'Send reset link'}
          </PillButton>
        </form>
      )}
      <p className={authSwitchClass}>
        {'Remembered it?  '}
        <Link to="/sign-in">Sign-in</Link>
      </p>
    </AuthLayout>
  );
}
