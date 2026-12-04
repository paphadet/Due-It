import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import TextField from '../components/TextField.jsx';
import PillButton from '../components/PillButton.jsx';
import { useAuth } from '../auth.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,30}$/;

function validate({ username, email, password, confirm }) {
  const errors = {};
  if (!USERNAME_RE.test(username.trim())) {
    errors.username = 'Use 3–30 characters: letters, numbers, . _ -';
  }
  if (!EMAIL_RE.test(email.trim())) errors.email = 'Please enter a valid email.';
  if (password.length < 8) errors.password = 'Password must be at least 8 characters.';
  if (confirm !== password) errors.confirm = 'Passwords do not match.';
  return errors;
}

export default function SignUp() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ username: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const bind = (name) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (e) => {
      setValues((v) => ({ ...v, [name]: e.target.value }));
      if (errors[name]) setErrors((errs) => ({ ...errs, [name]: undefined }));
    },
  });

  async function handleSubmit(e) {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      const { needsConfirmation, email } = await register(values.username, values.email, values.password);
      if (needsConfirmation) {
        navigate('/sign-in', {
          replace: true,
          state: { notice: `We sent a confirmation link to ${email}. Confirm your email, then sign in.` },
        });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      if (err.field) setErrors({ [err.field]: err.message });
      else setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Get Started!">
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="auth-fields">
          <TextField label="Username" autoComplete="username" {...bind('username')} />
          <TextField label="Email" type="email" autoComplete="email" {...bind('email')} />
          <TextField label="Password" type="password" autoComplete="new-password" {...bind('password')} />
          <TextField
            label="Confirmed Password"
            type="password"
            autoComplete="new-password"
            {...bind('confirm')}
          />
        </div>

        {formError && (
          <p className="auth-form-error" role="alert">
            {formError}
          </p>
        )}

        <PillButton type="submit" disabled={submitting}>
          {submitting ? 'Signing up…' : 'Sign up'}
        </PillButton>
      </form>

      <p className="auth-switch">
        {'Already have an account?  '}
        <Link to="/sign-in">Sign-in</Link>
      </p>
    </AuthLayout>
  );
}
