"use client";

import { useMemo } from "react";
import type { BakedRoomFiles } from "@/components/baked-room";
import { MeetingAgent } from "@/components/office-3d";
import { NameTag, RoomCanvas } from "@/components/room-canvas";
import { occupantTitle, type Occupant } from "@/lib/agent-room-layout";
import type { MeetingPose } from "@/lib/meeting-motion";

const ROOM_FILES: BakedRoomFiles = {
  model: "/office/room-2.glb",
  lightMap: "/office/room-2-light.webp",
  figures: [
    { src: "/office/fox-greeting.webp", ratio: 0.79, height: 1.35, at: { x: 1.05, y: 8.75, z: 0.16 } },
    { src: "/office/fox-success.webp", ratio: 0.77, height: 0.62, at: { x: 10.6, y: 0.32, z: 0.78 } },
  ],
};

// 자기 자리에 앉아 있는 직원. 제1회의실 직원과 같은 캐릭터와 앉는 자세를 쓴다.
function SeatedAgent({ occupant }: { occupant: Occupant }) {
  const { agent, seat, member } = occupant;
  const pose = useMemo<MeetingPose>(() => ({ position: { x: seat.x, y: seat.y }, heading: seat.facing, moving: false, seated: true }), [seat]);
  return (
    <MeetingAgent agent={agent} getPose={() => pose}>
      <NameTag text={occupantTitle(occupant)} highlighted={member?.is_me ?? false} />
    </MeetingAgent>
  );
}

export function AgentRoom3D({ flat, occupants }: { flat: boolean; occupants: Occupant[] }) {
  return (
    <RoomCanvas flat={flat} room={ROOM_FILES}>
      {occupants.map((occupant) => (
        <SeatedAgent key={occupant.agent.id} occupant={occupant} />
      ))}
    </RoomCanvas>
  );
}
