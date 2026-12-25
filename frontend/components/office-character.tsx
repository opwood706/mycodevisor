"use client";

import * as THREE from "three";
import { hairGeometry, type HairStyle } from "@/lib/office-hair";
import type { Agent } from "@/lib/office-layout";
import type { SpriteRole } from "@/lib/office-sprites";

// 도형으로 만든 3D 직원. 관절(엉덩이·무릎·팔·머리)이 있어 의자에 앉고 걷고 타자를 친다.

export type Look = {
  hair: string;
  hairStyle: HairStyle;
  torso: string; // 재킷·가디건·후드
  sleeve: string;
  collar: string; // 안에 입은 셔츠
  bottom: string; // 치마 또는 바지
  skirt: boolean;
  socks: string; // 치마일 때 종아리 색
  shoes: string;
  suit?: string; // 정장 깃 색(정장일 때)
  tie?: string;
  brow?: string;
  glasses?: boolean;
  headset?: boolean;
  headband?: string;
  clip?: string;
  lanyard?: string;
};

// 바지 정장
const suit = (hair: string, hairStyle: HairStyle, color: string, lapel: string, tie: string): Look => ({
  hair,
  hairStyle,
  torso: color,
  sleeve: color,
  collar: "#f4f6fb",
  bottom: lapel,
  skirt: false,
  socks: lapel,
  shoes: "#23252e",
  suit: lapel,
  tie,
});

// 역할별 기본 차림(추가한 직원과 고객)
export const LOOKS: Record<SpriteRole, Look> = {
  secretary: { ...suit("#3a2a26", "bob", "#33466f", "#24345a", "#7fb8f2"), clip: "#d9b44a" },
  marketing: { hair: "#ee8f80", hairStyle: "wavy", torso: "#e2b45c", sleeve: "#e2b45c", collar: "#b8d6ee", bottom: "#4d9a80", skirt: true, socks: "#f8f8f6", shoes: "#c98d52", headband: "#9adac8" },
  eng_qa: { hair: "#4a74cf", hairStyle: "messy", torso: "#6d93cc", sleeve: "#6d93cc", collar: "#f8fafc", bottom: "#33405f", skirt: false, socks: "#33405f", shoes: "#eef0f3", glasses: true },
  hr: { hair: "#5a4034", hairStyle: "short", torso: "#5b7ea6", sleeve: "#5b7ea6", collar: "#f3f5fa", bottom: "#39435c", skirt: false, socks: "#39435c", shoes: "#2c2f3a", lanyard: "#7fb8f2" },
};

// 기본 직원마다 다른 차림
const AGENT_LOOKS: Record<string, Look> = {
  mail: { ...LOOKS.eng_qa, hair: "#3f69bd", torso: "#7e9cc6", sleeve: "#7e9cc6" },
  collector: { ...LOOKS.eng_qa, hairStyle: "short", torso: "#4f78b8", sleeve: "#4f78b8", headset: true, glasses: false },
  analyst: LOOKS.marketing,
  planner: { ...LOOKS.eng_qa, glasses: false, torso: "#e8edf6", sleeve: "#e8edf6", collar: "#7fa6dd" },
  cartographer: { ...LOOKS.marketing, hair: "#5d3f33", hairStyle: "bob", torso: "#8fbfa3", sleeve: "#8fbfa3", headband: undefined },
  engineer: LOOKS.eng_qa,
  modeler: { ...LOOKS.marketing, hair: "#f0a095", torso: "#efe3cc", sleeve: "#efe3cc", headband: "#ffffff" },
  persona: { ...LOOKS.marketing, hair: "#d98d58", hairStyle: "long", torso: "#f0a9b8", sleeve: "#f0a9b8", collar: "#ffffff", bottom: "#5d6b8f", headband: undefined },
  fortune: { hair: "#a78acb", hairStyle: "bun", torso: "#8fbf9f", sleeve: "#8fbf9f", collar: "#f3ecdf", bottom: "#d8c3a0", skirt: false, socks: "#d8c3a0", shoes: "#8a5a35", lanyard: "#5b8fd8" },
  claude_code: { ...suit("#8a5a3c", "short", "#c9774f", "#a95d3a", "#f7e3d6"), bottom: "#3d3a40", socks: "#3d3a40", glasses: true },
  claude_duet: { ...suit("#b9bec8", "curly", "#626b7c", "#4d5565", "#e8ecf4"), brow: "#8b909c" },
  codex: { ...suit("#5a4034", "messy", "#2f3f68", "#22305a", "#9db7e8"), headset: true },
  gemini: { ...suit("#4a352d", "bob", "#34507f", "#263c66", "#b9a4f4"), headband: "#8aa9ff" },
  muse: { ...suit("#6b4a3b", "long", "#a7adba", "#868d9c", "#f2a7c3"), clip: "#f2a7c3" },
  pickle_adotall: { hair: "#7cc653", hairStyle: "hood", torso: "#7cc653", sleeve: "#7cc653", collar: "#e3f7d2", bottom: "#5da33a", skirt: false, socks: "#5da33a", shoes: "#4c8a2f", brow: "#4c8a2f" },
  titanic_manager: { ...suit("#a98bd0", "bob", "#e7a9c4", "#cf86a8", "#ffffff"), bottom: "#4a4f6b", socks: "#4a4f6b" },
  persona_manager: suit("#5d3f33", "short", "#33466f", "#24345a", "#c04a5a"),
};

