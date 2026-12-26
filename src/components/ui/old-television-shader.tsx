"use client";

import { useEffect, useRef } from "react";
import { Canvas, useFrame, extend, type ThreeElement } from "@react-three/fiber";
import { shaderMaterial } from "@react-three/drei";
import * as THREE from "three";

const palettes = {
  midnight: [new THREE.Color().setRGB(0.034, 0.078, 0.16), new THREE.Color().setRGB(0.003, 0.009, 0.024)],
  royal: [new THREE.Color().setRGB(0.20, 0.52, 0.95), new THREE.Color().setRGB(0.045, 0.20, 0.53)],
};
type Tone = keyof typeof palettes;
const WaveShaderMaterial = shaderMaterial(
  {
    uTime: 0,
    uGlowPulse: 1,
    uGrainMix: 0.6,
    uColorA: palettes.royal[0],
    uColorB: palettes.royal[1],
    uMouse: new THREE.Vector2(0, 0),
    uResolution: new THREE.Vector2(1, 1),
  },
  `
    varying vec2 vUv;
    varying vec3 vPosition;
    void main() {
      vUv = uv;
      vPosition = position;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  `
    uniform float uTime;
    uniform float uGrainMix;
    uniform float uGlowPulse;
    uniform vec3 uColorA;
    uniform vec3 uColorB;
    uniform vec2 uMouse;
    uniform vec2 uResolution;
    varying vec2 vUv;
    varying vec3 vPosition;
    float noise(vec2 st) {
      return fract(sin(dot(st.xy, vec2(12.9898,78.233))) * 43758.5453123);
    }
    float fbm(vec2 st) {
      float value = 0.0;
      float amplitude = 0.5;
      float frequency = 0.0;
      for (int i = 0; i < 4; i++) {
        value += amplitude * noise(st);
        st *= 2.0;
        amplitude *= 0.5;
      }
      return value;
    }
    float smoothNoise(vec2 st) {
      vec2 i = floor(st);
      vec2 f = fract(st);
      float a = noise(i);
      float b = noise(i + vec2(1.0, 0.0));
      float c = noise(i + vec2(0.0, 1.0));
      float d = noise(i + vec2(1.0, 1.0));
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
    }
    void main() {
      vec2 st = vUv;
      float wave1 = sin(st.x * 8.0 + uTime * 2.0) * 0.1;
      float wave2 = sin(st.y * 6.0 + uTime * 1.5) * 0.1;
      float wave3 = sin((st.x + st.y) * 4.0 + uTime * 3.0) * 0.05;
      vec2 mouseInfluence = (uMouse - 0.5) * 0.3;
      st += mouseInfluence;
      float waves = wave1 + wave2 + wave3;
      float noiseValue = smoothNoise(st * 3.0 + uTime * 0.5);
      float fbmNoise = fbm(st * 2.0 + uTime * 0.3);
      float combinedNoise = mix(noiseValue, fbmNoise, uGrainMix);
      float mixFactor = (waves + combinedNoise + 1.0) * 0.5;
      mixFactor = smoothstep(0.2, 0.8, mixFactor);
      vec3 color = mix(uColorA, uColorB, mixFactor);
      float glow = 1.0 - distance(st, vec2(0.5)) * 1.2;
      glow = smoothstep(0.0, 1.0, glow);
      glow += combinedNoise * 0.2;
      color += glow * 0.15 * uGlowPulse;
      float brightness = 0.9 + sin(uTime * 0.8) * 0.1;
      color *= brightness;
      gl_FragColor = vec4(color, 1.0);
    }
  `,
);

extend({ WaveShaderMaterial });
declare module "@react-three/fiber" {
  interface ThreeElements {
    waveShaderMaterial: ThreeElement<typeof WaveShaderMaterial>;
  }
}
function ShaderPlane({ tone }: { tone: Tone }) {
  const material = useRef<InstanceType<typeof WaveShaderMaterial>>(null);
  const glowSpeed = tone === "midnight" ? 9 : 0;
  const glowPhase = useRef(0);
  const mouse = useRef(new THREE.Vector2(0, 0));
  useEffect(() => {
    const move = (event: MouseEvent) => mouse.current.set(event.clientX / window.innerWidth, 1 - event.clientY / window.innerHeight);
    window.addEventListener("mousemove", move);
    return () => window.removeEventListener("mousemove", move);
  }, []);
  useFrame((state, delta) => {
    if (!material.current) return;
    if (glowSpeed > 0) {
      glowPhase.current += Math.min(delta, 0.1) * glowSpeed * Math.PI / 30;
      material.current.uGlowPulse = 1 + Math.sin(glowPhase.current) * 0.55;
    } else {
      material.current.uGlowPulse = 1;
    }
    material.current.uTime = state.clock.elapsedTime * 0.2;
    material.current.uMouse.lerp(mouse.current, 0.05);
    material.current.uResolution.set(window.innerWidth, window.innerHeight);
  });
  return <mesh frustumCulled={false}>
    <planeGeometry args={[2,2]}/>
    <waveShaderMaterial uGrainMix={tone === "midnight" ? 1 : 0.6} uColorA={palettes[tone][0]} uColorB={palettes[tone][1]} ref={material} key={WaveShaderMaterial.key}/>
  </mesh>;
}
export default function PolishedShader({ tone = "royal" }: { tone?: Tone }) {
  return <div className="w-full h-screen relative overflow-hidden bg-background">
    {tone === "midnight" && <div className="tv-static absolute inset-0 pointer-events-none" style={{
      backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
      backgroundSize: "184px 184px"
    }}/>}
    <Canvas camera={{position:[0,0,2],fov:75}} className="absolute inset-0"><ShaderPlane tone={tone}/></Canvas>
  </div>;
}
