import { useEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';

type MotionPreset =
  | 'shinyText'
  | 'blurText'
  | 'gradientText'
  | 'scrollFloat'
  | 'splitText'
  | 'textType'
  | 'variableProximity'
  | 'none'
  | string
  | undefined;

export function AnimatedTextContent({
  text,
  preset,
  intensity = 1,
  speed = 1,
  motionNonce = 0,
}: {
  text: string;
  preset?: MotionPreset;
  intensity?: number;
  speed?: number;
  motionNonce?: number;
}) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const cursorRef = useRef<HTMLSpanElement>(null);
  const [displayedText, setDisplayedText] = useState(preset === 'textType' ? '' : text);
  const [currentCharIndex, setCurrentCharIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const blurSegments = useMemo(() => text.split(' '), [text]);

  const chars = useMemo(
    () => text.split('').map((char, index) => (
      <span
        key={`${motionNonce}-${index}`}
        data-anim-char
        style={{ display: 'inline-block', whiteSpace: char === ' ' ? 'pre' : 'normal' }}
      >
        {char === ' ' ? '\u00A0' : char}
      </span>
    )),
    [motionNonce, text],
  );

  useEffect(() => {
    if (preset !== 'scrollFloat' && preset !== 'splitText' && preset !== 'blurText') return undefined;
    const el = containerRef.current;
    if (!el) return undefined;
    const safeIntensity = Math.max(0.1, Math.min(2.4, intensity || 1));
    const safeSpeed = Math.max(0.25, Math.min(2.5, speed || 1));
    const targets = preset === 'blurText'
      ? Array.from(el.querySelectorAll<HTMLElement>('[data-blur-segment]'))
      : Array.from(el.querySelectorAll<HTMLElement>('[data-anim-char]'));
    if (!targets.length) return undefined;
    gsap.killTweensOf(targets);

    if (preset === 'blurText') {
      const tween = gsap.fromTo(
        targets,
        {
          filter: 'blur(10px)',
          opacity: 0,
          y: -50 * safeIntensity,
          willChange: 'transform, filter, opacity',
        },
        {
          keyframes: [
            {
              filter: 'blur(5px)',
              opacity: 0.5,
              y: 5,
              duration: 0.22 / safeSpeed,
            },
            {
              filter: 'blur(0px)',
              opacity: 1,
              y: 0,
              duration: 0.28 / safeSpeed,
            },
          ],
          stagger: 0.12 / safeSpeed,
          ease: 'power2.out',
        },
      );
      return () => {
        tween.kill();
      };
    }

    if (preset === 'scrollFloat') {
      const tween = gsap.fromTo(
        targets,
        {
          willChange: 'opacity, transform',
          opacity: 0,
          yPercent: 120 * safeIntensity,
          scaleY: 2.3,
          scaleX: 0.7,
          transformOrigin: '50% 0%',
        },
        {
          duration: 1 / safeSpeed,
          ease: 'back.inOut(2)',
          opacity: 1,
          yPercent: 0,
          scaleY: 1,
          scaleX: 1,
          stagger: 0.03,
        },
      );
      return () => {
        tween.kill();
      };
    }

    const tween = gsap.fromTo(
      targets,
      { opacity: 0, y: 40 * safeIntensity },
      {
        opacity: 1,
        y: 0,
        duration: 1.25 / safeSpeed,
        ease: 'power3.out',
        stagger: 0.05,
        force3D: true,
      },
    );
    return () => {
      tween.kill();
    };
  }, [intensity, motionNonce, preset, speed, text]);

  useEffect(() => {
    if (preset !== 'shinyText' && preset !== 'gradientText') return undefined;
    const el = containerRef.current;
    if (!el) return undefined;
    const safeSpeed = Math.max(0.25, Math.min(2.5, speed || 1));
    gsap.killTweensOf(el);

    if (preset === 'shinyText') {
      gsap.set(el, { backgroundPosition: '150% 50%' });
      const tween = gsap.to(el, {
        backgroundPosition: '-50% 50%',
        duration: 2 / safeSpeed,
        ease: 'none',
        repeat: -1,
      });
      return () => {
        tween.kill();
      };
    }

    gsap.set(el, { backgroundPosition: '0% 50%' });
    const tween = gsap.to(el, {
      backgroundPosition: '100% 50%',
      duration: 8 / safeSpeed,
      ease: 'none',
      repeat: -1,
      yoyo: true,
    });
    return () => {
      tween.kill();
    };
  }, [motionNonce, preset, speed]);

  useEffect(() => {
    if (preset !== 'textType') {
      setDisplayedText(text);
      setCurrentCharIndex(0);
      setIsDeleting(false);
      return;
    }
    setDisplayedText('');
    setCurrentCharIndex(0);
    setIsDeleting(false);
  }, [motionNonce, preset, text]);

  useEffect(() => {
    if (preset !== 'textType') return undefined;
    let timeout: ReturnType<typeof setTimeout>;
    const safeSpeed = Math.max(0.25, Math.min(2.5, speed || 1));
    const typingSpeed = 50 / safeSpeed;
    const deletingSpeed = 30 / safeSpeed;
    const pauseDuration = 2000;

    if (isDeleting) {
      if (displayedText === '') {
        timeout = setTimeout(() => {
          setIsDeleting(false);
          setCurrentCharIndex(0);
        }, pauseDuration);
      } else {
        timeout = setTimeout(() => {
          setDisplayedText((prev) => prev.slice(0, -1));
        }, deletingSpeed);
      }
      return () => clearTimeout(timeout);
    }

    if (currentCharIndex < text.length) {
      timeout = setTimeout(() => {
        setDisplayedText((prev) => prev + text[currentCharIndex]);
        setCurrentCharIndex((prev) => prev + 1);
      }, typingSpeed);
      return () => clearTimeout(timeout);
    }

    timeout = setTimeout(() => {
      setIsDeleting(true);
    }, pauseDuration);
    return () => clearTimeout(timeout);
  }, [currentCharIndex, displayedText, isDeleting, preset, speed, text]);

  useEffect(() => {
    if (preset !== 'textType' || !cursorRef.current) return undefined;
    const blink = gsap.to(cursorRef.current, {
      opacity: 0,
      duration: 0.5,
      repeat: -1,
      yoyo: true,
      ease: 'power2.inOut',
    });
    return () => {
      blink.kill();
    };
  }, [motionNonce, preset]);

  if (preset === 'scrollFloat' || preset === 'splitText') {
    return (
      <span ref={containerRef} style={{ display: 'inline-block', whiteSpace: 'pre-wrap' }}>
        {chars}
      </span>
    );
  }

  if (preset === 'blurText') {
    return (
      <span ref={containerRef} style={{ display: 'inline-block', whiteSpace: 'pre-wrap' }}>
        {blurSegments.map((segment, index) => (
          <span
            key={`${motionNonce}-blur-${index}`}
            data-blur-segment
            style={{ display: 'inline-block', willChange: 'transform, filter, opacity' }}
          >
            {segment}
            {index < blurSegments.length - 1 ? '\u00A0' : ''}
          </span>
        ))}
      </span>
    );
  }

  if (preset === 'shinyText') {
    return (
      <span
        ref={containerRef}
        style={{
          display: 'inline-block',
          color: 'transparent',
          backgroundImage: 'linear-gradient(120deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.38) 30%, rgba(255,255,255,0.98) 50%, rgba(147,197,253,0.95) 58%, rgba(255,255,255,0.28) 76%)',
          backgroundSize: '200% auto',
          WebkitBackgroundClip: 'text',
          backgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
        }}
      >
        {text}
      </span>
    );
  }

  if (preset === 'gradientText') {
    return (
      <span
        ref={containerRef}
        style={{
          display: 'inline-block',
          color: 'transparent',
          backgroundImage: 'linear-gradient(to right, #f8fbff, #93c5fd, #60a5fa, #c4b5fd, #f8fbff)',
          backgroundSize: '300% 100%',
          backgroundRepeat: 'repeat',
          WebkitBackgroundClip: 'text',
          backgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
        }}
      >
        {text}
      </span>
    );
  }

  if (preset === 'textType') {
    return (
      <span ref={containerRef} className="text-type" style={{ display: 'inline-flex', alignItems: 'baseline', whiteSpace: 'pre-wrap' }}>
        <span className="text-type__content">{displayedText}</span>
        <span ref={cursorRef} className="text-type__cursor" style={{ marginLeft: '0.04em' }}>|</span>
      </span>
    );
  }

  return <>{text}</>;
}
