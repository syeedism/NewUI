import { FormEvent, useState } from 'react';
import { ShieldCheck, User, X } from 'lucide-react';
import { isAdminEmail } from '../engine/platformLogic';
import { ADMIN_EMAIL, UserAccount } from '../types/platform';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  user: UserAccount;
  onSignIn: (email: string, handle: string) => void;
  onOpenAdmin: () => void;
}

export function AccountModal({
  open,
  onClose,
  user,
  onSignIn,
  onOpenAdmin,
}: AccountModalProps) {
  const [email, setEmail] = useState(user.email);
  const [handle, setHandle] = useState(user.handle);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const cleanHandle = handle.trim().slice(0, 24);
    if (!cleanHandle) {
      setError('Please enter a display name.');
      return;
    }
    if (cleanEmail && !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    setError(null);
    onSignIn(cleanEmail || 'guest@local.dev', cleanHandle);
    if (isAdminEmail(cleanEmail)) {
      onClose();
      onOpenAdmin();
    } else {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-modal-title"
        className="w-full max-w-md rounded-xl bg-[#1A1815] border border-[#302C26] overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2B2722]">
          <h2 id="account-modal-title" className="font-display font-bold text-base text-[#F4F0E8] flex items-center gap-2">
            <User className="w-4 h-4 text-[#E5A93C]" />
            Account Profile
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="p-1.5 rounded-lg text-[#A39A8C] hover:text-[#F4F0E8] hover:bg-[#26221D] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
          <div className="rounded-lg bg-[#12100E] border border-[#2B2722] p-3 text-xs text-[#A39A8C] leading-relaxed">
            Running in <strong className="text-[#F4F0E8]">local mode</strong> (synced across browser tabs with no Firebase required).
            Signing in with <span className="font-mono text-[#E5A93C]">{ADMIN_EMAIL}</span> unlocks the platform Admin Panel.
          </div>

          {error && <div className="text-xs text-[#E55B4D]">{error}</div>}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="account-handle" className="text-xs font-medium text-[#C9C1B4]">
              Chat Display Name
            </label>
            <input
              id="account-handle"
              type="text"
              maxLength={24}
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="Player"
              className="rounded-lg bg-[#12100E] border border-[#302C26] focus:border-[#E5A93C] px-3 py-2.5 text-sm text-[#F4F0E8] outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="account-email" className="text-xs font-medium text-[#C9C1B4]">
              Email Address
            </label>
            <input
              id="account-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={ADMIN_EMAIL}
              className="rounded-lg bg-[#12100E] border border-[#302C26] focus:border-[#E5A93C] px-3 py-2.5 text-sm font-mono text-[#F4F0E8] outline-none"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <button
              type="submit"
              className="flex-1 py-2.5 px-4 rounded-lg bg-[#E5A93C] hover:bg-[#F4C364] text-[#11100E] font-display font-semibold text-sm cursor-pointer transition-colors"
            >
              Save Profile
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail(ADMIN_EMAIL);
                setHandle('Syeed');
                setError(null);
              }}
              className="py-2.5 px-3.5 rounded-lg bg-[#23201C] hover:bg-[#2E2A25] border border-[#E5A93C]/35 text-[#E5A93C] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Fill Admin
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
