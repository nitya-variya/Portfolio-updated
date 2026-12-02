/**
 * HeroCanvas — Three.js 2.5D depth-mapped parallax stage + ambient ember motes.
 *
 * Uses hero-scene.webp + matching grayscale hero-depth.webp on a single
 * fullscreen quad with cover-aspect UV correction, subtle idle breathing,
 * spring-damped pointer parallax, and soft warm floating motes.
 * Automatically pauses RAF when offscreen or hidden, and falls back cleanly
 * to the static WebP image when WebGL is unavailable or reduced motion is set.
 */

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import heroSceneImg from '../../assets/hero-scene.webp';
import heroDepthImg from '../../assets/hero-depth.webp';

interface HeroCanvasProps {
  onReady?: () => void;
}

const VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAG = `
  precision highp float;

  uniform sampler2D uColorMap;
  uniform sampler2D uDepthMap;
  uniform vec2      uMouse;
  uniform float     uTime;
  uniform float     uImageAspect;
  uniform float     uContainerAspect;

  varying vec2 vUv;

  vec2 coverUV(vec2 uv) {
    vec2 result = uv;
    if (uContainerAspect > uImageAspect) {
      float scale = uImageAspect / uContainerAspect;
      result.y = (uv.y - 0.5) * scale + 0.5;
    } else {
      float scale = uContainerAspect / uImageAspect;
      result.x = (uv.x - 0.5) * scale + 0.5;
    }
    return result;
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    // Slight overscan (1.035) prevents edge clamping during max parallax offset
    vec2 baseUV = (coverUV(vUv) - 0.5) / 1.035 + 0.5;

    // 4-tap softened depth sample reduces harsh haloing along silhouette edges
    vec2 texel = vec2(0.0022);
    float d0 = texture2D(uDepthMap, baseUV).r;
    float d1 = texture2D(uDepthMap, baseUV + vec2(texel.x, 0.0)).r;
    float d2 = texture2D(uDepthMap, baseUV - vec2(texel.x, 0.0)).r;
    float d3 = texture2D(uDepthMap, baseUV + vec2(0.0, texel.y)).r;
    float d4 = texture2D(uDepthMap, baseUV - vec2(0.0, texel.y)).r;
    float depth = (d0 * 2.0 + d1 + d2 + d3 + d4) / 6.0;

    // Gentle idle drift + cursor-driven 2.5D depth parallax
    vec2 idle = vec2(sin(uTime * 0.35), cos(uTime * 0.27)) * 0.0035;
    vec2 offset = (uMouse * 0.015 + idle) * (depth - 0.25);

    vec2 displacedUV = clamp(baseUV - offset, vec2(0.002), vec2(0.998));
    vec3 color = texture2D(uColorMap, displacedUV).rgb;

    // Subtle warm terracotta/amber rim lift near cursor on midground ridges
    vec2 mouseScreen = uMouse * 0.5 + 0.5;
    float cursorDist = length(vUv - mouseScreen);
    float ridgeMask = smoothstep(0.15, 0.55, depth) * (1.0 - smoothstep(0.65, 0.95, depth));
    float warmGlow = exp(-cursorDist * 3.2) * ridgeMask * 0.07;
    color += vec3(0.788, 0.380, 0.129) * warmGlow;

    // Ultra-subtle film grain prevents 8-bit sky banding in #0C0C0C darks
    float grain = (hash12(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * 0.022;
    color = clamp(color + grain, 0.0, 1.0);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const MOTE_VERT = `
  attribute float aScale;
  attribute float aPhase;
  uniform float uTime;
  uniform vec2 uMouse;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    float t = uTime * 0.18 + aPhase;
    pos.y = mod(pos.y + t * 0.28 + 1.0, 2.0) - 1.0;
    pos.x += sin(t * 1.4 + aPhase * 6.2831) * 0.045 - uMouse.x * 0.03 * aScale;
    pos.y -= uMouse.y * 0.02 * aScale;

    // Soft fade near vertical bounds
    float edgeFade = smoothstep(-1.0, -0.55, pos.y) * (1.0 - smoothstep(0.55, 1.0, pos.y));
    vAlpha = edgeFade * (0.14 + 0.18 * sin(uTime * 0.9 + aPhase * 12.0));

    gl_Position = vec4(pos.xy, 0.0, 1.0);
    gl_PointSize = aScale;
  }
`;

const MOTE_FRAG = `
  precision mediump float;
  varying float vAlpha;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float soft = smoothstep(0.5, 0.08, dist);
    // Warm amber-terracotta ember tint
    vec3 ember = mix(vec3(0.788, 0.380, 0.129), vec3(0.976, 0.757, 0.463), soft);
    gl_FragColor = vec4(ember, soft * max(vAlpha, 0.0));
  }
