import { useState } from 'react';
import googleIcon from '../../assets/google.svg';
import dividerLine from '../../assets/divider-line.svg';
import { oauthClient } from '../../lib/supabase';

/** "Sign in with Google" plus the "Or" divider under it. */
export default function GoogleButton({ onError }: { onError: (message: string) => void }) {
  const [busy, setBusy] = useState(false);

  async function handleClick() {
    if (!oauthClient) {
      onError('Google sign-in is not set up yet. Add the Supabase keys to Frontend/.env.');
      return;
    }
    setBusy(true);
    const { error } = await oauthClient.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      setBusy(false);
      onError(error.message);
    }
    // On success the browser leaves for Google.
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={busy}
        className="mt-[60px] flex h-[50px] w-full items-center justify-center gap-[15px] rounded-full border border-stroke px-[60px] text-base font-medium text-body transition-colors hover:bg-[#f9f9f9] disabled:opacity-70"
      >
        <img src={googleIcon} alt="" width={30} height={30} />
        {busy ? 'Opening Google…' : 'Sign in with Google'}
      </button>

      <div className="mt-7 flex h-6 w-full items-center justify-between" role="separator">
        <img src={dividerLine} alt="" width={160} height={1} className="block h-px min-w-0 flex-[0_1_160px]" />
        <span className="w-[45px] text-center text-sm text-[#bbb]">Or</span>
        <img src={dividerLine} alt="" width={160} height={1} className="block h-px min-w-0 flex-[0_1_160px]" />
      </div>
    </>
  );
}
