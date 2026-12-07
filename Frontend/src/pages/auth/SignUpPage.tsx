// หน้า Sign up: สมัครสมาชิก (ตรวจข้อมูลในฟอร์มก่อนส่งไป Backend)
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../../features/auth/AuthLayout';
import { FormMessage, PillButton, TextField, authSwitchClass } from '../../features/auth/AuthFields';
import { useAuth } from '../../features/auth/AuthContext';
import { ApiError } from '../../lib/api';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,30}$/;

type Values = { username: string; email: string; password: string; confirm: string };
type Errors = Partial<Record<keyof Values, string>>;

// ตรวจข้อมูลในฟอร์ม คืน error ของแต่ละช่อง
function validate({ username, email, password, confirm }: Values): Errors {
  const errors: Errors = {};
  if (!USERNAME_RE.test(username.trim())) errors.username = 'Use 3–30 characters: letters, numbers, . _ -';
  if (!EMAIL_RE.test(email.trim())) errors.email = 'Please enter a valid email.';
  if (password.length < 8) errors.password = 'Password must be at least 8 characters.';
  if (confirm !== password) errors.confirm = 'Passwords do not match.';
  return errors;
}

export default function SignUpPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [values, setValues] = useState<Values>({ username: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const bind = (name: keyof Values) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      setValues((v) => ({ ...v, [name]: e.target.value }));
      if (errors[name]) setErrors((errs) => ({ ...errs, [name]: undefined }));
    },
  });

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      const result = await register(values.username, values.email, values.password);
      if (result.needsConfirmation) {
        navigate('/sign-in', {
          replace: true,
          state: {
            from,
            notice: `We sent a confirmation link to ${result.email}. Confirm your email, then sign in.`,
          },
        });
      } else {
        navigate(from ?? '/', { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiError && err.field) setErrors({ [err.field]: err.message });
      else setFormError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Get Started!">
      <form className="flex w-full flex-col items-center" onSubmit={handleSubmit} noValidate>
        <div className="mt-[22px] flex w-full flex-col gap-[17px]">
          <TextField label="Username" autoComplete="username" {...bind('username')} />
          <TextField label="Email" type="email" autoComplete="email" {...bind('email')} />
          <TextField label="Password" type="password" autoComplete="new-password" {...bind('password')} />
          <TextField label="Confirmed Password" type="password" autoComplete="new-password" {...bind('confirm')} />
        </div>

        {formError && <FormMessage>{formError}</FormMessage>}

        <PillButton type="submit" disabled={submitting} className={formError ? 'mt-3' : undefined}>
          {submitting ? 'Signing up…' : 'Sign up'}
        </PillButton>
      </form>

      <p className={authSwitchClass}>
        {'Already have an account?  '}
        <Link to="/sign-in" state={from ? { from } : undefined}>
          Sign-in
        </Link>
      </p>
    </AuthLayout>
  );
}
