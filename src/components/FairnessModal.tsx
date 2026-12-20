import { useState } from 'react';
import { X, RefreshCw, ShieldCheck, Copy, Check } from 'lucide-react';
import type { SeedState } from '../types/game';
import { generateFloats, sha256Hex } from '../engine/fairness';

export function FairnessModal({
  open,
  onClose,
  seedState,
  onUpdateClientSeed,
  onRotateSeed,
}: {
  open: boolean;
  onClose: () => void;
  seedState: SeedState;
  onUpdateClientSeed: (seed: string) => void;
  onRotateSeed: () => void;
}) {
  const [tab, setTab] = useState<'seeds' | 'verify'>('seeds');
  const [draftClient, setDraftClient] = useState(seedState.clientSeed);
  const [copied, setCopied] = useState<string | null>(null);

  const [vServer, setVServer] = useState(seedState.previousServerSeed || seedState.serverSeed);
  const [vClient, setVClient] = useState(seedState.previousClientSeed || seedState.clientSeed);
  const [vNonce, setVNonce] = useState(seedState.previousNonce ?? Math.max(0, seedState.nonce - 1));

  if (!open) return null;

  const copy = (val: string, key: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopied(key);
    setTimeout(() => setCopied(null), 1500);
  };

  const verifiedHash = sha256Hex(vServer);
  const [sampleFloat] = generateFloats(vServer, vClient, vNonce, 1);
  const diceSample = Math.floor(sampleFloat * 10001) / 100;
  const limboSample = Math.min(1_000_000, Math.max(1, Math.floor((0.99 / Math.max(1e-9, 1 - sampleFloat)) * 100) / 100));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Provably Fair Settings"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl bg-[#1A1815] border border-[#353029] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2B2722]">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#E5A93C]" />
            <h2 className="font-display font-semibold text-base text-[#F4F0E8]">Provably Fair</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close fairness modal"
            className="p-1.5 rounded-md text-[#A39A8C] hover:text-[#F4F0E8] hover:bg-[#26221D] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-1 p-2 mx-5 mt-4 rounded-lg bg-[#12100E] border border-[#2B2722]">
          <button
            type="button"
            onClick={() => setTab('seeds')}
            className={`flex-1 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
              tab === 'seeds' ? 'bg-[#2A2621] text-[#F4F0E8]' : 'text-[#8F877B] hover:text-[#F4F0E8]'
            }`}
          >
            Active Seeds
          </button>
          <button
            type="button"
            onClick={() => setTab('verify')}
            className={`flex-1 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
              tab === 'verify' ? 'bg-[#2A2621] text-[#F4F0E8]' : 'text-[#8F877B] hover:text-[#F4F0E8]'
            }`}
          >
            Verify Outcome
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4 max-h-[70vh] overflow-y-auto">
          {tab === 'seeds' ? (
            <>
              <div>
                <div className="flex items-center justify-between text-xs text-[#A39A8C] mb-1.5">
                  <span>Active Client Seed</span>
                  <span className="font-mono text-[#F4F0E8]">Nonce: {seedState.nonce}</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={draftClient}
                    onChange={(e) => setDraftClient(e.target.value)}
                    className="flex-1 min-w-0 rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2 text-xs font-mono text-[#F4F0E8] focus:border-[#E5A93C] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (draftClient.trim()) onUpdateClientSeed(draftClient.trim());
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#F4C364] text-[#11100E] text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Update
                  </button>
                </div>
              </div>

              <div>
                <div className="text-xs text-[#A39A8C] mb-1.5">Active Server Seed (Hashed SHA-256)</div>
                <div className="flex items-center gap-2 rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2">
                  <code className="flex-1 min-w-0 text-[11px] font-mono text-[#D5CEC2] truncate">
                    {seedState.serverSeedHash}
                  </code>
                  <button
                    type="button"
                    onClick={() => copy(seedState.serverSeedHash, 'hash')}
                    aria-label="Copy server seed hash"
                    className="text-[#A39A8C] hover:text-[#F4F0E8] cursor-pointer"
                  >
                    {copied === 'hash' ? <Check className="w-3.5 h-3.5 text-[#2EC486]" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {seedState.previousServerSeed && (
                <div className="pt-3 border-t border-[#2B2722]">
                  <div className="text-xs text-[#A39A8C] mb-1.5">Previous Revealed Server Seed</div>
                  <div className="flex items-center gap-2 rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2">
                    <code className="flex-1 min-w-0 text-[11px] font-mono text-[#2EC486] truncate">
                      {seedState.previousServerSeed}
                    </code>
                    <button
                      type="button"
                      onClick={() => copy(seedState.previousServerSeed!, 'prev')}
                      aria-label="Copy previous server seed"
                      className="text-[#A39A8C] hover:text-[#F4F0E8] cursor-pointer"
                    >
                      {copied === 'prev' ? <Check className="w-3.5 h-3.5 text-[#2EC486]" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={onRotateSeed}
                className="w-full py-2.5 px-4 rounded-lg bg-[#26221D] hover:bg-[#322D26] border border-[#3D372E] text-xs font-medium text-[#F4F0E8] flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#E5A93C]" />
                Rotate Seed Pair & Reveal Current Hash
              </button>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-3">
                <div>
                  <label className="text-xs text-[#A39A8C] block mb-1">Server Seed (Unhashed)</label>
                  <input
                    type="text"
                    value={vServer}
                    onChange={(e) => setVServer(e.target.value)}
                    className="w-full rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2 text-xs font-mono text-[#F4F0E8] outline-none focus:border-[#E5A93C]"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="text-xs text-[#A39A8C] block mb-1">Client Seed</label>
                    <input
                      type="text"
                      value={vClient}
                      onChange={(e) => setVClient(e.target.value)}
                      className="w-full rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2 text-xs font-mono text-[#F4F0E8] outline-none focus:border-[#E5A93C]"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#A39A8C] block mb-1">Nonce</label>
                    <input
                      type="number"
                      min={0}
                      value={vNonce}
                      onChange={(e) => setVNonce(Math.max(0, parseInt(e.target.value || '0', 10)))}
                      className="w-full rounded-lg bg-[#12100E] border border-[#302C26] px-3 py-2 text-xs font-mono text-[#F4F0E8] tabular-nums outline-none focus:border-[#E5A93C]"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-[#12100E] border border-[#2B2722] p-3.5 flex flex-col gap-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#8F877B]">Computed Hash</span>
                  <span className="font-mono text-[11px] text-[#C9C1B4] truncate max-w-[260px]">{verifiedHash}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#8F877B]">HMAC Float [0, 1)</span>
                  <span className="font-mono text-[#E5A93C] tabular-nums">{sampleFloat.toFixed(8)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#8F877B]">Dice Outcome</span>
                  <span className="font-mono text-[#F4F0E8] tabular-nums">{diceSample.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#8F877B]">Limbo / Crash Point</span>
                  <span className="font-mono text-[#2EC486] tabular-nums">{limboSample.toFixed(2)}×</span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