export const lookOf = (agent: Agent): Look => AGENT_LOOKS[agent.id] ?? LOOKS[agent.sprite];

const SKIN = "#fbe0cf";
export const HIP_Y = 0.3;

function Std({ color, roughness = 0.7 }: { color: string; roughness?: number }) {
  return <meshStandardMaterial color={color} roughness={roughness} />;
}

export type Rig = {
  body: THREE.Group | null;
  head: THREE.Group | null;
  hips: (THREE.Group | null)[];
  knees: (THREE.Group | null)[];
  arms: (THREE.Group | null)[];
};

function Hair({ look }: { look: Look }) {
  const { hair, hairStyle } = look;
  return (
    <group position={[0, 0.3, 0]}>
      <mesh geometry={hairGeometry(hairStyle)} scale={[1.02, 1, 1.02]}>
        <meshStandardMaterial color={hair} roughness={0.5} side={THREE.DoubleSide} />
      </mesh>
      {hairStyle === "bun" && (
        <mesh position={[0, 0.36, -0.08]} scale={[1, 0.85, 1]}>
          <sphereGeometry args={[0.15, 20, 16]} />
          <Std color={hair} roughness={0.5} />
        </mesh>
      )}
      {/* 후드 귀 */}
      {hairStyle === "hood" &&
        [-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.17, 0.3, 0.04]}>
            <sphereGeometry args={[0.085, 18, 14]} />
            <Std color={hair} />
          </mesh>
        ))}
      {look.headband && (
        <mesh rotation={[-0.3, 0, 0]}>
          <torusGeometry args={[0.345, 0.026, 8, 32, Math.PI]} />
          <Std color={look.headband} roughness={0.5} />
        </mesh>
      )}
      {look.clip && (
        <mesh position={[-0.19, 0.15, 0.27]} rotation={[0, -0.5, 0.5]}>
          <boxGeometry args={[0.1, 0.028, 0.02]} />
          <meshStandardMaterial color={look.clip} metalness={0.5} roughness={0.3} />
        </mesh>
      )}
      {look.headset && (
        <>
          <mesh rotation={[-0.1, 0, 0]}>
            <torusGeometry args={[0.365, 0.018, 8, 36, Math.PI]} />
            <Std color="#262b38" roughness={0.4} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.345, -0.03, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.075, 0.075, 0.06, 20]} />
              <Std color="#262b38" roughness={0.4} />
            </mesh>
          ))}
          <mesh position={[0.24, -0.17, 0.2]} rotation={[0.5, 0.9, 0.35]}>
            <capsuleGeometry args={[0.012, 0.16, 4, 8]} />
            <Std color="#262b38" />
          </mesh>
        </>
      )}
    </group>
  );
}

function Face({ look }: { look: Look }) {
  return (
    <group position={[0, 0.3, 0]}>
      <mesh>
        <sphereGeometry args={[0.29, 32, 24]} />
        <Std color={SKIN} roughness={0.6} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          {/* 큰 눈 + 하이라이트 */}
          <mesh position={[side * 0.105, -0.01, 0.258]} scale={[0.8, 1.15, 0.45]}>
            <sphereGeometry args={[0.062, 16, 12]} />
            <meshStandardMaterial color="#2a2324" roughness={0.25} />
          </mesh>
          <mesh position={[side * 0.105 + 0.018, 0.015, 0.285]}>
            <sphereGeometry args={[0.016, 8, 6]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          {/* 눈썹 */}
          <mesh position={[side * 0.108, 0.088, 0.262]} rotation={[0, 0, Math.PI / 2 - side * 0.14]}>
            <capsuleGeometry args={[0.009, 0.05, 4, 8]} />
            <Std color={look.brow ?? look.hair} />
          </mesh>
          {/* 볼터치 */}
          <mesh position={[side * 0.17, -0.1, 0.22]} scale={[1, 0.55, 0.35]}>
            <sphereGeometry args={[0.05, 12, 8]} />
            <meshStandardMaterial color="#f7a3a8" roughness={0.9} transparent opacity={0.75} />
          </mesh>
          {/* 귀 */}
          <mesh position={[side * 0.285, -0.02, 0]} scale={[0.5, 0.9, 0.7]}>
            <sphereGeometry args={[0.06, 10, 8]} />
            <Std color={SKIN} />
          </mesh>
          {look.glasses && (
            <mesh position={[side * 0.105, -0.01, 0.29]}>
              <torusGeometry args={[0.08, 0.012, 8, 24]} />
              <meshStandardMaterial color="#2b2b30" roughness={0.4} />
            </mesh>
          )}
        </group>
      ))}
      {look.glasses && (
        <mesh position={[0, -0.02, 0.3]}>
          <boxGeometry args={[0.06, 0.012, 0.012]} />
          <meshStandardMaterial color="#2b2b30" />
        </mesh>
      )}
      {/* 웃는 입 */}
      <mesh position={[0, -0.12, 0.262]} rotation={[0.25, 0, Math.PI]}>
        <torusGeometry args={[0.035, 0.008, 6, 14, Math.PI]} />
        <meshStandardMaterial color="#9b4a4a" />
      </mesh>
    </group>
  );
}

