import { SCREEN } from "@/lib/meeting-layout";
import { MEETING_ROOM_NAME, SKILL_TRACKS, agentById, agentTitle, type Agent } from "@/lib/office-layout";

// 대형 스크린에 비추는 화면. 캔버스에 한 번 그려 3D는 텍스처로, 2D는 이미지로 쓴다.

export const SLIDE_COUNT = 2;
const WIDTH = 1280;
// 3D에서 높이 1칸은 0.75라서 그 비율로 그려야 글자가 눌리지 않는다.
const HEIGHT = Math.round((WIDTH * (SCREEN.z2 - SCREEN.z1) * 0.75) / (SCREEN.to - SCREEN.from));
const FONT = "'Pretendard', 'Noto Sans KR', 'Malgun Gothic', sans-serif";

function fitText(context: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, weight: number, color: string, maxWidth: number) {
  context.font = `${weight} ${size}px ${FONT}`;
  context.fillStyle = color;
  context.fillText(text, x, y, maxWidth);
}

function drawWelcome(context: CanvasRenderingContext2D, names: string[]) {
  context.textAlign = "center";
  const today = new Date().toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "long" });
  fitText(context, today, WIDTH / 2, 190, 40, 500, "#a5d8f7", WIDTH - 200);
  fitText(context, MEETING_ROOM_NAME, WIDTH / 2, 320, 116, 800, "#ffffff", WIDTH - 200);
  context.fillStyle = "#38bdf8";
  context.fillRect(WIDTH / 2 - 70, 400, 140, 8);
  fitText(context, names.length > 0 ? `참석자 ${names.length}명` : "참석자를 기다리는 중", WIDTH / 2, 480, 44, 700, "#e0f2fe", WIDTH - 200);
  fitText(context, names.join("  ·  "), WIDTH / 2, 550, 36, 500, "#bae6fd", WIDTH - 200);
}

// 업무가 이어지는 순서(SKILL_TRACKS)를 흐름도로 그린다.
function drawWorkflow(context: CanvasRenderingContext2D, agents: Agent[]) {
  context.textAlign = "left";
  fitText(context, "업무 흐름", 90, 120, 64, 800, "#ffffff", WIDTH - 200);
  SKILL_TRACKS.forEach((track, row) => {
    const y = 250 + row * 230;
    context.textAlign = "left";
    fitText(context, track.title, 90, y - 40, 34, 700, "#7dd3fc", 500);
    const steps = track.agentIds.map((id) => agentById(agents, id)).filter((agent) => agent !== undefined);
    steps.forEach((agent, i) => {
      const x = 90 + i * 285;
      context.fillStyle = "rgba(56, 189, 248, 0.2)";
      context.strokeStyle = "#7dd3fc";
      context.lineWidth = 4;
      context.beginPath();
      context.roundRect(x, y, 235, 110, 20);
      context.fill();
      context.stroke();
      context.textAlign = "center";
      fitText(context, agentTitle(agent), x + 117, y + 57, 32, 700, "#ffffff", 210);
      if (i === 0) return;
      context.fillStyle = "#7dd3fc";
      context.beginPath();
      context.moveTo(x - 38, y + 40);
      context.lineTo(x - 12, y + 55);
      context.lineTo(x - 38, y + 70);
      context.fill();
    });
  });
}

export function drawSlide(slide: number, names: string[], agents: Agent[]): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  const background = context.createLinearGradient(0, 0, WIDTH, HEIGHT);
  background.addColorStop(0, "#0f3a63");
  background.addColorStop(1, "#1d6fa5");
  context.fillStyle = background;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.textBaseline = "middle";
  if (slide === 0) drawWelcome(context, names);
  else drawWorkflow(context, agents);
  // 렌즈 중심이 밝고 가장자리가 어두운 투사광
  const light = context.createRadialGradient(WIDTH / 2, HEIGHT / 2, 100, WIDTH / 2, HEIGHT / 2, WIDTH * 0.62);
  light.addColorStop(0, "rgba(255, 255, 255, 0.16)");
  light.addColorStop(0.6, "rgba(255, 255, 255, 0.03)");
  light.addColorStop(1, "rgba(0, 10, 25, 0.4)");
  context.fillStyle = light;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  return canvas;
}
