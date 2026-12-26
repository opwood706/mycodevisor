"use client";

import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { CharacterKind } from "@/lib/office-layout";

// 3D 직원. 관절(엉덩이·무릎·팔·머리)이 있어 의자에 앉고 걷고 타자를 친다. 원본 3D 파일을 tools/office-fox로 줄인 것이다.
export type Rig = {
  body: THREE.Group | null;
  head: THREE.Group | null;
  hips: (THREE.Group | null)[];
  knees: (THREE.Group | null)[];
  arms: (THREE.Group | null)[];
};
// 관절 그룹을 부모의 리그에 등록한다. 애니메이션은 Agent3D의 useFrame이 돌린다.
export type SetPart = (key: keyof Rig, index?: number) => (group: THREE.Group | null) => void;
export const HIP_Y = 0.3; // 의자에 앉았을 때 엉덩이 관절의 높이

const MODELS: Record<CharacterKind, string> = {
  general_manager: "/office/fox-general-manager.glb",
  manager: "/office/fox-manager.glb",
  staff: "/office/fox-staff.glb",
  male_staff: "/office/cat-male-staff.glb",
  female_staff: "/office/cat-female-staff.glb",
};
// 매니저별 정장 색(없으면 기본 남색). 털 색은 모두 같다.
const DEFAULT_SUIT = "#1e2446";
const SUIT_COLORS: Record<string, string> = {
  claude_code: "#d97757",
  claude_duet: "#d97757",
  muse: "#0668e1",
  gemini: "#9b72cb",
  codex: "#000000",
};
const SCALE = 0.9; // 다른 직원과 키를 맞춘다.
const FOX_BRIGHTNESS = 0.9; // 톤매핑을 끄고 원본 색을 살리되, 흰 털이 하얗게 날아가지 않게 한다.
const CAT_BRIGHTNESS = 1.06; // 고양이 털은 흰색보다 어두운 크림색이라 조금 밝힌다.
const SKIRT_LEGS = { y: -0.05, z: 0.12 }; // 치마를 입고 앉으면 다리가 치마 앞으로 나오게 옮긴다.
const SEAT_LIFT = 0.03; // 허벅지가 굵어 좌판에 덜 묻히게 올린다.
const WAVE_AFTER = 0.4; // 걸음을 멈추고 인사를 시작하기까지(초)
const LIMBS = ["R", "L"]; // 관절 순서: 0이 -x(캐릭터의 오른쪽)

// 매니저 파일은 그림의 투명도(255: 그대로, 128: 정장)로 정장 부분을 표시해 두었다. 그 부분에만 정장 색을 곱한다.
function dyeSuit(material: THREE.MeshStandardMaterial, color: string) {
  const suitColor = { value: new THREE.Color(color) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.suitColor = suitColor;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 suitColor;")
      .replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb *= mix(vec3(1.0), suitColor, clamp((1.0 - sampledDiffuseColor.a) * 2.0, 0.0, 1.0));");
  };
}

