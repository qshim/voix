import { useCallback } from 'react';
import { usePresentationStore, type InterruptContext } from '../stores/presentationStore';

import { API_ROOT, projectApi } from '../api';
const API_BASE = API_ROOT;

export function useAgent() {
  const store = usePresentationStore();

  const readStreamedText = async (
    response: Response,
    onChunk?: (chunk: string) => void,
  ) => {
    const reader = response.body?.getReader();
    const decoder = new TextDecoder();
    let fullText = '';

    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value);
        const lines = text.split('\n').filter((line) => line.startsWith('data: '));

        for (const line of lines) {
          const data = line.slice(6);
          if (data === '[DONE]') break;
          try {
            const parsed = JSON.parse(data);
            fullText += parsed.content;
            onChunk?.(parsed.content);
          } catch {
            // Ignore invalid JSON chunks
          }
        }
      }
    }

    return fullText;
  };

  const presentSlide = useCallback(async () => {
    const { presentation, currentSlideIndex } = usePresentationStore.getState();
    const slide = presentation?.slides[currentSlideIndex];
    if (!presentation || !slide) return;

    store.setAgentMode('presenting');
    store.setStreamingText('');
    store.setLoading(true);

    try {
      // Determine if this is the opening of the presentation:
      // - First slide (index 0)
      // - No conversation history yet (fresh session)
      const isOpening =
        currentSlideIndex === 0 &&
        usePresentationStore.getState().chatMessages.length === 0;
      // Closing: last slide
      const isClosing = currentSlideIndex === presentation.slides.length - 1;

      const slideList = presentation.slides.map((s, i) => ({
        index: i,
        title: s.title,
        labels: s.labels,
      }));

      const response = await fetch(`${API_BASE}/agent/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'present',
          systemPrompt: presentation.systemPrompt,
          knowledge: presentation.knowledge,
          presentationTitle: presentation.title,
          slideIndex: currentSlideIndex,
          totalSlides: presentation.slides.length,
          slideList,
          isOpening,
          isClosing,
          currentSlide: {
            title: slide.title,
            content: slide.content,
            speakerNotes: slide.speakerNotes,
            allowQA: slide.allowQA,
            labels: slide.labels,
          },
          conversationHistory: usePresentationStore.getState().chatMessages,
        }),
      });

      store.setLoading(false);
      const fullText = await readStreamedText(response, (chunk) => store.appendStreamingText(chunk));

      store.addMessage({ role: 'assistant', content: fullText, timestamp: Date.now() });
      store.setAgentMode('idle');
      return fullText;
    } catch (error) {
      console.error('Present error:', error);
      store.setLoading(false);
      store.setAgentMode('idle');
      return null;
    }
  }, [store]);

  const askQuestion = useCallback(async (
    question: string,
    opts?: { interruptContext?: InterruptContext | null },
  ) => {
    const { presentation, currentSlideIndex } = usePresentationStore.getState();
    const slide = presentation?.slides[currentSlideIndex];
    if (!presentation || !slide) return;

    store.addMessage({ role: 'user', content: question, timestamp: Date.now() });
    store.setAgentMode('qa');
    store.setStreamingText('');
    store.setLoading(true);

    try {
      const slideList = presentation.slides.map((s, i) => ({
        index: i,
        title: s.title,
        labels: s.labels,
      }));

      const response = await fetch(`${API_BASE}/agent/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'qa',
          systemPrompt: presentation.systemPrompt,
          knowledge: presentation.knowledge,
          presentationTitle: presentation.title,
          slideIndex: currentSlideIndex,
          totalSlides: presentation.slides.length,
          slideList,
          currentSlide: {
            title: slide.title,
            content: slide.content,
            speakerNotes: slide.speakerNotes,
            allowQA: slide.allowQA,
            labels: slide.labels,
          },
          userMessage: question,
          conversationHistory: usePresentationStore.getState().chatMessages,
          interruptContext: opts?.interruptContext ?? null,
        }),
      });

      store.setLoading(false);
      const fullText = await readStreamedText(response, (chunk) => store.appendStreamingText(chunk));

      store.addMessage({ role: 'assistant', content: fullText, timestamp: Date.now() });
      store.setAgentMode('idle');

      // Fire-and-forget: log this Q&A for later insights
      if (fullText && presentation && slide) {
        fetch(`${projectApi()}/qa-log`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            presentationTitle: presentation.title,
            slideIndex: currentSlideIndex,
            slideTitle: slide.title,
            slideLabels: slide.labels,
            question,
            answer: fullText,
            wasInterrupt: !!opts?.interruptContext,
            interruptSpokenText: opts?.interruptContext?.spokenText,
          }),
        }).catch((e) => console.warn('qa-log post failed', e));
      }

      return fullText;
    } catch (error) {
      console.error('QA error:', error);
      store.setLoading(false);
      store.setAgentMode('idle');
      return null;
    }
  }, [store]);

  const bridgeToSlide = useCallback(async ({
    fromIndex,
    toIndex,
    direction,
    interruptedNarration,
  }: {
    fromIndex: number;
    toIndex: number;
    direction: 'next' | 'prev';
    interruptedNarration?: string;
  }) => {
    const { presentation } = usePresentationStore.getState();
    const previousSlide = presentation?.slides[fromIndex];
    const currentSlide = presentation?.slides[toIndex];
    if (!presentation || !previousSlide || !currentSlide) return null;

    store.setAgentMode('presenting');
    store.setStreamingText('');
    store.setLoading(true);

    try {
      const slideList = presentation.slides.map((s, i) => ({
        index: i,
        title: s.title,
        labels: s.labels,
      }));

      const response = await fetch(`${API_BASE}/agent/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'transition',
          systemPrompt: presentation.systemPrompt,
          knowledge: presentation.knowledge,
          presentationTitle: presentation.title,
          slideIndex: toIndex,
          totalSlides: presentation.slides.length,
          slideList,
          navigationDirection: direction,
          interruptedNarration,
          previousSlide: {
            title: previousSlide.title,
            content: previousSlide.content,
            speakerNotes: previousSlide.speakerNotes,
            allowQA: previousSlide.allowQA,
            labels: previousSlide.labels,
          },
          currentSlide: {
            title: currentSlide.title,
            content: currentSlide.content,
            speakerNotes: currentSlide.speakerNotes,
            allowQA: currentSlide.allowQA,
            labels: currentSlide.labels,
          },
          conversationHistory: usePresentationStore.getState().chatMessages,
        }),
      });

      store.setLoading(false);
      const fullText = await readStreamedText(response, (chunk) => store.appendStreamingText(chunk));
      store.addMessage({ role: 'assistant', content: fullText, timestamp: Date.now() });
      store.setAgentMode('idle');
      return fullText;
    } catch (error) {
      console.error('Transition error:', error);
      store.setLoading(false);
      store.setAgentMode('idle');
      return null;
    }
  }, [store]);

  const validatePresentation = useCallback(async ({
    scope,
    onChunk,
  }: {
    scope: 'slide' | 'deck';
    onChunk?: (chunk: string) => void;
  }) => {
    const { presentation, currentSlideIndex } = usePresentationStore.getState();
    const slide = presentation?.slides[currentSlideIndex];
    if (!presentation || !slide) return null;

    const slideList = presentation.slides.map((s, i) => ({
      index: i,
      title: s.title,
      labels: s.labels,
    }));

    const slideDeck = presentation.slides.map((s, i) => ({
      index: i,
      title: s.title,
      content: s.content,
      speakerNotes: s.speakerNotes,
      allowQA: s.allowQA,
      labels: s.labels,
    }));

    const response = await fetch(`${API_BASE}/agent/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'validate',
        validationScope: scope,
        systemPrompt: presentation.systemPrompt,
        knowledge: presentation.knowledge,
        presentationTitle: presentation.title,
        slideIndex: currentSlideIndex,
        totalSlides: presentation.slides.length,
        slideList,
        slideDeck,
        currentSlide: {
          title: slide.title,
          content: slide.content,
          speakerNotes: slide.speakerNotes,
          allowQA: slide.allowQA,
          labels: slide.labels,
        },
        conversationHistory: [],
      }),
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    return readStreamedText(response, onChunk);
  }, []);

  const applyValidationResult = useCallback(async ({
    scope,
    validationText,
  }: {
    scope: 'slide' | 'deck';
    validationText: string;
  }) => {
    const { presentation, currentSlideIndex } = usePresentationStore.getState();
    const slide = presentation?.slides[currentSlideIndex];
    if (!presentation || !slide) return null;

    const slideDeck = presentation.slides.map((s, i) => ({
      index: i,
      title: s.title,
      content: s.content,
      speakerNotes: s.speakerNotes,
      allowQA: s.allowQA,
      labels: s.labels,
    }));

    const response = await fetch(`${API_BASE}/agent/apply-validation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        validationScope: scope,
        validationNotes: validationText,
        systemPrompt: presentation.systemPrompt,
        knowledge: presentation.knowledge,
        presentationTitle: presentation.title,
        slideIndex: currentSlideIndex,
        totalSlides: presentation.slides.length,
        slideDeck,
        currentSlide: {
          title: slide.title,
          content: slide.content,
          speakerNotes: slide.speakerNotes,
          allowQA: slide.allowQA,
          labels: slide.labels,
        },
      }),
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      throw new Error(payload?.error || 'Failed to apply validation result.');
    }

    const data = await response.json();

    if (scope === 'slide' && data?.slide) {
      usePresentationStore.getState().updateSlide(currentSlideIndex, {
        title: data.slide.title,
        content: data.slide.content,
        speakerNotes: data.slide.speakerNotes,
      });
      return data;
    }

    if (scope === 'deck' && Array.isArray(data?.slides)) {
      const nextSlides = presentation.slides.map((existing, index) => {
        const patch = data.slides.find((item: { index: number }) => item.index === index);
        if (!patch) return existing;
        return {
          ...existing,
          title: patch.title,
          content: patch.content,
          speakerNotes: patch.speakerNotes,
        };
      });
      usePresentationStore.getState().setSlides(nextSlides);
      return data;
    }

    throw new Error('No applicable validation patch was returned.');
  }, []);

  return { presentSlide, askQuestion, bridgeToSlide, validatePresentation, applyValidationResult };
}