type PartKey = "body" | "head" | "hips" | "knees" | "arms";
export type SetPart = (key: PartKey, index?: number) => (group: THREE.Group | null) => void;

// setPart로 관절 그룹(몸통·머리·엉덩이·무릎·팔)을 부모의 리그에 등록한다. 애니메이션은 Agent3D의 useFrame이 돌린다.
export function CharacterModel({ look, setPart }: { look: Look; setPart: SetPart }) {
  return (
    <group ref={setPart("body")}>
      {/* 다리: 엉덩이(허벅지) → 무릎(종아리·신발) 두 마디 */}
      {[-1, 1].map((side, index) => (
        <group key={side} ref={setPart("hips", index)} position={[side * 0.075, HIP_Y, 0]}>
          <mesh position={[0, -0.075, 0]}>
            <capsuleGeometry args={[0.058, 0.08, 4, 10]} />
            <Std color={look.skirt ? SKIN : look.bottom} />
          </mesh>
          <group ref={setPart("knees", index)} position={[0, -0.15, 0]}>
            <mesh position={[0, -0.055, 0]}>
              <capsuleGeometry args={[0.052, 0.06, 4, 10]} />
              <Std color={look.socks} />
            </mesh>
            <mesh position={[0, -0.125, 0.035]} scale={[1, 0.6, 1.45]}>
              <sphereGeometry args={[0.065, 14, 10]} />
              <Std color={look.shoes} roughness={0.45} />
            </mesh>
          </group>
        </group>
      ))}
      {/* 치마 또는 바지 허리 */}
      {look.skirt ? (
        <mesh position={[0, 0.29, 0]}>
          <cylinderGeometry args={[0.135, 0.2, 0.17, 20]} />
          <Std color={look.bottom} />
        </mesh>
      ) : (
        <mesh position={[0, 0.32, 0]} scale={[1, 0.7, 0.85]}>
          <sphereGeometry args={[0.15, 18, 12]} />
          <Std color={look.bottom} />
        </mesh>
      )}
      {/* 몸통과 셔츠 깃 */}
      <mesh position={[0, 0.46, 0]} scale={[1, 1, 0.82]}>
        <capsuleGeometry args={[0.15, 0.12, 8, 18]} />
        <Std color={look.torso} />
      </mesh>
      <mesh position={[0, 0.55, 0.1]} rotation={[0.35, 0, Math.PI / 4]} scale={[1, 1, 0.4]}>
        <boxGeometry args={[0.11, 0.11, 0.08]} />
        <Std color={look.collar} />
      </mesh>
      {look.lanyard && (
        <>
          <mesh position={[0, 0.56, 0.02]} rotation={[1.25, 0, 0]}>
            <torusGeometry args={[0.13, 0.009, 6, 24, Math.PI]} />
            <Std color={look.lanyard} />
          </mesh>
          <mesh position={[0, 0.43, 0.135]}>
            <boxGeometry args={[0.08, 0.1, 0.012]} />
            <Std color="#ffffff" roughness={0.4} />
          </mesh>
        </>
      )}
      {/* 정장 깃과 넥타이 */}
      {look.suit !== undefined && (
        <>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.052, 0.5, 0.122]} rotation={[-0.22, side * 0.3, side * 0.32]}>
              <boxGeometry args={[0.05, 0.16, 0.022]} />
              <Std color={look.suit ?? look.torso} />
            </mesh>
          ))}
          <mesh position={[0, 0.5, 0.13]} rotation={[-0.2, 0, 0]}>
            <boxGeometry args={[0.03, 0.14, 0.014]} />
            <Std color={look.tie ?? look.collar} />
          </mesh>
        </>
      )}
      {/* 팔: 어깨에서 돈다 */}
      {[-1, 1].map((side, index) => (
        <group key={side} ref={setPart("arms", index)} position={[side * 0.19, 0.57, 0]}>
          <mesh position={[0, -0.1, 0]}>
            <capsuleGeometry args={[0.048, 0.13, 4, 10]} />
            <Std color={look.sleeve} />
          </mesh>
          <mesh position={[0, -0.2, 0]}>
            <sphereGeometry args={[0.046, 12, 10]} />
            <Std color={SKIN} />
          </mesh>
        </group>
      ))}
      {/* 머리 */}
      <group ref={setPart("head")} position={[0, 0.62, 0]}>
        <Face look={look} />
        <Hair look={look} />
      </group>
    </group>
  );
}
