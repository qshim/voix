import { useState } from 'react';
import { useAgent } from '../../hooks/useAgent';
import { IconChevronRight, IconChevronDown } from '../icons';
import { PRESET_FOLD_TRIGGER_STYLE, SECTION_CONTAINER_STYLE } from './constants';

export function ValidationSettings({ isNight }: { isNight: boolean }) {
  const { validatePresentation, applyValidationResult } = useAgent();
  const [isOpen, setIsOpen] = useState(false);
  const [activeScope, setActiveScope] = useState<'slide' | 'deck'>('slide');
  const [isRunning, setIsRunning] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [applyStatus, setApplyStatus] = useState<string | null>(null);

  const runValidation = async (scope: 'slide' | 'deck') => {
    setActiveScope(scope);
    setResult('');
    setError(null);
    setApplyStatus(null);
    setIsRunning(true);
    try {
      const fullText = await validatePresentation({
        scope,
        onChunk: (chunk) => setResult((prev) => prev + chunk),
      });
      if (!fullText) {
        setError('No validation result returned.');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Validation failed');
    } finally {
      setIsRunning(false);
    }
  };

  const handleApply = async () => {
    if (!result.trim()) return;
    setError(null);
    setApplyStatus(null);
    setIsApplying(true);
    try {
      await applyValidationResult({
        scope: activeScope,
        validationText: result,
      });
      setApplyStatus(activeScope === 'slide' ? 'Applied to current slide.' : 'Applied across the deck.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Apply failed');
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div style={SECTION_CONTAINER_STYLE(isNight)}>
      <button
        type="button"
        className="gen-subtle-hover"
        onClick={() => setIsOpen((v) => !v)}
        style={PRESET_FOLD_TRIGGER_STYLE}
        title={isOpen ? 'Collapse' : 'Expand'}
        aria-expanded={isOpen}
      >
        <div className="gen-label" style={{ marginBottom: 0, opacity: 0.8 }}>Validation</div>
        <span style={{ color: 'var(--gen-text-sub)', display: 'flex', alignItems: 'center' }} aria-hidden="true">
          {isOpen ? <IconChevronDown size={12} /> : <IconChevronRight size={12} />}
        </span>
      </button>
      {isOpen && (
        <div style={{ borderTop: '1px solid var(--gen-border)', padding: 8, display: 'grid', gap: 8 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <button
              type="button"
              onClick={() => runValidation('slide')}
              disabled={isRunning}
              className="gen-go-btn"
              style={{
                height: 32,
                border: activeScope === 'slide' ? '1px solid #5f9dff' : '1px solid var(--gen-border)',
                background: activeScope === 'slide' ? 'var(--gen-btn-active-bg)' : 'var(--gen-btn-muted-bg)',
                color: activeScope === 'slide' ? 'var(--gen-btn-active-text)' : 'var(--gen-btn-muted-text)',
                fontSize: 10,
                fontWeight: 600,
                letterSpacing: '0.06em',
                cursor: isRunning ? 'wait' : 'pointer',
              }}
            >
              Validate Slide
            </button>
            <button
              type="button"
              onClick={() => runValidation('deck')}
              disabled={isRunning}
              className="gen-go-btn"
              style={{
                height: 32,
                border: activeScope === 'deck' ? '1px solid #5f9dff' : '1px solid var(--gen-border)',
                background: activeScope === 'deck' ? 'var(--gen-btn-active-bg)' : 'var(--gen-btn-muted-bg)',
                color: activeScope === 'deck' ? 'var(--gen-btn-active-text)' : 'var(--gen-btn-muted-text)',
                fontSize: 10,
                fontWeight: 600,
                letterSpacing: '0.06em',
                cursor: isRunning ? 'wait' : 'pointer',
              }}
            >
              Validate Deck
            </button>
          </div>
          <button
            type="button"
            onClick={() => void handleApply()}
            disabled={isRunning || isApplying || !result.trim()}
            className="gen-go-btn"
            style={{
              height: 32,
              border: '1px solid var(--gen-border)',
              background: !result.trim()
                ? 'var(--gen-btn-muted-bg)'
                : 'var(--gen-btn-active-bg)',
              color: !result.trim()
                ? 'var(--gen-btn-muted-text)'
                : 'var(--gen-btn-active-text)',
              fontSize: 10,
              fontWeight: 600,
              letterSpacing: '0.06em',
              cursor: isRunning || isApplying || !result.trim() ? 'not-allowed' : 'pointer',
              opacity: isRunning || isApplying || !result.trim() ? 0.72 : 1,
            }}
          >
            {isApplying
              ? 'Applying...'
              : activeScope === 'slide'
                ? 'Apply to Slide'
                : 'Apply to Deck'}
          </button>
          <div
            style={{
              minHeight: 132,
              padding: '12px 12px',
              border: '1px solid var(--gen-border)',
              background: isNight ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.72)',
              fontSize: 11,
              lineHeight: 1.65,
              color: 'var(--gen-text-sub)',
              whiteSpace: 'pre-wrap',
            }}
          >
            {isRunning
              ? 'Reviewing structure and narrative...'
              : error
                ? `Validation error: ${error}`
                : applyStatus
                  ? `${applyStatus}\n\n${result}`
                  : result || 'Run a validation to get AI feedback on clarity, logic, repetition, and missing support.'}
          </div>
        </div>
      )}
    </div>
  );
}
