'use client';

import { useAura } from '@/features/aura/components/AuraProvider';
import { AuraSubNav } from '@/features/aura/components/AuraSubNav';

export default function AuraSettingsPage() {
  const aura = useAura();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#17171a]">AURA Global Settings</h1>
        <p className="text-[13px] text-[#64748b]">Voice synthesis, privacy mode, and activation preferences.</p>
      </div>
      <AuraSubNav />
      <div className="space-y-3 rounded-2xl border border-black/6 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[14px] font-semibold text-[#17171a]">Privacy Mode</p>
            <p className="text-[12px] text-[#64748b]">Disables microphone capture and spoken responses.</p>
          </div>
          <button
            type="button"
            onClick={() => aura.setPrivacyMode(!aura.privacyMode)}
            className={`h-8 cursor-pointer rounded-full px-4 text-[12px] font-medium ${aura.privacyMode ? 'bg-[#17171a] text-white' : 'bg-[#f1f5f9] text-[#475569]'}`}
          >
            {aura.privacyMode ? 'Enabled' : 'Disabled'}
          </button>
        </div>
        <div className="flex items-center justify-between border-t border-black/5 pt-3">
          <div>
            <p className="text-[14px] font-semibold text-[#17171a]">Voice Synthesis (TTS)</p>
            <p className="text-[12px] text-[#64748b]">Spoken summaries using browser speechSynthesis with barge-in cancellation.</p>
          </div>
          <button
            type="button"
            onClick={() => aura.setVoiceEnabled(!aura.voiceEnabled)}
            className={`h-8 cursor-pointer rounded-full px-4 text-[12px] font-medium ${aura.voiceEnabled ? 'bg-[#17171a] text-white' : 'bg-[#f1f5f9] text-[#475569]'}`}
          >
            {aura.voiceEnabled ? 'Enabled' : 'Muted'}
          </button>
        </div>
      </div>
    </div>
  );
}
