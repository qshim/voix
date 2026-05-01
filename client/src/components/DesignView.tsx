import { useEffect, useRef, useState } from 'react';
import { usePresentationStore } from '../stores/presentationStore';
import type { Slide } from '@shared/types';
import { ContextPanel } from './ContextPanel';
import { InsightsPanel } from './InsightsPanel';
import { API_ROOT } from '../api';
import { MetaEditor } from './design/DesignEditors';
import { SlideRail } from './design/SlideRail';
import { MainCanvas } from './design/MainCanvas';
import { IconComment } from './icons';

export function DesignView() {
  type VoiceId = 'onyx' | 'nova' | 'alloy' | 'coral';
  const {
    presentation,
    currentSlideIndex,
    goToSlide,
    updateMeta,
    updateSlide,
    addSlide,
    deleteSlide,
    setSlides,
    uiThemeMode: themeMode,
  } = usePresentationStore();

  const [section] = useState<'meta' | 'slides' | 'insights'>('slides');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [canvasMode] = useState<'preview' | 'slides'>('preview');
  const [voicePreviewUrls, setVoicePreviewUrls] = useState<Record<number, string>>({});
  const [playingVoiceSlideId, setPlayingVoiceSlideId] = useState<number | null>(null);
  const [selectedVoice, setSelectedVoice] = useState<VoiceId>('onyx');
  const [previewingVoiceId, setPreviewingVoiceId] = useState<VoiceId | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const VOICE_OPTIONS: Array<{ id: VoiceId; label: string }> = [
    { id: 'onyx', label: 'Onyx' },
    { id: 'nova', label: 'Nova' },
    { id: 'alloy', label: 'Alloy' },
    { id: 'coral', label: 'Coral' },
  ];

  const handleReorder = (newSlides: Slide[]) => {
    if (!presentation) return;
    const currentSlideId = presentation.slides[currentSlideIndex].id;
    const newIndex = newSlides.findIndex((s) => s.id === currentSlideId);
    setSlides(newSlides);
    if (newIndex !== -1) {
      goToSlide(newIndex);
    }
  };

  const stopPreviewAudio = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
    }
    setPlayingVoiceSlideId(null);
    setPreviewingVoiceId(null);
  };

  const startPreviewAudio = async (
    audio: HTMLAudioElement,
    opts?: { slideId?: number | null; voiceId?: VoiceId | null; revokeUrl?: string | null },
  ) => {
    stopPreviewAudio();
    previewAudioRef.current = audio;
    setPlayingVoiceSlideId(opts?.slideId ?? null);
    setPreviewingVoiceId(opts?.voiceId ?? null);
    audio.onended = () => {
      if (opts?.revokeUrl) URL.revokeObjectURL(opts.revokeUrl);
      setPlayingVoiceSlideId(null);
      setPreviewingVoiceId(null);
    };
    audio.onerror = () => {
      if (opts?.revokeUrl) URL.revokeObjectURL(opts.revokeUrl);
      setPlayingVoiceSlideId(null);
      setPreviewingVoiceId(null);
    };
    try {
      await audio.play();
    } catch (e) {
      if (opts?.revokeUrl) URL.revokeObjectURL(opts.revokeUrl);
      console.error('Voice preview play failed:', e);
      setPlayingVoiceSlideId(null);
      setPreviewingVoiceId(null);
    }
  };

  const playGeneratedVoice = async (slideId: number) => {
    const url = voicePreviewUrls[slideId];
    if (!url) return;
    const audio = new Audio(url);
    await startPreviewAudio(audio, { slideId });
  };

  const previewVoiceGreeting = async (voiceId: VoiceId, voiceLabel: string) => {
    const greetingTemplates = [
      `Hello there, this is ${voiceLabel}. It's a great pleasure to meet you!`,
      `Hi, I'm ${voiceLabel}. It's wonderful to meet you and join your presentation.`,
      `Hello, this is ${voiceLabel}. I'm delighted to be here with you today.`,
    ];
    const greeting = greetingTemplates[Math.floor(Math.random() * greetingTemplates.length)];

    try {
      const response = await fetch(`${API_ROOT}/tts/synthesize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: greeting, voice: voiceId }),
      });
      if (!response.ok) throw new Error('Voice preview synthesize failed');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      await startPreviewAudio(audio, { voiceId, revokeUrl: url });
    } catch (e) {
      console.error(e);
      setPreviewingVoiceId(null);
    }
  };

  const handleGenerateVoice = async () => {
    const slide = presentation?.slides[currentSlideIndex];
    if (!slide) return;
    const text = (slide.speakerNotes || '').trim() || slide.title || 'Voice preview';
    setSaveStatus('saving');
    try {
      const response = await fetch(`${API_ROOT}/tts/synthesize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voice: selectedVoice }),
      });
      if (!response.ok) throw new Error('TTS synthesize failed');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      setVoicePreviewUrls((prev) => {
        if (prev[slide.id]) URL.revokeObjectURL(prev[slide.id]);
        return { ...prev, [slide.id]: url };
      });
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 1500);
    } catch (e) {
      console.error(e);
      setSaveStatus('error');
      setTimeout(() => setSaveStatus('idle'), 2000);
    }
  };

  useEffect(() => {
    return () => {
      stopPreviewAudio();
      Object.values(voicePreviewUrls).forEach((url) => URL.revokeObjectURL(url));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!presentation) {
    return (
      <div className="flex h-full min-h-0" style={{ background: '#d8d1c8' }}>
        <div className="w-[136px] shrink-0" style={{ background: '#ece6de', borderRight: '1px solid #d5ccc1' }} />
        <div className="flex-1 min-w-0 flex items-center justify-center" style={{ background: '#f1ebe4' }}>
          <div style={{ fontSize: 12, letterSpacing: '0.12em', color: '#666', textTransform: 'uppercase' }}>
            Loading design board...
          </div>
        </div>
        <div className="w-[320px] shrink-0" style={{ background: '#f5f0e9', borderLeft: '1px solid #ddd3c8' }} />
      </div>
    );
  }

  const slide = presentation.slides[currentSlideIndex];
  const totalSlides = presentation.slides.length;

  const isNight = themeMode === 'night';
  const uiBorder = isNight ? '1px solid rgba(255,255,255,0.12)' : '1px solid #d1c7bc';
  const uiSurface = isNight ? 'rgba(12,12,14,0.9)' : '#ece5dd';
  const uiSurfaceStrong = isNight ? 'rgba(28,28,31,0.94)' : '#f8f3ed';
  const uiPanelShadow = isNight ? '0 10px 28px rgba(0,0,0,0.35)' : 'none';

  return (
    <div
      className="flex h-full min-h-0"
      style={{
        background: isNight ? 'linear-gradient(180deg, #07080b 0%, #090a0d 100%)' : '#d8d1c8',
        color: isNight ? '#f5f7ff' : '#171717',
      }}
    >
      <SlideRail
        presentation={presentation}
        currentSlideIndex={currentSlideIndex}
        isNight={isNight}
        uiSurface={uiSurface}
        uiBorder={uiBorder}
        uiSurfaceStrong={uiSurfaceStrong}
        uiPanelShadow={uiPanelShadow}
        handleReorder={handleReorder}
        goToSlide={goToSlide}
        deleteSlide={deleteSlide}
        addSlide={addSlide}
      />

      <div
        className="flex-1 min-w-0 flex flex-col"
        style={{
          background: isNight ? 'rgba(9,12,18,0.72)' : '#efe8df',
          backdropFilter: isNight ? 'blur(8px)' : 'none',
        }}
      >
        <div className="p-2 min-h-0 overflow-hidden">
          {section === 'meta' ? (
            <MetaEditor presentation={presentation} onUpdate={updateMeta} />
          ) : section === 'insights' ? (
            <InsightsPanel />
          ) : (
            slide && (
              <>
                <MainCanvas
                  slide={slide}
                  currentSlideIndex={currentSlideIndex}
                  totalSlides={totalSlides}
                  canvasMode={canvasMode}
                  isNight={isNight}
                  onUpdateSlide={(patch) => updateSlide(currentSlideIndex, patch)}
                  hasGeneratedVoice={Boolean(voicePreviewUrls[slide.id])}
                  isVoicePlaying={playingVoiceSlideId === slide.id}
                  onPlayGeneratedVoice={() => playGeneratedVoice(slide.id)}
                />
                <div
                  style={{
                    background: isNight ? '#000000' : '#ebe4db',
                    border: isNight ? '1px solid #1b1f2a' : '1px solid #c9beb1',
                    marginTop: 8,
                    padding: '10px 10px',
                    display: 'grid',
                    gridTemplateColumns: '116px minmax(0, 1fr) 88px',
                    gridTemplateRows: 'auto 104px',
                    columnGap: 8,
                    rowGap: 5,
                    alignItems: 'stretch',
                  }}
                >
                  <div className="gen-label" style={{ color: isNight ? '#d7def3' : '#3a4556', alignSelf: 'end' }}>Voice</div>
                  <div className="gen-label" style={{ color: isNight ? '#d7def3' : '#3a4556', alignSelf: 'end' }}>Slide Note</div>
                  <div />

                  <div style={{ display: 'grid', gap: 6, alignContent: 'start' }}>
                      {VOICE_OPTIONS.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setSelectedVoice(v.id);
                            void previewVoiceGreeting(v.id, v.label);
                          }}
                          style={{
                            width: '100%',
                            minHeight: 24,
                            height: 24,
                            textAlign: 'left',
                            background: selectedVoice === v.id
                              ? 'var(--gen-btn-active-bg)'
                              : 'var(--gen-btn-muted-bg)',
                            border: selectedVoice === v.id
                              ? '1px solid #5f9dff'
                              : '1px solid var(--gen-border)',
                            color: selectedVoice === v.id
                              ? 'var(--gen-btn-active-text)'
                              : 'var(--gen-btn-muted-text)',
                            cursor: 'pointer',
                            padding: '0 8px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            fontSize: 10,
                            fontWeight: 500,
                            letterSpacing: '0.02em',
                          }}
                        >
                          <span style={{ cursor: 'inherit', pointerEvents: 'none' }}>{v.label}</span>
                          <span
                            aria-hidden="true"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: 16,
                              height: 16,
                              cursor: 'inherit',
                              pointerEvents: 'none',
                              opacity: previewingVoiceId === v.id ? 1 : 0.64,
                              transform: previewingVoiceId === v.id ? 'scale(1.05)' : 'scale(1)',
                              transition: 'opacity 140ms ease, transform 140ms ease',
                            }}
                          >
                            <IconComment size={14} />
                          </span>
                        </button>
                      ))}
                  </div>
                  <textarea
                    className="gen-input"
                    rows={3}
                    value={slide.speakerNotes || ''}
                    onChange={(e) => updateSlide(currentSlideIndex, { speakerNotes: e.target.value })}
                    placeholder="스크립트를 작성하세요"
                    style={{
                      background: isNight ? '#0f131d' : '#ffffff',
                      color: isNight ? '#f5f7ff' : '#171717',
                      border: isNight ? '1px solid #343c4f' : '1px solid #a8b4c4',
                      borderRight: 'none',
                      borderRadius: '4px 0 0 4px',
                      height: 104,
                      minHeight: 104,
                      maxHeight: 104,
                      resize: 'none',
                      boxSizing: 'border-box',
                      padding: '8px 12px',
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleGenerateVoice}
                    disabled={saveStatus === 'saving'}
                    className="gen-go-btn"
                    style={{
                      border: isNight ? '1px solid #343c4f' : '1px solid #bcae9e',
                      borderRadius: '0 4px 4px 0',
                      background: isNight ? '#181e2a' : '#f6f1ea',
                      color: isNight ? '#f5f7ff' : '#1f1a16',
                      fontSize: 10,
                      fontWeight: 600,
                      letterSpacing: '0.06em',
                      lineHeight: 1.2,
                      cursor: 'pointer',
                      height: 104,
                      minHeight: 104,
                      alignSelf: 'stretch',
                      padding: '0 12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                    aria-label="Generate voice"
                  >
                    GO
                  </button>
                </div>
              </>
            )
          )}
        </div>
      </div>

      <div
        className="shrink-0 min-h-0 overflow-hidden flex flex-col"
        style={{
          width: 'clamp(300px, 30vw, 380px)',
          height: 'calc(100vh - 52px)',
          maxHeight: 'calc(100vh - 52px)',
          borderLeft: uiBorder,
          background: uiSurface,
          color: isNight ? '#f5f7ff' : '#171717',
          backdropFilter: isNight ? 'blur(10px)' : 'none',
          boxShadow: uiPanelShadow,
        }}
      >
        <div className="flex-1 min-h-0 overflow-y-auto" style={{ overscrollBehavior: 'contain' }}>
          <ContextPanel themeMode={themeMode} />
        </div>
      </div>
    </div>
  );
}
