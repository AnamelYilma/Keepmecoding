'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useActionState, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { CustomSelect, type SelectOption } from '@/components/ui/CustomSelect';
import {
  requestPasswordResetAction,
  resendConfirmationAction,
  signInAction,
  signUpAction,
  updatePasswordAction,
  type AuthActionResult,
} from './actions';

type AuthMode = 'signup' | 'login' | 'forgot' | 'reset' | 'resend';
type FieldName = 'fullName' | 'email' | 'password' | 'confirmPassword';
type FieldErrors = Partial<Record<FieldName, string>>;
const initialState: AuthActionResult = {};
// Same rule as actions.ts, so the browser and the server agree.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FIELD_ORDER: FieldName[] = ['fullName', 'email', 'password', 'confirmPassword'];

const roleOptions: SelectOption[] = [
  { value: 'Web development', label: 'Web development' },
  { value: 'Mobile development', label: 'Mobile development' },
  { value: 'Backend development', label: 'Backend development' },
  { value: 'Blockchain', label: 'Blockchain' },
  { value: 'Data & AI', label: 'Data & AI' },
  { value: 'DevOps', label: 'DevOps' },
  { value: 'Other', label: 'Other' },
];

const levelOptions: SelectOption[] = [
  { value: 'Beginner', label: 'Beginner' },
  { value: 'Junior', label: 'Junior' },
  { value: 'Intermediate', label: 'Intermediate' },
  { value: 'Senior', label: 'Senior' },
];

const genderOptions: SelectOption[] = [
  { value: 'Prefer not to say', label: 'Prefer not to say' },
  { value: 'Female', label: 'Female' },
  { value: 'Male', label: 'Male' },
];

const COPY: Record<AuthMode, { title: string; description: string; submit: string; pending: string }> = {
  login: {
    title: 'Sign in',
    description: 'Open your practice workspace and challenge history.',
    submit: 'Sign in',
    pending: 'Signing in…',
  },
  signup: {
    title: 'Create your account',
    description: 'You need an account to practice, save your attempts and share challenges.',
    submit: 'Create account',
    pending: 'Creating your account…',
  },
  forgot: {
    title: 'Reset your password',
    description: 'Enter the email you signed up with. If an account exists, we send a reset link to it.',
    submit: 'Send reset link',
    pending: 'Sending…',
  },
  resend: {
    title: 'Send a new confirmation email',
    description: 'Enter the email you signed up with. If you already confirmed it, you can sign in now.',
    submit: 'Send confirmation email',
    pending: 'Sending…',
  },
  reset: {
    title: 'Choose a new password',
    description: 'Your new password replaces the old one after you save it.',
    submit: 'Save new password',
    pending: 'Saving…',
  },
};

function validate(mode: AuthMode, form: HTMLFormElement): FieldErrors {
  const value = (name: string) => String(new FormData(form).get(name) ?? '');
  const errors: FieldErrors = {};
  if (mode === 'signup') {
    const name = value('fullName').trim();
    if (!name) errors.fullName = 'Enter your name.';
    else if (name.length < 2 || name.length > 80) errors.fullName = 'Use 2 to 80 characters.';
  }
  if (mode !== 'reset') {
    const email = value('email').trim();
    if (!email) errors.email = 'Enter your email address.';
    else if (!EMAIL_PATTERN.test(email)) errors.email = 'Enter an email like name@example.com.';
  }
  if (mode !== 'forgot' && mode !== 'resend') {
    const password = value('password');
    if (!password) errors.password = 'Enter your password.';
    else if (mode !== 'login' && password.length < 8) errors.password = 'Use at least 8 characters.';
  }
  if (mode === 'signup' || mode === 'reset') {
    const confirm = value('confirmPassword');
    if (!confirm) errors.confirmPassword = 'Enter the password again.';
    else if (confirm !== value('password')) errors.confirmPassword = 'The two passwords do not match.';
  }
  return errors;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="auth-field-error">
      <AlertCircle size={14} className="auth-feedback-icon" aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}