export function OfficeCharacter({ agentId, kind, setPart }: { agentId: string; kind: CharacterKind; setPart: SetPart }) {
  const { scene } = useGLTF(MODELS[kind]);
  const parts = useMemo(() => {
    const copy = scene.clone();
    const made = new Map<THREE.Material, THREE.MeshStandardMaterial>();
    copy.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const source = object.material as THREE.MeshStandardMaterial;
      let material = made.get(source);
      if (!material) {
        material = source.clone();
        material.toneMapped = false;
        material.color.multiplyScalar(kind === "male_staff" || kind === "female_staff" ? CAT_BRIGHTNESS : FOX_BRIGHTNESS);
        if (material.map) {
          material.map.anisotropy = 8;
          // 축소본(mipmap)을 쓰면 그림에서 이웃한 흰 발과 남색 바지의 색이 섞여 이음새에 선이 생긴다. 눈이 있는 얼굴만 축소본을 쓴다.
          if (source.name !== "Head") {
            material.map.generateMipmaps = false;
            material.map.minFilter = THREE.LinearFilter;
          }
        }
        if (kind === "manager" && /^(Body|Arm|Leg)/.test(source.name)) dyeSuit(material, SUIT_COLORS[agentId] ?? DEFAULT_SUIT);
        made.set(source, material);
      }
      object.material = material;
    });
    // 관절 위치는 부모 그룹이 맡고, 모양은 그 안의 원점에 둔다.
    return new Map(
      copy.children.map((shape) => {
        const at = shape.position.clone();
        shape.position.set(0, 0, 0);
        return [shape.name, { shape, at }];
      }),
    );
  }, [agentId, kind, scene]);
  const rootRef = useRef<THREE.Group>(null);
  const hipRef = useRef<THREE.Group | null>(null);
  const legsRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Group>(null);
  const itemRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group | null>(null);
  const loweredRef = useRef<THREE.Group>(null);
  const waveRef = useRef<THREE.Group>(null);
  const busyAt = useRef(0); // 마지막으로 걷거나 앉거나 팔을 쓴 시각
  const [phase] = useState(() => Math.random() * Math.PI * 2); // 여러 명의 꼬리가 똑같이 움직이지 않게 한다.
  const at = (name: string) => parts.get(name)?.at ?? new THREE.Vector3();
  const shape = (name: string) => {
    const part = parts.get(name);
    return part ? <primitive object={part.shape} /> : null;
  };
  const hipDrop = HIP_Y - at("ThighL").y * SCALE + SEAT_LIFT;

  // 꼬리는 살랑거리고, 앉으면 등받이를 피해 옆으로 돌린다. 손에 든 물건은 두 손을 쓰는 동안(앉아 있을 때) 치운다.
  useFrame(({ clock }) => {
    const sit = THREE.MathUtils.clamp((hipRef.current?.rotation.x ?? 0) / (-Math.PI / 2), 0, 1);
    if (rootRef.current) rootRef.current.position.y = hipDrop * sit;
    if (legsRef.current && kind === "female_staff") legsRef.current.position.set(0, SKIRT_LEGS.y * sit, SKIRT_LEGS.z * sit);
    if (tailRef.current) tailRef.current.rotation.set(0, Math.sin(clock.elapsedTime * 1.8 + phase) * 0.1 - sit * 0.25, sit * 0.2);
    if (itemRef.current) itemRef.current.visible = sit < 0.75;
    // 1층 직원은 가만히 서 있을 때만 든 팔로 인사하고, 그 밖에는 내린 팔을 쓴다.
    if (waveRef.current && loweredRef.current && rightArmRef.current) {
      const { x, z } = rightArmRef.current.rotation;
      if (Math.abs(hipRef.current?.rotation.x ?? 0) > 0.03 || Math.abs(x) > 0.3 || Math.abs(z) > 0.5) busyAt.current = clock.elapsedTime;
      const waving = clock.elapsedTime - busyAt.current > WAVE_AFTER;
      waveRef.current.visible = waving;
      loweredRef.current.visible = !waving;
      waveRef.current.rotation.z = Math.sin(clock.elapsedTime * 5 + phase) * 0.08;
    }
  });

  return (
    <group ref={rootRef} scale={SCALE}>
      <group ref={setPart("body")}>
        <group position={at("Body")}>{shape("Body")}</group>
        <group ref={tailRef} position={at("Tail")}>
          {shape("Tail")}
        </group>
        <group ref={legsRef}>
          {LIMBS.map((side, index) => (
            <group
              key={side}
              ref={(group) => {
                setPart("hips", index)(group);
                if (index === 0) hipRef.current = group;
              }}
              position={at(`Thigh${side}`)}
            >
              {shape(`Thigh${side}`)}
              <group ref={setPart("knees", index)} position={at(`Shin${side}`)}>
                {shape(`Shin${side}`)}
              </group>
            </group>
          ))}
        </group>
        {LIMBS.map((side, index) => (
          <group
            key={side}
            ref={(group) => {
              setPart("arms", index)(group);
              if (side === "R") rightArmRef.current = group;
            }}
            position={at(`Arm${side}`)}
          >
            <group ref={side === "R" ? loweredRef : undefined}>{shape(`Arm${side}`)}</group>
            {side === "R" && parts.has("ArmWave") && <group ref={waveRef}>{shape("ArmWave")}</group>}
            {side === "L" && <group ref={itemRef}>{shape("Item")}</group>}
          </group>
        ))}
        <group ref={setPart("head")} position={at("Head")}>
          {shape("Head")}
        </group>
      </group>
    </group>
  );
}
