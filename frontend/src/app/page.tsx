'use client';

import { useEffect, useRef, useState } from 'react';
import AppShell from '@/components/AppShell';
import AuthModal from '@/components/AuthModal';
import ErrorBoundary from '@/components/ErrorBoundary';
import LandingView from '@/components/LandingView';
import { assertBundleIdentity, authApi, IdentityMismatchError } from '@/lib/api';
import type { UserBundle } from '@/types/teammatch';

export default function HomePage() {
  const [bundle, setBundle] = useState<UserBundle | null>(null);
  const [identityError, setIdentityError] = useState('');
  const [checkingSession, setCheckingSession] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'in' | 'up'>('in');
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastVisible(false);
    }, 2400);
  };

  const applyVerifiedBundle = (nextBundle: UserBundle | null) => {
    if (!nextBundle) {
      setBundle(null);
      return true;
    }
    try {
      const verified = assertBundleIdentity(nextBundle);
      setIdentityError('');
      setBundle(verified);
      return true;
    } catch (err) {
      const msg =
        err instanceof IdentityMismatchError
          ? err.message
          : 'Account identity verification failed. Signed out for safety.';
      setBundle(null);
      setIdentityError(msg);
      showToast(msg);
      return false;
    }
  };

  useEffect(() => {
    let active = true;
    const restore = async () => {
      try {
        const me = await authApi.me();
        if (active) applyVerifiedBundle(me);
      } catch (err) {
        if (active && err instanceof IdentityMismatchError) {
          setIdentityError(err.message);
        }
      } finally {
        if (active) setCheckingSession(false);
      }
    };
    restore();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleOpenAuth = (mode: 'in' | 'up') => {
    setIdentityError('');
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  const handleSignOut = async () => {
    setBundle(null);
    setIdentityError('');
    try {
      await authApi.logout();
    } catch {
      // Clear local session regardless
    }
    window.scrollTo(0, 0);
    showToast('Signed out');
  };

  const handleQuickDemo = async () => {
    setBundle(null);
    setIdentityError('');
    try {
      const demoBundle = await authApi.demoLogin('general');
      if (applyVerifiedBundle(demoBundle)) {
        showToast(`Signed in as ${demoBundle.profile?.name || demoBundle.user.email}`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to start demo session');
      handleOpenAuth('in');
    }
  };

  if (checkingSession) {
    return (
      <main className="pg" style={{ margin: '0 auto' }}>
        <div className="sk" />
        <div className="sk" style={{ marginTop: 14 }} />
      </main>
    );
  }

  return (
    <ErrorBoundary>
      {identityError && !bundle && (
        <div
          role="alert"
          style={{
            position: 'fixed',
            top: 16,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 90,
            maxWidth: 520,
            width: 'calc(100% - 32px)',
            padding: '12px 16px',
            borderRadius: 10,
            background: '#2a1f16',
            border: '1px solid var(--warn)',
            color: 'var(--warn)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <span style={{ fontSize: 13 }}>{identityError}</span>
          <button
            type="button"
            className="btn sm"
            onClick={() => setIdentityError('')}
          >
            Dismiss
          </button>
        </div>
      )}

      {!bundle ? (
        <LandingView onOpenAuth={handleOpenAuth} onQuickDemo={handleQuickDemo} />
      ) : (
        <AppShell
          key={bundle.user.id}
          bundle={bundle}
          onBundleChange={(next) => applyVerifiedBundle(next)}
          onSignOut={handleSignOut}
          onToast={showToast}
        />
      )}

      <AuthModal
        open={authModalOpen}
        initialMode={authMode}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(nextBundle, msg) => {
          setBundle(null);
          if (applyVerifiedBundle(nextBundle)) {
            showToast(msg);
          }
        }}
        onToast={showToast}
      />

      <div id="toast" className={toastVisible ? 'on' : ''} role="status" aria-live="polite">
        {toastMsg}
      </div>
    </ErrorBoundary>
  );
}
