'use client';

import { usePathname, useRouter } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import { auraApi, type AuraBriefing } from '../api/aura.api';
import type {
  AuraApprovalItem,
  AuraOrchestrateResult,
  AuraState,
} from '../types/aura.types';

interface AuraContextValue {
  open: boolean;
  setOpen: (v: boolean) => void;
  toggleOpen: () => void;
  state: AuraState;
  privacyMode: boolean;
  setPrivacyMode: (v: boolean) => void;
  speaking: boolean;
  listening: boolean;
  voiceEnabled: boolean;
  setVoiceEnabled: (v: boolean) => void;
  lastResult: AuraOrchestrateResult | null;
  briefing: AuraBriefing | null;
  pendingApproval: AuraApprovalItem | null;
  activeContext: Record<string, unknown>;
  transcript: string;
  submitCommand: (prompt: string) => Promise<void>;
  startListening: () => void;
  stopListening: () => void;
  stopSpeaking: () => void;
  decidePendingApproval: (decision: 'APPROVE' | 'REJECT' | 'CANCEL') => Promise<void>;
  refreshBriefing: () => Promise<void>;
}

const AuraContext = createContext<AuraContextValue | null>(null);

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function AuraProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<AuraState>('IDLE');
  const [privacyMode, setPrivacyMode] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [lastResult, setLastResult] = useState<AuraOrchestrateResult | null>(null);
  const [briefing, setBriefing] = useState<AuraBriefing | null>(null);
  const [pendingApproval, setPendingApproval] = useState<AuraApprovalItem | null>(null);
  const [activeContext, setActiveContext] = useState<Record<string, unknown>>({});

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
    setState((s) => (s === 'SPEAKING' ? 'IDLE' : s));
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (!voiceEnabled || privacyMode || !text || typeof window === 'undefined') return;
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.02;
      utter.pitch = 1.0;
      utter.onstart = () => {
        setSpeaking(true);
        setState('SPEAKING');
      };
      utter.onend = () => {
        setSpeaking(false);
        setState((s) => (s === 'SPEAKING' ? 'IDLE' : s));
      };
      utter.onerror = () => {
        setSpeaking(false);
      };
      window.speechSynthesis.speak(utter);
    },
    [voiceEnabled, privacyMode],
  );

  const refreshBriefing = useCallback(async () => {
    try {
      const data = await auraApi.getBriefing();
      setBriefing(data);
    } catch {
      // Leave current state untouched if unauthorized/offline
    }
  }, []);

  const submitCommand = useCallback(
    async (prompt: string) => {
      const clean = prompt.trim();
      if (!clean) return;
      stopSpeaking();
      setTranscript(clean);
      setState('UNDERSTANDING');
      try {
        setState('RETRIEVING');
        const res = await auraApi.orchestrate({
          prompt: clean,
          currentRoute: pathname,
          activeFilters: activeContext,
          privacyMode,
        });
        setLastResult(res);
        if (res.updated_context) {
          setActiveContext(res.updated_context);
        }
        if (res.approvalItem) {
          setPendingApproval(res.approvalItem);
          setState('APPROVAL_REQUIRED');
        } else {
          setPendingApproval(null);
          setState(res.state ?? 'SUCCESS');
        }

        // Execute typed UI control commands safely via Next.js router
        if (Array.isArray(res.ui_commands)) {
          for (const cmd of res.ui_commands) {
            if (cmd.route && (cmd.type === 'NAVIGATE' || cmd.type === 'APPLY_FILTER' || cmd.type === 'POPULATE_FORM')) {
              const params = new URLSearchParams();
              if (cmd.filters) {
                Object.entries(cmd.filters).forEach(([k, v]) => {
                  if (v !== undefined && v !== null) {
                    params.set(k, Array.isArray(v) ? v.join(',') : String(v));
                  }
                });
              }
              const qs = params.toString();
              router.push(qs ? `${cmd.route}?${qs}` : cmd.route);
              break;
            }
          }
        }

        speak(res.spoken_summary || res.display_summary);
        void refreshBriefing();
      } catch (err) {
        setState('ERROR');
        toast.error(err instanceof Error ? err.message : 'AURA could not process that request.');
      }
    },
    [pathname, activeContext, privacyMode, router, speak, stopSpeaking, refreshBriefing],
  );

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore already stopped
    }
    setListening(false);
    setState((s) => (s === 'LISTENING' ? 'IDLE' : s));
  }, []);

  const startListening = useCallback(() => {
    if (privacyMode) {
      toast.info('Disable Privacy Mode to use microphone input.');
      return;
    }
    if (typeof window === 'undefined') return;
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      toast.error('Browser speech recognition is unavailable. Use keyboard command input.');
      return;
    }
    // Barge-in: interrupt ongoing TTS immediately when user starts speaking
    stopSpeaking();
    try {
      const rec = new Rec();
      rec.lang = 'en-PK';
      rec.continuous = false;
      rec.interimResults = true;
      rec.onresult = (event) => {
        const last = event.results[event.results.length - 1];
        if (!last) return;
        const text = last[0]?.transcript ?? '';
        setTranscript(text);
        if (last.isFinal && text.trim()) {
          setListening(false);
          void submitCommand(text);
        }
      };
      rec.onerror = () => {
        setListening(false);
        setState('IDLE');
      };
      rec.onend = () => {
        setListening(false);
      };
      recognitionRef.current = rec;
      setListening(true);
      setState('LISTENING');
      rec.start();
    } catch {
      setListening(false);
      toast.error('Microphone permission denied or unavailable.');
    }
  }, [privacyMode, stopSpeaking, submitCommand]);

  const decidePendingApproval = useCallback(
    async (decision: 'APPROVE' | 'REJECT' | 'CANCEL') => {
      if (!pendingApproval) return;
      try {
        await auraApi.decideApproval(
          pendingApproval.id,
          decision,
          pendingApproval.payloadDigest,
        );
        toast.success(`Action ${decision.toLowerCase()}d.`);
        setPendingApproval(null);
        setState(decision === 'APPROVE' ? 'SUCCESS' : 'IDLE');
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Approval update failed.');
      }
    },
    [pendingApproval],
  );

  // Global shortcut: Ctrl+Space toggles AURA Overlay
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.code === 'Space') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Reflect privacy mode visually on orb
  const effectiveState: AuraState = privacyMode ? 'PRIVACY' : state;

  return (
    <AuraContext.Provider
      value={{
        open,
        setOpen,
        toggleOpen: () => setOpen((p) => !p),
        state: effectiveState,
        privacyMode,
        setPrivacyMode: (v) => {
          setPrivacyMode(v);
          if (v) {
            stopListening();
            stopSpeaking();
          }
        },
        speaking,
        listening,
        voiceEnabled,
        setVoiceEnabled,
        lastResult,
        briefing,
        pendingApproval,
        activeContext,
        transcript,
        submitCommand,
        startListening,
        stopListening,
        stopSpeaking,
        decidePendingApproval,
        refreshBriefing,
      }}
    >
      {children}
    </AuraContext.Provider>
  );
}

export function useAura() {
  const ctx = useContext(AuraContext);
  if (!ctx) throw new Error('useAura must be used within AuraProvider');
  return ctx;
}
