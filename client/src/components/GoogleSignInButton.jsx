import { GoogleLogin } from '@react-oauth/google';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

function GoogleLogo() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
  );
}

export function GoogleSignInButton({ onSuccess, onError, text = 'continue_with' }) {
  if (!GOOGLE_CLIENT_ID) return null;

  const label = text === 'signin_with' ? 'Sign in with Google' : 'Continue with Google';

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-white/[0.1]" />
        <span className="text-xs text-ink-muted">or</span>
        <div className="h-px flex-1 bg-white/[0.1]" />
      </div>

      {/* Custom Jet Black button matching our inputs, with genuine Google iframe overlaid invisibly */}
      <div className="group relative h-[46px] w-full overflow-hidden rounded-lg border border-line-strong bg-surface transition-all duration-150 hover:border-pine-border hover:bg-hover focus-within:border-pine focus-within:ring-2 focus-within:ring-pine-soft">
        <div
          aria-hidden="true"
          className="pointer-events-none flex h-full w-full items-center justify-center gap-2.5 px-4 text-[14.5px] font-medium text-ink"
        >
          <GoogleLogo />
          <span>{label}</span>
        </div>

        {/* Genuine Google Identity Services iframe captures the click cleanly without white box halo */}
        <div
          className="absolute inset-0 flex items-center justify-center opacity-[0.001]"
          style={{ colorScheme: 'light' }}
        >
          <GoogleLogin
            onSuccess={(response) => {
              if (response?.credential) {
                onSuccess?.(response.credential);
              } else {
                onError?.('Google sign-in did not return a credential.');
              }
            }}
            onError={() => onError?.('Google sign-in was cancelled or failed.')}
            theme="outline"
            shape="rectangular"
            size="large"
            text={text}
            width="420"
          />
        </div>
      </div>
    </div>
  );
}
