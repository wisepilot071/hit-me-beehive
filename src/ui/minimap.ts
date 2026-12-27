import { EDGE, TOWERS } from "../data/town";
import { BOLT } from "../rules/bolts";
import type { Night } from "../rules/night";
import { el } from "./dom";

const SIZE = 210, REACH = 62;

/** A round map that turns with the camera: streets, houses, rivals, bikes, rockets in the streets and the way to the tower. */
export class MiniMap {
  readonly root = el("div", { class: "mini" });
  private readonly canvas = el("canvas", { width: SIZE * 2, height: SIZE * 2, "aria-hidden": "true" });
  private readonly pen = this.canvas.getContext("2d")!;
  private readonly plan: HTMLCanvasElement;
  private since = 0;

  constructor(night: Night, private readonly colors: readonly string[]) {
    this.root.append(this.canvas);
    // The streets are painted once.
    const plan = el("canvas", { width: 840, height: 840 }), pen = plan.getContext("2d")!, scale = 4;
    pen.fillStyle = "#24356B"; pen.fillRect(0, 0, 840, 840); pen.scale(scale, scale); pen.translate(105, 105);
    pen.fillStyle = "#4A5FA8"; pen.fillRect(EDGE.west, EDGE.north, EDGE.east - EDGE.west, EDGE.south - EDGE.north);
    for (const block of night.map.blocks) { pen.fillStyle = { homes: "#3E8F6B", park: "#4FB06C" }[block.kind as "homes"] ?? "#35488C"; pen.fillRect(block.x0, block.z0, block.x1 - block.x0, block.z1 - block.z0); }
    pen.fillStyle = "#1C2A5C"; for (const house of night.map.houses) pen.fillRect(house.x - house.halfX, house.z - house.halfZ, house.halfX * 2, house.halfZ * 2);
    this.plan = plan;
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
