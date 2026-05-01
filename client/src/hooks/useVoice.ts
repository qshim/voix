import { useCallback, useSyncExternalStore } from 'react';

const API_BASE = 'http://localhost:3000/api';

type VoiceSnapshot = {
  isRecording: boolean;
  isPlaying: boolean;
};

const listeners = new Set<() => void>();

const state: VoiceSnapshot = {
  isRecording: false,
  isPlaying: false,
};

let mediaRecorder: MediaRecorder | null = null;
let recordingChunks: Blob[] = [];
let currentAudio: HTMLAudioElement | null = null;
let currentAudioUrl: string | null = null;
let currentTtsController: AbortController | null = null;
let currentSpeakToken = 0;

function emit() {
  listeners.forEach((listener) => listener());
}

function setState(patch: Partial<VoiceSnapshot>) {
  let changed = false;
  for (const [key, value] of Object.entries(patch) as Array<[keyof VoiceSnapshot, boolean]>) {
    if (state[key] !== value) {
      state[key] = value;
      changed = true;
    }
  }
  if (changed) emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return state;
}

function cleanupAudio(invalidateToken: boolean) {
  if (invalidateToken) currentSpeakToken += 1;

  if (currentTtsController) {
    currentTtsController.abort();
    currentTtsController = null;
  }

  if (currentAudio) {
    currentAudio.pause();
    currentAudio.src = '';
    currentAudio = null;
  }

  if (currentAudioUrl) {
    URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = null;
  }

  setState({ isPlaying: false });
}

export function useVoice() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      recordingChunks = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) recordingChunks.push(event.data);
      };

      mediaRecorder.start();
      setState({ isRecording: true });
    } catch (error) {
      console.error('Microphone access error:', error);
    }
  }, []);

  const stopRecording = useCallback(async (): Promise<string> => {
    return new Promise((resolve) => {
      const recorder = mediaRecorder;
      if (!recorder) {
        resolve('');
        return;
      }

      recorder.onstop = async () => {
        const blob = new Blob(recordingChunks, { type: 'audio/webm' });
        setState({ isRecording: false });
        recorder.stream.getTracks().forEach((track) => track.stop());
        mediaRecorder = null;

        try {
          const formData = new FormData();
          formData.append('audio', blob, 'recording.webm');

          const response = await fetch(`${API_BASE}/stt/transcribe`, {
            method: 'POST',
            body: formData,
          });

          const { transcript } = await response.json();
          resolve(transcript || '');
        } catch (error) {
          console.error('STT error:', error);
          resolve('');
        }
      };

      recorder.stop();
    });
  }, []);

  const speak = useCallback(async (text: string): Promise<void> => {
    if (!text.trim()) return;

    cleanupAudio(false);
    const token = currentSpeakToken + 1;
    currentSpeakToken = token;
    setState({ isPlaying: true });

    try {
      const controller = new AbortController();
      currentTtsController = controller;

      const response = await fetch(`${API_BASE}/tts/synthesize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
        signal: controller.signal,
      });

      if (token !== currentSpeakToken) return;

      const audioBlob = await response.blob();
      if (token !== currentSpeakToken) return;

      currentAudioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(currentAudioUrl);
      currentAudio = audio;

      return await new Promise((resolve) => {
        const finalize = () => {
          if (token === currentSpeakToken) cleanupAudio(false);
          resolve();
        };

        audio.onended = finalize;
        audio.onerror = finalize;
        audio.play().catch(finalize);
      });
    } catch (error) {
      if ((error as Error).name !== 'AbortError') {
        console.error('TTS error:', error);
      }
      if (token === currentSpeakToken) cleanupAudio(false);
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    cleanupAudio(true);
  }, []);

  return {
    isRecording: snapshot.isRecording,
    isPlaying: snapshot.isPlaying,
    startRecording,
    stopRecording,
    speak,
    stopSpeaking,
  };
}
