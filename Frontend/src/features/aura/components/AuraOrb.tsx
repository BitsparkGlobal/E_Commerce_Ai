'use client';

import { useEffect, useRef, useState } from 'react';
import type { AuraState } from '../types/aura.types';

const STATE_COLOR: Record<
  AuraState,
  { core: string; rim: string; ring: string; rgbCore: [number, number, number]; rgbRim: [number, number, number]; speed: number }
> = {
  IDLE: { core: '#eef3f9', rim: '#8fb4e8', ring: '#c7d5e8', rgbCore: [0.93, 0.95, 0.98], rgbRim: [0.56, 0.71, 0.91], speed: 0.55 },
  LISTENING: { core: '#eaf4ff', rim: '#4f8df5', ring: '#7aaef9', rgbCore: [0.92, 0.96, 1.0], rgbRim: [0.31, 0.55, 0.96], speed: 1.6 },
  UNDERSTANDING: { core: '#edf2ff', rim: '#6b8afd', ring: '#9fb2ff', rgbCore: [0.93, 0.95, 1.0], rgbRim: [0.42, 0.54, 0.99], speed: 1.3 },
  RETRIEVING: { core: '#ecf8ff', rim: '#38a3d1', ring: '#8fd2ec', rgbCore: [0.93, 0.97, 1.0], rgbRim: [0.22, 0.64, 0.82], speed: 1.9 },
  PROCESSING: { core: '#eef3fb', rim: '#5b7fb8', ring: '#96b3e0', rgbCore: [0.93, 0.95, 0.98], rgbRim: [0.36, 0.5, 0.72], speed: 2.1 },
  SPEAKING: { core: '#e9f6ff', rim: '#2f9ae0', ring: '#7cc6f5', rgbCore: [0.91, 0.96, 1.0], rgbRim: [0.18, 0.6, 0.88], speed: 2.3 },
  EXECUTING: { core: '#edf5ff', rim: '#3b82f6', ring: '#8cb8fb', rgbCore: [0.93, 0.96, 1.0], rgbRim: [0.23, 0.51, 0.96], speed: 2.4 },
  APPROVAL_REQUIRED: { core: '#fff7e6', rim: '#d99126', ring: '#f0c06d', rgbCore: [1.0, 0.97, 0.9], rgbRim: [0.85, 0.57, 0.15], speed: 0.95 },
  SUCCESS: { core: '#ecfdf5', rim: '#1c9c6b', ring: '#78d4b0', rgbCore: [0.93, 0.99, 0.96], rgbRim: [0.11, 0.61, 0.42], speed: 1.15 },
  ERROR: { core: '#fef2f2', rim: '#c94a4a', ring: '#e89696', rgbCore: [1.0, 0.95, 0.95], rgbRim: [0.79, 0.29, 0.29], speed: 0.8 },
  OFFLINE: { core: '#f1f2f4', rim: '#9ca3af', ring: '#d1d5db', rgbCore: [0.95, 0.95, 0.96], rgbRim: [0.61, 0.64, 0.69], speed: 0.2 },
  PRIVACY: { core: '#f4f4f6', rim: '#8e8e98', ring: '#c7c7cf', rgbCore: [0.96, 0.96, 0.97], rgbRim: [0.56, 0.56, 0.6], speed: 0.15 },
};

const VERT_SRC = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

