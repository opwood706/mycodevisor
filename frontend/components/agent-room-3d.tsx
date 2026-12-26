"use client";

import { ChairTarget, type BakedRoomFiles } from "@/components/baked-room";
import { MeetingAgent } from "@/components/office-3d";
import { NameTag, RoomCanvas } from "@/components/room-canvas";
import { occupantTitle, type Occupant } from "@/lib/agent-room-layout";
import type { Point, Seat } from "@/lib/meeting-layout";
import { getMeetingPoses } from "@/lib/meeting-motion";

const ROOM_FILES: BakedRoomFiles = {
  model: "/office/room-2.glb",
  lightMap: "/office/room-2-light.webp",
  figures: [
    { src: "/office/fox-greeting.webp", ratio: 0.79, height: 1.35, at: { x: 1.05, y: 8.75, z: 0.16 } },
    { src: "/office/fox-success.webp", ratio: 0.77, height: 0.62, at: { x: 10.6, y: 0.32, z: 0.78 } },
  ],
};

export function AgentRoom3D({ flat, occupants, freeSeats, onSit, onMove }: { flat: boolean; occupants: Occupant[]; freeSeats: Seat[]; onSit: (seat: Seat) => void; onMove: (point: Point) => void }) {
  return (
    <RoomCanvas flat={flat} room={ROOM_FILES} onMove={onMove}>
      {freeSeats.map((seat) => (
        <ChairTarget key={seat.id} x={seat.x} y={seat.y} onSelect={() => onSit(seat)} onSit={() => onSit(seat)} />
      ))}
      {/* 제1회의실 직원과 같은 캐릭터와 움직임을 쓴다. */}
      {occupants.map((occupant) => (
        <MeetingAgent key={occupant.agent.id} agent={occupant.agent} getPose={() => getMeetingPoses()[occupant.agent.id] ?? null}>
          <NameTag text={occupantTitle(occupant)} highlighted={occupant.member?.is_me ?? false} />
        </MeetingAgent>
      ))}
    </RoomCanvas>
  );
}
