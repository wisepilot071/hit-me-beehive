import { EDGE, TOWERS } from "../data/town";
import { BOLT } from "../rules/bolts";
import { distance, type Spot } from "../rules/geometry";
import type { Night } from "../rules/night";
import { el } from "./dom";

const SIZE = 210, REACH = 62;

/** The streets from above, painted once. */
function paintPlan(map: Night["map"]): HTMLCanvasElement {
  const plan = el("canvas", { width: 840, height: 840 }), pen = plan.getContext("2d")!, scale = 4;
  pen.fillStyle = "#24356B"; pen.fillRect(0, 0, 840, 840); pen.scale(scale, scale); pen.translate(105, 105);
  pen.fillStyle = "#4A5FA8"; pen.fillRect(EDGE.west, EDGE.north, EDGE.east - EDGE.west, EDGE.south - EDGE.north);
  for (const block of map.blocks) { pen.fillStyle = { homes: "#3E8F6B", park: "#4FB06C" }[block.kind as "homes"] ?? "#35488C"; pen.fillRect(block.x0, block.z0, block.x1 - block.x0, block.z1 - block.z0); }
  pen.fillStyle = "#1C2A5C"; for (const house of map.houses) pen.fillRect(house.x - house.halfX, house.z - house.halfZ, house.halfX * 2, house.halfZ * 2);
  return plan;
}

/** A dotted line through the streets, from the player to a tower. */
function drawWay(pen: CanvasRenderingContext2D, from: Spot, way: readonly Spot[], color: string, wide: number): void {
  pen.save(); pen.lineCap = "round"; pen.lineJoin = "round";
  for (const [tone, width] of [["#0E1440", wide * 1.9], [color, wide]] as const) { pen.strokeStyle = tone; pen.lineWidth = width; pen.setLineDash(tone === color ? [wide * 1.6, wide * 1.9] : []); pen.beginPath(); pen.moveTo(from.x, from.z); for (const spot of way) pen.lineTo(spot.x, spot.z); pen.stroke(); }
  pen.restore();
}

/** The way without its first corner, if that corner lies behind the player. */
function wayTo(night: Night, goal: Spot): Spot[] {
  const way = night.map.route(night.player, goal);
  if (way.length > 1 && distance(night.player, way[1]!) < distance(way[0]!, way[1]!)) way.shift();
  return way;
}

/** The whole town with all levels, and the way to the next one. */
export function townMapPicture(night: Night, next: number): HTMLCanvasElement {
  const canvas = el("canvas", { class: "town-map", width: 420, height: 420, "aria-hidden": "true" }), pen = canvas.getContext("2d")!, { player, map } = night, goal = map.plazas[next]!;
  pen.scale(2, 2); pen.translate(105, 105); pen.drawImage(paintPlan(map), -105, -105, 210, 210);
  drawWay(pen, player, wayTo(night, goal), "#FFFFFF", 3);
  TOWERS.forEach((tower, index) => {
    const at = map.plazas[index]!, big = index === next; pen.globalAlpha = index > next ? 0.6 : 1; pen.fillStyle = index < next ? "#8FA0D0" : tower.color; pen.strokeStyle = big ? "#FFFFFF" : "#0E1440"; pen.lineWidth = big ? 2.4 : 1.2;
    pen.beginPath(); pen.arc(at.x, at.z, big ? 11 : 7.5, 0, 7); pen.fill(); pen.stroke(); pen.fillStyle = "#0B1030"; pen.font = `${big ? 14 : 10}px "Dela Gothic One"`; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.fillText(String(index + 1), at.x, at.z + 0.6);
  });
  pen.globalAlpha = 1; pen.fillStyle = "#FFD04A"; pen.strokeStyle = "#0E1440"; pen.lineWidth = 1.6; pen.beginPath(); pen.arc(player.x, player.z, 5, 0, 7); pen.fill(); pen.stroke();
  return canvas;
}

/** A round map that turns with the camera: streets, houses, rivals, bikes, rockets in the streets and the way to the tower. */
export class MiniMap {
  readonly root = el("div", { class: "mini" });
  private readonly canvas = el("canvas", { width: SIZE * 2, height: SIZE * 2, "aria-hidden": "true" });
  private readonly pen = this.canvas.getContext("2d")!;
  private readonly plan: HTMLCanvasElement;
  private since = 0;
  private way: Spot[] = [];
  private planned = 9;

