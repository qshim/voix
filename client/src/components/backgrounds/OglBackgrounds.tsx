import { useEffect, useMemo, useRef } from 'react';
import { Renderer, Program, Mesh, Triangle, Vec2 } from 'ogl';
import * as THREE from 'three';
import p5 from 'p5';
import WAVES from 'vanta/dist/vanta.waves.min';
import CLOUDS from 'vanta/dist/vanta.clouds.min';
import TOPOLOGY from 'vanta/dist/vanta.topology.min';

type VantaInstance = {
  destroy?: () => void;
};

type VantaFactory = (options: Record<string, unknown>) => VantaInstance;

if (typeof window !== 'undefined') {
  (window as Window & { THREE?: unknown }).THREE = THREE;
  (window as Window & { p5?: unknown }).p5 = p5;
}

const VANTA_SHARED_OPTIONS = {
  mouseControls: false,
  touchControls: false,
  gyroControls: false,
  minHeight: 200,
  minWidth: 200,
  scale: 1,
};

function VantaBackground({
  effect,
  options,
  fallback,
}: {
  effect: 'waves' | 'clouds' | 'topology';
  options: Record<string, number | boolean | string>;
  fallback: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const optionsKey = useMemo(() => JSON.stringify(options), [options]);

  useEffect(() => {
    const container = ref.current;
    if (!container) return;
    container.style.background = fallback;

    let cancelled = false;
    let instance: VantaInstance | null = null;
    let zoomRaf = 0;

    const init = () => {
      if (cancelled || !container) return;

      const createEffect: VantaFactory = effect === 'waves'
        ? WAVES
        : effect === 'clouds'
          ? CLOUDS
          : TOPOLOGY;
      instance = createEffect({
        el: container,
        THREE,
        p5,
        forceAnimate: true,
        ...VANTA_SHARED_OPTIONS,
        ...options,
      });

      // Vanta WAVES does not visibly apply zoom when mouse controls are disabled,
      // so we keep the camera in sync with the zoom option ourselves.
      if (effect === 'waves') {
        const waveInstance = instance as VantaInstance & {
          camera?: { position: { x: number; y: number; z: number }; lookAt?: (target: unknown) => void };
          cameraPosition?: { x: number; y: number; z: number };
          cameraTarget?: unknown;
          options?: { zoom?: number };
        };
        const syncZoom = () => {
          const zoom = Math.max(0.58, Number(waveInstance.options?.zoom ?? 1));
          if (waveInstance.camera && waveInstance.cameraPosition) {
            waveInstance.camera.position.x = waveInstance.cameraPosition.x / zoom;
            waveInstance.camera.position.y = waveInstance.cameraPosition.y / zoom;
            waveInstance.camera.position.z = waveInstance.cameraPosition.z / zoom;
            waveInstance.camera.lookAt?.(waveInstance.cameraTarget);
          }
          zoomRaf = requestAnimationFrame(syncZoom);
        };
        zoomRaf = requestAnimationFrame(syncZoom);
      }
    };

    try {
      init();
    } catch {
      container.style.background = fallback;
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(zoomRaf);
      instance?.destroy?.();
      container.replaceChildren();
      container.style.background = fallback;
    };
  }, [effect, optionsKey]);

  return (
    <div
      ref={ref}
      style={{
        width: '100%',
        height: '100%',
        background: fallback,
        position: 'relative',
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    />
  );
}

export function DarkVeilBg({
  backgroundColor = 0,
  color = 2041641,
  shininess = 30,
  waveHeight = 26,
  waveSpeed = 0.4,
  zoom = 0.6718990284317816,
  backgroundAlpha = 1,
  scaleMobile = 1,
}: Record<string, number>) {
  return (
    <VantaBackground
      effect="waves"
      fallback="#00070f"
      options={{
        backgroundAlpha,
        backgroundColor,
        color,
        shininess,
        waveHeight,
        waveSpeed,
        zoom,
        scaleMobile,
      }}
    />
  );
}

export function GrainientBg({
  backgroundAlpha = 1,
  backgroundColor = 0x03060c,
  cloudColor = 0x4e6690,
  cloudShadowColor = 0x060a12,
  skyColor = 0x0f1b31,
  sunColor = 0x6d86b3,
  sunGlareColor = 0x314e7d,
  sunlightColor = 0x486392,
  speed = 0.32,
  scale = 3,
  scaleMobile = 5,
}: Record<string, number>) {
  return (
    <VantaBackground
      effect="clouds"
      fallback="linear-gradient(135deg, #04070d 0%, #101a30 44%, #2d4263 74%, #05070d 100%)"
      options={{
        backgroundAlpha,
        backgroundColor,
        cloudColor,
        cloudShadowColor,
        skyColor,
        sunColor,
        sunGlareColor,
        sunlightColor,
        speed,
        scale,
        scaleMobile,
      }}
    />
  );
}

export function ParticlesBg({
  color = 5345968,
  backgroundColor = 462354,
  scaleMobile = 1,
}: Record<string, number>) {
  return (
    <VantaBackground
      effect="topology"
      fallback="linear-gradient(135deg, #050b13 0%, #09131d 44%, #0d1c2d 72%, #060b12 100%)"
      options={{
        color,
        backgroundColor,
        scaleMobile,
      }}
    />
  );
}

export function IridescenceBg({
  speed = 1,
  amplitude = 0.1,
  colorR = 0.92,
  colorG = 0.06,
  colorB = 0.92,
}: Record<string, number>) {
  const ref = useRef<HTMLDivElement>(null);
  const mouseRef = useRef({ x: 0.5, y: 0.5 });

  useEffect(() => {
    const container = ref.current;
    if (!container) return;
    const renderer = new Renderer({ dpr: Math.min(window.devicePixelRatio, 2), alpha: true });
    const gl = renderer.gl;
    gl.canvas.style.width = '100%';
    gl.canvas.style.height = '100%';
    gl.canvas.style.display = 'block';
    container.appendChild(gl.canvas);
    const geometry = new Triangle(gl);
    const program = new Program(gl, {
      vertex: `
attribute vec2 uv; attribute vec2 position; varying vec2 vUv;
void main(){vUv=uv; gl_Position=vec4(position,0.0,1.0);}
`,
      fragment: `
precision highp float;
uniform float uTime; uniform vec3 uColor; uniform vec2 uResolution; uniform vec2 uMouse; uniform float uAmplitude; uniform float uSpeed;
varying vec2 vUv;
void main(){
  float mr=min(uResolution.x,uResolution.y);
  vec2 uv=(vUv*2.0-1.0)*uResolution/mr;
  uv+=(uMouse-vec2(0.5))*uAmplitude;
  float d=-uTime*0.5*uSpeed; float a=0.0;
  for(float i=0.0;i<8.0;i++){a+=cos(i-d-a*uv.x); d+=sin(uv.y*i+a);}
  d+=uTime*0.5*uSpeed;
  float wave = 0.5 + 0.5 * cos(uv.x * d * 0.9 + uv.y * a * 1.1);
  float fold = 0.5 + 0.5 * sin((uv.x + uv.y) * 3.2 + d * 0.45);
  float shimmer = 0.5 + 0.5 * cos(length(uv) * 9.0 - a * 0.7);
  float energy = pow(clamp(wave * 0.5 + fold * 0.3 + shimmer * 0.7, 0.0, 1.0), 1.7);
  vec3 darkBase = mix(vec3(0.005, 0.008, 0.018), vec3(0.02, 0.026, 0.05), 1.0 - clamp(uColor.r, 0.0, 1.0));
  vec3 blueGlow = vec3(0.0, uColor.g, uColor.b) * energy * 1.85;
  vec3 col = darkBase + blueGlow;
  col += vec3(0.0, 0.02, 0.08) * pow(energy, 3.2);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.08));
  gl_FragColor=vec4(col,1.0);
}`,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: [colorR, colorG, colorB] },
        uResolution: { value: new Vec2(1, 1) },
        uMouse: { value: [0.5, 0.5] },
        uAmplitude: { value: amplitude },
        uSpeed: { value: speed },
      },
    });
    const mesh = new Mesh(gl, { geometry, program });
    const resize = () => {
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      renderer.setSize(w, h);
      program.uniforms.uResolution.value.set(w, h);
    };
    const move = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = 1 - (e.clientY - rect.top) / rect.height;
      mouseRef.current = { x, y };
      program.uniforms.uMouse.value = [x, y];
    };
    container.addEventListener('mousemove', move);
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    resize();
    let raf = 0;
    const loop = (t: number) => {
      program.uniforms.uTime.value = t * 0.001;
      renderer.render({ scene: mesh });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      container.removeEventListener('mousemove', move);
      ro.disconnect();
      if (gl.canvas.parentElement === container) container.removeChild(gl.canvas);
    };
  }, [speed, amplitude, colorR, colorG, colorB]);

  return <div ref={ref} style={{ width: '100%', height: '100%' }} />;
}

export function SlideBackgroundLayer({
  kind,
  params,
}: {
  kind?: string;
  params?: Record<string, number | boolean | string>;
}) {
  if (!kind) return null;
  if (kind === 'darkVeil') return <DarkVeilBg {...(params as Record<string, number>)} />;
  if (kind === 'grainient') return <GrainientBg {...(params as Record<string, number | string>)} />;
  if (kind === 'particles') return <ParticlesBg {...(params as Record<string, number>)} />;
  if (kind === 'iridescence') return <IridescenceBg {...(params as Record<string, number>)} />;
  return null;
}
