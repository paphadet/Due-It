import { useId } from 'react';

export default function TextField({ label, error, className = '', ...inputProps }) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className={`auth-field ${className}`}>
      <label className="auth-field__label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="auth-field__input"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        {...inputProps}
      />
      {error && (
        <p id={errorId} className="auth-field__error">
          {error}
        </p>
      )}
    </div>
  );
}