export default function AuthForm({ mode }: { mode: AuthMode }) {
  const searchParams = useSearchParams();
  const next = searchParams.get('next');

  const action =
    mode === 'signup'
      ? signUpAction
      : mode === 'login'
      ? signInAction
      : mode === 'forgot'
      ? requestPasswordResetAction
      : mode === 'resend'
      ? resendConfirmationAction
      : updatePasswordAction;
  const [state, formAction, pending] = useActionState(action, initialState);
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState('Web development');
  const [selectedLevel, setSelectedLevel] = useState('Intermediate');
  const [selectedGender, setSelectedGender] = useState('Prefer not to say');
  // Name and email are kept in state so a failed attempt does not clear them.
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const isSignup = mode === 'signup';
  const isLogin = mode === 'login';
  const isForgot = mode === 'forgot';
  const isReset = mode === 'reset';
  const isResend = mode === 'resend';
  const emailConfirmed = isLogin && searchParams.get('confirmed') === '1';
  const copy = COPY[mode];
  const hasSuccess = Boolean(state.success?.trim());
  const withNext = (path: string) => (next ? `${path}?next=${encodeURIComponent(next)}` : path);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const found = validate(mode, event.currentTarget);
    setErrors(found);
    const first = FIELD_ORDER.find((field) => found[field]);
    if (first) {
      event.preventDefault();
      event.currentTarget.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
    }
  }

  function clearError(field: FieldName) {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  const inputProps = (field: FieldName, hintId?: string) => ({
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': [errors[field] ? `${field}-error` : '', hintId ?? ''].filter(Boolean).join(' ') || undefined,
    onInput: () => clearError(field),
  });

  const emailField = (
    <div className="auth-field">
      <label htmlFor="auth-email" className="auth-field-label">Email address</label>
      <input
        id="auth-email"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="you@example.com"
        maxLength={254}
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        {...inputProps('email')}
      />
      <FieldError id="email-error" message={errors.email} />
    </div>
  );

  const passwordFields = (
    <>
      <div className="auth-field">
        <div className="auth-field-label">
          <label htmlFor="auth-password">{isReset ? 'New password' : 'Password'}</label>
          {isLogin && (
            <Link href="/forgot-password" className="auth-field-link">
              Forgot password?
            </Link>
          )}
        </div>
        <div className="auth-password-wrap">
          <input
            id="auth-password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            minLength={isLogin ? undefined : 8}
            required
            {...inputProps('password', isLogin ? undefined : 'password-hint')}
          />
          <button
            type="button"
            className="auth-password-toggle"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-controls="auth-password"
          >
            {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        </div>
        {!isLogin && !errors.password && (
          <p id="password-hint" className="auth-field-hint">At least 8 characters.</p>
        )}
        <FieldError id="password-error" message={errors.password} />
      </div>

      {(isSignup || isReset) && (
        <div className="auth-field">
          <label htmlFor="auth-confirm" className="auth-field-label">Confirm password</label>
          <input
            id="auth-confirm"
            name="confirmPassword"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            minLength={8}
            required
            {...inputProps('confirmPassword')}
          />
          <FieldError id="confirmPassword-error" message={errors.confirmPassword} />
        </div>
      )}
    </>
  );

  return (
    <>
      <div className="auth-form-heading">
        <h1>{copy.title}</h1>
        <p>{copy.description}</p>
      </div>

      {emailConfirmed && !state.error && (
        <div className="auth-feedback auth-feedback--success" role="status">
          <CheckCircle2 size={16} className="auth-feedback-icon" aria-hidden="true" />
          <span>Your email is confirmed. Sign in to open your account.</span>
        </div>
      )}

      {state.error?.trim() && !pending && (
        <div className="auth-feedback auth-feedback--error" role="alert">
          <AlertCircle size={16} className="auth-feedback-icon" aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      )}

      {hasSuccess && (
        <div className="auth-feedback auth-feedback--success" role="status">
          <CheckCircle2 size={16} className="auth-feedback-icon" aria-hidden="true" />
          <span>{state.success}</span>
        </div>
      )}

      {!hasSuccess && (
        <form className="auth-form" action={formAction} onSubmit={handleSubmit} noValidate aria-busy={pending}>
          {next && <input type="hidden" name="next" value={next} />}

          {isSignup ? (
            <>
              <fieldset className="auth-group">
                <legend>Your account</legend>
                <div className="auth-field">
                  <label htmlFor="auth-name" className="auth-field-label">Full name</label>
                  <input
                    id="auth-name"
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    minLength={2}
                    maxLength={80}
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    {...inputProps('fullName')}
                  />
                  <FieldError id="fullName-error" message={errors.fullName} />
                </div>
                {emailField}
                {passwordFields}
              </fieldset>

              <fieldset className="auth-group">
                <legend>Your practice</legend>
                <p className="auth-group-hint">These help pick a starting difficulty. You can change them later.</p>
                <div className="auth-field-row">
                  <div className="auth-field">
                    <span className="auth-field-label">I work mostly in</span>
                    <input type="hidden" name="role" value={selectedRole} />
                    <CustomSelect
                      value={selectedRole}
                      onChange={setSelectedRole}
                      options={roleOptions}
                      placeholder="Select track"
                      aria-label="I work mostly in"
                      className="auth-custom-select"
                    />
                  </div>
                  <div className="auth-field">
                    <span className="auth-field-label">Experience level</span>
                    <input type="hidden" name="level" value={selectedLevel} />
                    <CustomSelect
                      value={selectedLevel}
                      onChange={setSelectedLevel}
                      options={levelOptions}
                      placeholder="Select level"
                      aria-label="Experience level"
                      className="auth-custom-select"
                    />
                  </div>
                </div>
                <div className="auth-field">
                  <span className="auth-field-label">
                    <span>
                      Gender <span className="auth-optional">(optional)</span>
                    </span>
                  </span>
                  <input type="hidden" name="gender" value={selectedGender} />
                  <CustomSelect
                    value={selectedGender}
                    onChange={setSelectedGender}
                    options={genderOptions}
                    placeholder="Select gender"
                    aria-label="Gender (optional)"
                    className="auth-custom-select"
                  />
                </div>
              </fieldset>
            </>
          ) : (
            <>
              {(isLogin || isForgot || isResend) && emailField}
              {(isLogin || isReset) && passwordFields}
            </>
          )}

          <button className="auth-submit" type="submit" disabled={pending}>
            <span>{pending ? copy.pending : copy.submit}</span>
            {!pending && <ArrowRight size={17} aria-hidden="true" />}
          </button>
        </form>
      )}

      <div className="auth-switch">
        {isSignup && (
          <p>
            Already have an account?{' '}
            <Link className="auth-text-link" href={withNext('/login')}>Sign in</Link>
          </p>
        )}
        {isLogin && (
          <p>
            New to Keep Me Coding?{' '}
            <Link className="auth-text-link" href={withNext('/signup')}>Create an account</Link>
          </p>
        )}
        {(isForgot || isResend || (isReset && hasSuccess)) && (
          <p>
            <Link className="auth-text-link" href="/login">Back to sign in</Link>
          </p>
        )}
        {isReset && !hasSuccess && (
          <p>
            Link not working?{' '}
            <Link className="auth-text-link" href="/forgot-password">Request a new reset link</Link>
          </p>
        )}
        {(isSignup || isLogin) && (
          <p>
            <Link className="auth-text-link" href="/privacy">Privacy policy</Link>
          </p>
        )}
      </div>
    </>
  );
}
