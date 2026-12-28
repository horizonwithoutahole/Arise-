import { useCallback, useEffect, useRef, useState } from 'react';
import { transcribeVoiceAudio } from './aiClient';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionInstanceLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getBrowserSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export interface UseVoiceDictationOptions {
  uid?: string | null;
  onTranscript: (text: string, isFinal: boolean) => void;
}

export function useVoiceDictation({ uid, onTranscript }: UseVoiceDictationOptions) {
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const speechRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const maxTimerRef = useRef<number | null>(null);

  const canUseWebSpeech = typeof window !== 'undefined' && Boolean(getBrowserSpeechRecognitionCtor());
  const canUseMediaRecorder =
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia);
  const isSupported = canUseWebSpeech || canUseMediaRecorder;

  const cleanupStreams = useCallback(() => {
    if (maxTimerRef.current !== null) {
      window.clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    if (speechRef.current) {
      try {
        speechRef.current.stop();
      } catch {
        // Ignore stop race
      }
      speechRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        cleanupStreams();
        setIsListening(false);
      }
    } else {
      cleanupStreams();
      setIsListening(false);
    }
  }, [cleanupStreams]);

  const startMediaRecorderFallback = useCallback(async () => {
    if (!canUseMediaRecorder) {
      setError('Voice input is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const chosenType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
      const recorder = chosenType
        ? new MediaRecorder(stream, { mimeType: chosenType })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        cleanupStreams();
        setIsListening(false);
        const mimeType = recorder.mimeType || chosenType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        recorderRef.current = null;
        if (blob.size < 250) {
          setError('No audio captured. Tap the mic and speak clearly.');
          return;
        }
        setIsTranscribing(true);
        try {
          const audioBase64 = await blobToBase64(blob);
          const { transcript } = await transcribeVoiceAudio({
            audioBase64,
            mimeType,
            uid,
          });
          if (transcript) {
            onTranscriptRef.current(transcript, true);
          }
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Unable to transcribe voice note.');
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start();
      setIsListening(true);
      // Cap recording to 25 seconds so payloads stay light and fast
      maxTimerRef.current = window.setTimeout(() => {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          recorderRef.current.stop();
        }
      }, 25_000);
    } catch (err) {
      cleanupStreams();
      setIsListening(false);
      const name = (err as { name?: string })?.name ?? '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError('Microphone permission denied. Allow mic access in browser settings.');
      } else {
        setError('Could not access microphone right now.');
      }
    }
  }, [canUseMediaRecorder, cleanupStreams, uid]);

  const start = useCallback(() => {
    if (isListening || isTranscribing) return;
    setError(null);

    const SpeechCtor = getBrowserSpeechRecognitionCtor();
    if (SpeechCtor) {
      try {
        const rec = new SpeechCtor();
        rec.continuous = false;
        rec.interimResults = true;
        rec.lang = typeof navigator !== 'undefined' ? navigator.language || 'en-US' : 'en-US';
        let finalText = '';

        rec.onresult = (event) => {
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const result = event.results[i];
            const piece = result[0]?.transcript ?? '';
            if (result.isFinal) {
              finalText += piece;
            } else {
              interim += piece;
            }
          }
          const combined = (finalText + interim).trim();
          if (combined) {
            onTranscriptRef.current(combined, Boolean(finalText && !interim));
          }
        };

        rec.onerror = (ev) => {
          const code = ev?.error ?? '';
          speechRef.current = null;
          setIsListening(false);
          if (code === 'not-allowed' || code === 'service-not-allowed') {
            setError('Microphone permission denied. Allow mic access to dictate.');
            return;
          }
          // Fall back seamlessly to Gemini audio transcription if browser speech engine errors
          if (canUseMediaRecorder && (code === 'network' || code === 'audio-capture' || code === 'aborted')) {
            void startMediaRecorderFallback();
            return;
          }
          if (code !== 'no-speech') {
            setError('Could not capture speech. Try again or type instead.');
          }
        };

        rec.onend = () => {
          speechRef.current = null;
          setIsListening(false);
        };

        speechRef.current = rec;
        rec.start();
        setIsListening(true);
        return;
      } catch {
        // Fall through to MediaRecorder + Gemini transcription
      }
    }

    void startMediaRecorderFallback();
  }, [canUseMediaRecorder, isListening, isTranscribing, startMediaRecorderFallback]);

  const toggle = useCallback(() => {
    if (isListening) {
      stop();
    } else {
      start();
    }
  }, [isListening, start, stop]);

  useEffect(() => {
    return () => {
      if (speechRef.current) {
        try {
          speechRef.current.abort();
        } catch {
          // ignore
        }
      }
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      cleanupStreams();
    };
  }, [cleanupStreams]);

  return {
    isSupported,
    isListening,
    isTranscribing,
    error,
    clearError: () => setError(null),
    start,
    stop,
    toggle,
  };
}
