'use client';

import { useEffect, useRef, useState } from 'react';
import { authApi } from '@/lib/api';
import type { UserBundle } from '@/types/teammatch';

interface AuthModalProps {
  open: boolean;
  initialMode: 'in' | 'up';
  onClose: () => void;
  onAuthenticated: (bundle: UserBundle, message: string) => void;
  onToast: (msg: string) => void;
}

export default function AuthModal({
  open,
  initialMode,
  onClose,
  onAuthenticated,
  onToast,
}: AuthModalProps) {
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>(initialMode);
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [name, setName] = useState('');
  const [dept, setDept] = useState('Computer Engineering');
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const firstInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setErrorMsg('');
    setInfoMsg('');
    if (!open) {
      setIdentifier('');
      setEmail('');
      setPassword('');
      setStudentCode('');
      setName('');
    }
  }, [initialMode, open]);

  useEffect(() => {
    if (!open) return;
    firstInputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (mode === 'reset') {
      if (!/.+@.+\..+/.test(email.trim())) {
        setErrorMsg('Enter a valid email address');
        return;
      }
      setSubmitting(true);
      try {
        const res = await authApi.requestPasswordReset(email.trim());
        setInfoMsg(res.message);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to process reset request');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'up') {
      if (!name.trim()) {
        setErrorMsg('Please enter your full name');
        return;
      }
      if (studentCode.trim() && !/^[A-Za-z0-9_-]{2,32}$/.test(studentCode.trim())) {
        setErrorMsg('Student ID must be 2-32 letters, numbers, - or _');
        return;
      }
      if (!/.+@.+\..+/.test(email.trim())) {
        setErrorMsg('Enter a valid college email address');
        return;
      }
    } else if (!identifier.trim()) {
      setErrorMsg('Enter your college email or Student ID');
      return;
    }

    if (password.length < 8) {
      setErrorMsg('Password needs at least 8 characters');
      return;
    }

    setSubmitting(true);
    try {
      const bundle =
        mode === 'up'
          ? await authApi.signup({
              email: email.trim(),
              password,
              studentCode: studentCode.trim() || undefined,
              name: name.trim(),
              dept: dept.trim() || undefined,
            })
          : await authApi.login({
              identifier: identifier.trim(),
              password,
            });

      onAuthenticated(
        bundle,
        mode === 'up'
          ? `Account created (${bundle.profile?.studentCode || 'Student'})`
          : 'Signed in successfully'
      );
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed';
      setErrorMsg(msg);
      onToast(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoIdentifier: string) => {
    setMode('in');
    setErrorMsg('');
    setInfoMsg('');
    setIdentifier(demoIdentifier);
    setPassword('demo1234');
  };

  const handleOneClickDemo = async (
    role: 'general' | 'student' | 'recruiter' | 'reviewer' | 'admin'
  ) => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      const bundle = await authApi.demoLogin(role);
      onAuthenticated(bundle, `Signed in as ${bundle.profile?.name || bundle.user.email}`);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Demo login unavailable';
      setErrorMsg(msg);
      onToast(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="mod on"
      id="mod"
      role="dialog"
      aria-modal="true"
      aria-labelledby="authModalTitle"
      onClick={(e) => {
        if ((e.target as HTMLElement).id === 'mod') onClose();
      }}
    >
      <div className="card" id="mc">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 id="authModalTitle">
            {mode === 'up'
              ? 'Create your account'
              : mode === 'reset'
                ? 'Reset password'
                : 'Welcome back'}
          </h3>
          <button
            type="button"
            className="btn sm"
            onClick={onClose}
            aria-label="Close dialog"
            style={{ borderColor: 'var(--bd)' }}
          >
            &times;
          </button>
        </div>

        <p className="mu" style={{ fontSize: 13, marginTop: 6 }}>
          {mode === 'up'
            ? 'Registers a real student account & Student ID in SQL with an httpOnly JWT session.'
            : mode === 'reset'
              ? 'Enter your registered college email to request a reset token.'
              : 'Sign in with your college email or Student ID (e.g. TM-2027-001).'}
        </p>

        {mode !== 'reset' && (
          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn sm pri"
              disabled={submitting}
              onClick={() => handleOneClickDemo('general')}
              style={{ fontSize: 12 }}
            >
              1-Click General Demo
            </button>
            <button
              type="button"
              className="btn sm"
              onClick={() => fillDemo('aarav@college.edu')}
              style={{ fontSize: 12 }}
            >
              Student
            </button>
            <button
              type="button"
              className="btn sm"
              onClick={() => fillDemo('recruiter@campus.edu')}
              style={{ fontSize: 12 }}
            >
              Recruiter
            </button>
            <button
              type="button"
              className="btn sm"
              onClick={() => fillDemo('reviewer@campus.edu')}
              style={{ fontSize: 12 }}
            >
              Reviewer
            </button>
            <button
              type="button"
              className="btn sm"
              onClick={() => fillDemo('admin@campus.edu')}
              style={{ fontSize: 12 }}
            >
              Admin
            </button>
          </div>
        )}

        {errorMsg && (
          <p
            role="alert"
            style={{
              marginTop: 12,
              padding: '10px 12px',
              borderRadius: 8,
              border: '1px solid var(--warn)',
              background: 'rgba(217, 160, 91, 0.12)',
              color: 'var(--warn)',
              fontSize: 13,
            }}
          >
            {errorMsg}
          </p>
        )}

        {infoMsg && (
          <p
            role="status"
            style={{
              marginTop: 12,
              padding: '10px 12px',
              borderRadius: 8,
              border: '1px solid var(--ok)',
              background: 'rgba(143, 181, 138, 0.12)',
              color: 'var(--ok)',
              fontSize: 13,
            }}
          >
            {infoMsg}
          </p>
        )}

        <form onSubmit={handleSubmit} noValidate>
          {mode === 'up' && (
            <>
              <label htmlFor="authName">Full name</label>
              <input
                id="authName"
                ref={firstInputRef}
                value={name}
                maxLength={120}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name (e.g. Siddhi)"
                required
              />

              <label htmlFor="authStudentId">Student / College ID (optional, saved in SQL)</label>
              <input
                id="authStudentId"
                value={studentCode}
                maxLength={32}
                onChange={(e) => setStudentCode(e.target.value)}
                placeholder="e.g. CS-2027-104"
              />

              <label htmlFor="authDept">Department</label>
              <input
                id="authDept"
                value={dept}
                maxLength={120}
                onChange={(e) => setDept(e.target.value)}
                placeholder="Computer Engineering"
              />

              <label htmlFor="em">College email</label>
              <input
                id="em"
                type="email"
                placeholder="you@college.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </>
          )}

          {mode === 'in' && (
            <>
              <label htmlFor="authId">College email or Student ID</label>
              <input
                id="authId"
                ref={firstInputRef}
                placeholder="you@gmail.com or TM-2027-001"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />
            </>
          )}

          {mode === 'reset' && (
            <>
              <label htmlFor="resetEmail">College email</label>
              <input
                id="resetEmail"
                ref={firstInputRef}
                type="email"
                placeholder="you@college.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </>
          )}

          {mode !== 'reset' && (
            <>
              <label htmlFor="pw">Password</label>
              <input
                id="pw"
                type="password"
                placeholder="8+ characters"
                value={password}
                maxLength={128}
                aria-invalid={Boolean(errorMsg) || undefined}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </>
          )}

          <button
            type="submit"
            className="btn pri"
            disabled={submitting}
            style={{ marginTop: 20, width: '100%', justifyContent: 'center' }}
          >
            {submitting
              ? 'Please wait...'
              : mode === 'up'
                ? 'Create account'
                : mode === 'reset'
                  ? 'Send reset link'
                  : 'Sign in'}
          </button>
        </form>

        <div
          className="mu"
          style={{
            fontSize: 13,
            marginTop: 14,
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              setInfoMsg('');
              setMode(mode === 'up' ? 'in' : 'up');
            }}
            style={{
              background: 'none',
              border: 0,
              color: 'var(--brass)',
              cursor: 'pointer',
              textDecoration: 'underline',
            }}
          >
            {mode === 'up' ? 'Already have an account? Sign in' : 'New? Create an account'}
          </button>

          {mode !== 'reset' && (
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setInfoMsg('');
                setMode('reset');
              }}
              style={{
                background: 'none',
                border: 0,
                color: 'var(--mu)',
                cursor: 'pointer',
                textDecoration: 'underline',
              }}
            >
              Forgot password?
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