const FRAG_SRC = `
  precision mediump float;
  varying vec2 vUv;
  uniform float uTime;
  uniform float uAudio;
  uniform vec3 uCore;
  uniform vec3 uRim;
  void main() {
    vec2 p = (vUv - 0.5) * 2.4;
    float d = length(p);
    if (d > 1.2) discard;

    float ang = atan(p.y, p.x);
    float wave = sin(ang * 4.0 + uTime * 1.6) * cos(ang * 3.0 - uTime * 1.2) * (0.03 + uAudio * 0.06);
    float r = 0.68 + wave + sin(uTime * 1.3) * 0.015;

    // Central translucent Fresnel sphere
    float sphereMask = smoothstep(r + 0.02, r - 0.02, d);
    float z = sqrt(max(0.0, r * r - d * d)) / max(r, 0.001);
    float fresnel = pow(1.0 - z, 2.2);
    float swirl = 0.12 * sin(p.x * 7.0 + uTime * 1.4) * cos(p.y * 6.0 - uTime * 1.1);
    vec3 orbCol = mix(uCore, uRim, clamp(fresnel * 0.95 + swirl + 0.1, 0.0, 1.0));
    float spec = pow(max(0.0, dot(normalize(vec3(p, z)), normalize(vec3(-0.35, 0.45, 0.8)))), 14.0);
    orbCol += vec3(1.0) * spec * 0.45;

    // Soft orbital energy rings
    float ring1 = exp(-pow(abs(d - (0.86 + sin(uTime * 0.9 + ang * 2.0) * 0.02)), 1.0) * 75.0) * 0.55;
    float ring2 = exp(-pow(abs(d - (0.98 + cos(uTime * 0.7 - ang * 3.0) * 0.025)), 1.0) * 85.0) * 0.32;
    float glow = exp(-d * d * 2.4) * 0.28;

    vec3 col = orbCol * sphereMask + uRim * (ring1 + ring2 + glow * (1.0 - sphereMask));
    float alpha = clamp(sphereMask * 0.94 + ring1 + ring2 + glow * (1.0 - sphereMask), 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;

export function AuraOrb({
  state = 'IDLE',
  size = 180,
  audioLevel = 0,
  compact = false,
  onClick,
}: {
  state?: AuraState;
  size?: number;
  audioLevel?: number;
  compact?: boolean;
  onClick?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webglOk, setWebglOk] = useState(true);
  const cfg = STATE_COLOR[state] ?? STATE_COLOR.IDLE;

  useEffect(() => {
    if (compact || !webglOk) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) {
      setWebglOk(false);
      return;
    }

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    const prog = gl.createProgram();
    if (!vs || !fs || !prog) {
      setWebglOk(false);
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uAudio = gl.getUniformLocation(prog, 'uAudio');
    const uCore = gl.getUniformLocation(prog, 'uCore');
    const uRim = gl.getUniformLocation(prog, 'uRim');

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    gl.viewport(0, 0, canvas.width, canvas.height);

    let raf = 0;
    const start = performance.now();
    const render = (now: number) => {
      const t = ((now - start) / 1000) * cfg.speed;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uTime, t);
      gl.uniform1f(uAudio, state === 'SPEAKING' || state === 'LISTENING' ? Math.max(audioLevel, 0.45) : audioLevel);
      gl.uniform3f(uCore, cfg.rgbCore[0], cfg.rgbCore[1], cfg.rgbCore[2]);
      gl.uniform3f(uRim, cfg.rgbRim[0], cfg.rgbRim[1], cfg.rgbRim[2]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
      gl.deleteBuffer(buf);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteProgram(prog);
    };
  }, [compact, webglOk, size, cfg.speed, cfg.rgbCore, cfg.rgbRim, state, audioLevel]);

  if (!webglOk || compact) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`AURA Assistant (${state})`}
        title={`AURA — ${state} (Ctrl+Space)`}
        style={{
          width: size,
          height: size,
          background: `radial-gradient(circle at 32% 28%, #ffffff 0%, ${cfg.core} 42%, ${cfg.rim} 100%)`,
          boxShadow: `0 0 ${compact ? 14 : 40}px ${cfg.rim}55, inset 0 0 12px rgba(255,255,255,0.9)`,
        }}
        className="relative flex shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/80 transition-transform duration-300 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-[#4f8df5]/40"
      >
        <span
          className="h-1/2 w-1/2 rounded-full border border-white/70 opacity-70"
          style={{ animation: state === 'OFFLINE' || state === 'PRIVACY' ? 'none' : 'pulse 2.6s ease-in-out infinite' }}
        />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`AURA 3D Orb — ${state}`}
      style={{ width: size, height: size }}
      className="relative shrink-0 cursor-pointer select-none rounded-full bg-transparent focus:outline-none focus:ring-2 focus:ring-[#4f8df5]/40"
    >
      <canvas ref={canvasRef} style={{ width: size, height: size }} className="block" />
    </button>
  );
}