`;

export default function HeroCanvas({ onReady }: HeroCanvasProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const onReadyRef = useRef(onReady);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      onReadyRef.current?.();
      return;
    }

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      onReadyRef.current?.();
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = wrap.clientWidth || window.innerWidth;
    const height = wrap.clientHeight || window.innerHeight;

    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height);
    renderer.domElement.className = 'hero__webgl-canvas';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    wrap.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const uniforms = {
      uColorMap: { value: new THREE.Texture() },
      uDepthMap: { value: new THREE.Texture() },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uTime: { value: 0 },
      uImageAspect: { value: 16 / 9 },
      uContainerAspect: { value: width / height },
    };

    const quadGeo = new THREE.PlaneGeometry(2, 2);
    const quadMat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms,
      depthWrite: false,
      depthTest: false,
    });
    const quadMesh = new THREE.Mesh(quadGeo, quadMat);
    scene.add(quadMesh);

    // Sparse ambient ember/dust motes floating across the overlook air
    const MOTE_COUNT = 38;
    const positions = new Float32Array(MOTE_COUNT * 3);
    const scales = new Float32Array(MOTE_COUNT);
    const phases = new Float32Array(MOTE_COUNT);

    for (let i = 0; i < MOTE_COUNT; i++) {
      positions[i * 3] = Math.random() * 2 - 1;
      positions[i * 3 + 1] = Math.random() * 2 - 1;
      positions[i * 3 + 2] = 0;
      scales[i] = (1.6 + Math.random() * 2.6) * dpr;
      phases[i] = Math.random();
    }

    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    moteGeo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const moteUniforms = {
      uTime: { value: 0 },
      uMouse: uniforms.uMouse,
    };

    const moteMat = new THREE.ShaderMaterial({
      vertexShader: MOTE_VERT,
      fragmentShader: MOTE_FRAG,
      uniforms: moteUniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    let disposed = false;
    let loadedCount = 0;
    let colorTex: THREE.Texture | null = null;
    let depthTex: THREE.Texture | null = null;

    const checkReady = () => {
      loadedCount += 1;
      if (loadedCount >= 2 && !disposed) {
        renderer?.render(scene, camera);
        onReadyRef.current?.();
      }
    };

    const loader = new THREE.TextureLoader();
    colorTex = loader.load(
      heroSceneImg,
      (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        if (tex.image && tex.image.width && tex.image.height) {
          uniforms.uImageAspect.value = tex.image.width / tex.image.height;
        }
        uniforms.uColorMap.value = tex;
        checkReady();
      },
      undefined,
      () => checkReady()
    );

    depthTex = loader.load(
      heroDepthImg,
      (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        uniforms.uDepthMap.value = tex;
        checkReady();
      },
      undefined,
      () => checkReady()
    );

    // Damped pointer parallax on fine-pointer desktops
    const isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const targetMouse = new THREE.Vector2(0, 0);
    const currentMouse = new THREE.Vector2(0, 0);

    const handlePointerMove = (e: PointerEvent) => {
      if (!isFinePointer) return;
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = -((e.clientY / window.innerHeight) * 2 - 1);
      targetMouse.set(nx, ny);
    };

    if (isFinePointer) {
      window.addEventListener('pointermove', handlePointerMove, { passive: true });
    }

    // Resize handling
    const handleResize = () => {
      if (!wrap || !renderer) return;
      const w = wrap.clientWidth || window.innerWidth;
      const h = wrap.clientHeight || window.innerHeight;
      renderer.setSize(w, h);
      uniforms.uContainerAspect.value = w / Math.max(h, 1);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(wrap);

    // Pause loop when scrolled offscreen or tab hidden
    let isVisible = true;
    let isTabVisible = !document.hidden;
    let rafId = 0;
    const clock = new THREE.Clock();

    const tick = () => {
      if (disposed || !isVisible || !isTabVisible || !renderer) {
        rafId = 0;
        return;
      }

      const elapsed = clock.getElapsedTime();
      uniforms.uTime.value = elapsed;
      moteUniforms.uTime.value = elapsed;

      currentMouse.x += (targetMouse.x - currentMouse.x) * 0.06;
      currentMouse.y += (targetMouse.y - currentMouse.y) * 0.06;
      uniforms.uMouse.value.copy(currentMouse);

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (!rafId && isVisible && isTabVisible && !disposed) {
        clock.getDelta();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
        if (isVisible) startLoop();
      },
      { threshold: 0.01 }
    );
    observer.observe(wrap);

    const handleVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible) startLoop();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    startLoop();

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (isFinePointer) {
        window.removeEventListener('pointermove', handlePointerMove);
      }
      quadGeo.dispose();
      quadMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      colorTex?.dispose();
      depthTex?.dispose();
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === wrap) {
          wrap.removeChild(renderer.domElement);
        }
      }
    };
  }, []);

  return (
    <div ref={wrapRef} className="hero__canvas-wrap">
      <img
        src={heroSceneImg}
        alt=""
        className="hero__fallback-img"
        decoding="async"
        aria-hidden="true"
      />
    </div>
  );
}
