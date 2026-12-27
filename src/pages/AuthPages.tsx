import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { AppRoute } from '../types/resume';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/ToastProvider';

interface AuthPageProps {
  mode: 'login' | 'register' | 'forgot-password';
  navigate: (route: AppRoute) => void;
  onSuccess: () => void;
}

export function AuthPage({ mode, navigate, onSuccess }: AuthPageProps) {
  const { signInWithGoogle, signingIn } = useAuth();
  const { showToast } = useToast();
  const [error, setError] = useState('');

  const handleGoogleAuth = async () => {
    setError('');
    try {
      await signInWithGoogle();
      showToast(
        mode === 'register' ? 'Welcome to Resumint.' : 'Signed in successfully.',
        'success'
      );
      onSuccess();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled or failed.';
      if (msg.includes('popup-closed-by-user')) {
        setError('Sign-in window was closed before completing.');
      } else if (msg.includes('popup-blocked')) {
        setError('Your browser blocked the sign-in popup. Please allow popups and try again.');
      } else {
        setError('Could not complete Google sign-in. Please try again.');
      }
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-6 py-16 bg-[#F8F9FA]">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-8">
        <button
          type="button"
          onClick={() => navigate({ name: 'landing' })}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to home</span>
        </button>

        {mode === 'forgot-password' ? (
          <>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Password recovery
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Resumint uses Google Sign-In for account authentication, so you never have to remember a separate Resumint password.
            </p>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              If you need to reset your Google password, visit your Google Account security settings and then sign back in below.
            </p>
            <button
              type="button"
              onClick={() => navigate({ name: 'login' })}
              className="mt-6 w-full py-2.5 px-4 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Return to sign in
            </button>
          </>
        ) : (
          <>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              {mode === 'register' ? 'Create your account' : 'Sign in to Resumint'}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {mode === 'register'
                ? 'Save your resumes securely, access AI writing assistance, and export PDF or DOCX files.'
                : 'Continue editing your saved resumes, ATS reports, and tailored applications.'}
            </p>

            {error && (
              <div
                role="alert"
                className="mt-5 p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md"
              >
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleAuth}
              disabled={signingIn}
              className="mt-6 w-full flex items-center justify-center gap-3 py-2.5 px-4 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>{signingIn ? 'Signing in…' : 'Continue with Google'}</span>
            </button>

            <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              {mode === 'register' ? (
                <span>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => navigate({ name: 'login' })}
                    className="font-medium text-[#1E3A8A] hover:underline cursor-pointer"
                  >
                    Sign in
                  </button>
                </span>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => navigate({ name: 'register' })}
                    className="font-medium text-[#1E3A8A] hover:underline cursor-pointer"
                  >
                    Create account
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate({ name: 'forgot-password' })}
                    className="hover:text-slate-900 cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