  constructor(night: Night, private readonly colors: readonly string[]) {
    this.root.append(this.canvas);
    this.plan = paintPlan(night.map);
  }

  update(night: Night, yaw: number, dt: number): void {
    this.since += dt;
    if (this.since < 0.05) return;
    this.since = 0;
    const { pen } = this, { player, plaza } = night, middle = SIZE, scale = (SIZE - 8) / REACH;
    pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, SIZE * 2, SIZE * 2);
    pen.save(); pen.beginPath(); pen.arc(middle, middle, SIZE - 6, 0, 7); pen.clip();
    pen.translate(middle, middle); pen.rotate(yaw); pen.scale(scale, scale); pen.translate(-player.x, -player.z);
    pen.fillStyle = "#24356B"; pen.fillRect(player.x - 99, player.z - 99, 198, 198);
    pen.drawImage(this.plan, -105, -105, 210, 210);
    this.planned += 0.05;
    if (night.phase !== "race" || distance(player, plaza) < plaza.reach) this.way = [];
    else if (this.planned > 0.4) { this.planned = 0; this.way = wayTo(night, plaza); }
    if (this.way.length > 0) drawWay(pen, player, this.way, night.def.color, 2.6);
    TOWERS.forEach((tower, index) => { const at = night.map.plazas[index]!.tower; pen.fillStyle = index < night.tower ? "#8FA0D0" : tower.color; pen.globalAlpha = index === night.tower ? 1 : 0.55; pen.beginPath(); pen.arc(at.x, at.z, index === night.tower ? 4.4 : 2.6, 0, 7); pen.fill(); });
    pen.globalAlpha = 1;
    pen.fillStyle = "#FFFFFF"; for (const bike of night.bikes) if (bike.rider < 0) { pen.fillRect(bike.x - 0.9, bike.z - 0.9, 1.8, 1.8); }
    for (const bolt of night.bolts.list) if (bolt.kind === BOLT.roamer) { pen.fillStyle = "#FFFFFF"; pen.beginPath(); pen.arc(bolt.x, bolt.z, 2.6, 0, 7); pen.fill(); pen.strokeStyle = bolt.color; pen.lineWidth = 1.4; pen.stroke(); }
    if (night.devil) { pen.fillStyle = "#12102A"; pen.strokeStyle = night.def.color; pen.lineWidth = 1.6; pen.beginPath(); pen.arc(night.devil.x, night.devil.z, 3.4, 0, 7); pen.fill(); pen.stroke(); }
    night.runners.forEach((runner, index) => { if (index === 0) return; pen.fillStyle = this.colors[index]!; pen.strokeStyle = "#0E1440"; pen.lineWidth = 0.7; pen.beginPath(); pen.arc(runner.x, runner.z, 2.1, 0, 7); pen.fill(); pen.stroke(); });
    pen.restore();
    // The tower that calls, held at the rim when it is far away.
    const dx = plaza.x - player.x, dz = plaza.z - player.z, far = Math.hypot(dx, dz), turn = Math.atan2(dx, -dz) + yaw;
    if (far > REACH - 4) { pen.save(); pen.translate(middle, middle); pen.rotate(turn); pen.fillStyle = night.def.color; pen.strokeStyle = "#0E1440"; pen.lineWidth = 5; pen.beginPath(); pen.moveTo(0, -SIZE + 8); pen.lineTo(19, -SIZE + 46); pen.lineTo(-19, -SIZE + 46); pen.closePath(); pen.stroke(); pen.fill(); pen.restore(); }
    pen.save(); pen.translate(middle, middle); pen.rotate(yaw - player.yaw); pen.fillStyle = "#FFFFFF"; pen.strokeStyle = "#0E1440"; pen.lineWidth = 4; pen.beginPath(); pen.moveTo(0, -17); pen.lineTo(12, 13); pen.lineTo(0, 6); pen.lineTo(-12, 13); pen.closePath(); pen.stroke(); pen.fill(); pen.restore();
    pen.strokeStyle = "#F4F7FF"; pen.lineWidth = 7; pen.beginPath(); pen.arc(middle, middle, SIZE - 6, 0, 7); pen.stroke();
  }
}
