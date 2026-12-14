import {
  type TimelineStageRuntime,
  getClusterRockPosition,
  getWatcherPosition,
} from './timelineLevelMechanics'
import type { TimelineProjectedWorld } from './timelineSceneRenderer'
import type { TimelineShipState } from './timelineShipFlight'
import {
  TIMELINE_BRANCH_COLORS,
  TIMELINE_REALMS,
  type TimelineSpacetimeGraph,
} from './timelineSpacetimeGraph'
import type { TimelineChrBank } from './timelineStarChr'
import type { Vec3 } from './timelineTemporalEffects'

export function shouldRenderStageNode(
  runtime: TimelineStageRuntime,
  ship: TimelineShipState,
  nodeIndex: number,
  isMapMode: boolean,
): { visible: boolean; alphaMultiplier: number } {
  if (isMapMode) return { visible: true, alphaMultiplier: 1 }
  if (ship.currentRealmId === 'primordial-seam') {
    const revealed = runtime.revealedNodes.has(nodeIndex)
    return { visible: true, alphaMultiplier: revealed ? 1 : 0.56 }
  }
  if (ship.currentRealmId === 'terminal-void') {
    return {
      visible: true,
      alphaMultiplier: Math.max(0.6, runtime.sonarVisibility),
    }
  }
  return { visible: true, alphaMultiplier: 1 }
}

function paintCorridorFilamentAndShards(
  ctx: CanvasRenderingContext2D,
  chrBank: TimelineChrBank,
  runtime: TimelineStageRuntime,
  graph: TimelineSpacetimeGraph,
  ship: TimelineShipState,
  stageWidth: number,
  stageHeight: number,
  animationTime: number,
  projectWorld: (pt: Vec3, parallax?: number) => TimelineProjectedWorld,
) {
  const realmId = ship.currentRealmId
  const corridor = graph.corridorNodesByRealm[realmId] ?? []
  const forwardPortal = graph.portals.find(
    p => p.fromRealmId === realmId && p.isForward,
  )
  const accent = TIMELINE_BRANCH_COLORS[TIMELINE_REALMS[realmId].branchId]

  type CorridorPoint = {
    world: Vec3
    tuned: boolean
    isGate: boolean
  }
  const points: CorridorPoint[] = corridor
    .map(idx => graph.nodes[idx])
    .filter((n): n is NonNullable<typeof n> => Boolean(n))
    .map(n => ({
      world: n.worldPos,
      tuned: runtime.tunedNodes.has(n.index),
      isGate: false,
    }))
  if (forwardPortal) {
    points.push({
      world: forwardPortal.pos,
      tuned: runtime.gateCharge >= 1,
      isGate: true,
    })
  }

  // 1. Continuous curved starlight corridor guiding the player chronologically from signal → signal → Warp Gate
  let activeSegIndex = points.findIndex(p => !p.tuned)
  if (activeSegIndex < 0) activeSegIndex = Math.max(0, points.length - 1)

  for (let i = 0; i < points.length - 1; i++) {
    const a = projectWorld(points[i].world, 1)
    const b = projectWorld(points[i + 1].world, 1)
    if (!a.visible || !b.visible) continue
    if (
      Math.max(a.x, b.x) < -180 ||
      Math.min(a.x, b.x) > stageWidth + 180 ||
      Math.max(a.y, b.y) < -180 ||
      Math.min(a.y, b.y) > stageHeight + 180
    ) {
      continue
    }

    const dx = b.x - a.x
    const dy = b.y - a.y
    const dist = Math.hypot(dx, dy)
    if (dist < 4) continue
    const nx = -dy / dist
    const ny = dx / dist
    const arch = Math.min(90, dist * 0.14) * (i % 2 === 0 ? 1 : -1)
    const ctrlX = (a.x + b.x) * 0.5 + nx * arch
    const ctrlY = (a.y + b.y) * 0.5 + ny * arch

    const isLit = points[i].tuned && points[i + 1].tuned
    const isNextLeg = i + 1 === activeSegIndex || (points[i].tuned && !points[i + 1].tuned)
    const isGateLeg = points[i + 1].isGate

    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = isGateLeg
      ? forwardPortal?.color ?? '#e879f9'
      : isLit
        ? '#fef08a'
        : accent
    ctx.lineWidth = isLit ? 2.2 : isNextLeg ? 2 : 1.25
    ctx.globalAlpha = isLit ? 0.42 : isNextLeg ? 0.52 : 0.2
    ctx.setLineDash(isLit ? [] : [8, 8])
    if (!isLit) {
      ctx.lineDashOffset = -animationTime * (isNextLeg ? 34 : 16)
    }
    ctx.beginPath()
    ctx.moveTo(Math.round(a.x), Math.round(a.y))
    ctx.quadraticCurveTo(
      Math.round(ctrlX),
      Math.round(ctrlY),
      Math.round(b.x),
      Math.round(b.y),
    )
    ctx.stroke()

    // Flowing starlight motes streaming along the active/next segment to draw the eye forward
    if (isNextLeg || isLit) {
      ctx.setLineDash([])
      ctx.fillStyle = isGateLeg ? '#f0abfc' : '#fef08a'
      ctx.globalAlpha = isNextLeg ? 0.85 : 0.48
      const moteCount = isNextLeg ? 3 : 1
      for (let m = 0; m < moteCount; m++) {
        const t = (animationTime * 0.36 + m / moteCount + i * 0.17) % 1
        const omt = 1 - t
        const mx = omt * omt * a.x + 2 * omt * t * ctrlX + t * t * b.x
        const my = omt * omt * a.y + 2 * omt * t * ctrlY + t * t * b.y
        ctx.beginPath()
        ctx.arc(Math.round(mx), Math.round(my), isNextLeg ? 2.5 : 1.8, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.restore()
  }

  // 2. Collectible Slipstream Shards along the corridor curves
  for (const shard of runtime.corridorShards) {
    if (shard.collected) continue
    const pt = projectWorld([shard.x, shard.y, 0], 1)
    if (
      !pt.visible ||
      pt.x < -40 ||
      pt.x > stageWidth + 40 ||
      pt.y < -40 ||
      pt.y > stageHeight + 40
    ) {
      continue
    }
    const pulse = 1 + Math.sin(animationTime * 4.5 + shard.phase) * 0.18
    const r = Math.max(5, Math.min(12, 9 * pt.pixelsPerUnit)) * pulse

    ctx.save()
    ctx.translate(Math.round(pt.x), Math.round(pt.y))
    ctx.globalCompositeOperation = 'lighter'

    // Soft halo ring
    ctx.strokeStyle = shard.color
    ctx.lineWidth = 1.2
    ctx.globalAlpha = 0.42
    ctx.beginPath()
    ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2)
    ctx.stroke()

    // Before the first stars, the slipstream carries beads of emulsion.
    if (realmId === 'primordial-seam') {
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      if (chrBank.drawAnimatedSprite(ctx, 'primordial-goo', r * 3.2, animationTime, shard.phase, { allowGlitch: false })) {
        ctx.restore()
        continue
      }
      ctx.globalCompositeOperation = 'lighter'
    }

    // Crisp rotating diamond shard
    ctx.rotate(animationTime * 1.8 + shard.phase)
    ctx.fillStyle = shard.color
    ctx.globalAlpha = 0.92
    ctx.beginPath()
    ctx.moveTo(0, -r)
    ctx.lineTo(r * 0.72, 0)
    ctx.lineTo(0, r)
    ctx.lineTo(-r * 0.72, 0)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = '#ffffff'
    ctx.globalAlpha = 0.95
    ctx.fillRect(-1.5, -1.5, 3, 3)
    ctx.restore()
  }

  // 3. Shard collection spark bursts
  for (const burst of runtime.shardBursts) {
    const pt = projectWorld([burst.x, burst.y, 0], 1)
    if (!pt.visible) continue
    const progress = Math.min(1, burst.age / 0.65)
    const r = (14 + progress * 46) * Math.max(0.7, pt.pixelsPerUnit)
    ctx.save()
    ctx.translate(Math.round(pt.x), Math.round(pt.y))
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = burst.color
    ctx.lineWidth = 2 * (1 - progress)
    ctx.globalAlpha = (1 - progress) * 0.9
    ctx.beginPath()
    ctx.arc(0, 0, Math.round(r), 0, Math.PI * 2)
    ctx.stroke()
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + progress * 0.6
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45)
      ctx.lineTo(Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25)
      ctx.stroke()
    }
    ctx.restore()
  }

  // 4. Signal Tuning Lock-On Beam & Expanding Harmonic Capture Ring
  if (runtime.tuneBeamTimer > 0 && runtime.lastTunedNodeIndex !== null) {
    const tunedNode = graph.nodes[runtime.lastTunedNodeIndex]
    const fade = Math.min(1, runtime.tuneBeamTimer / 0.55)
    const ringPt = projectWorld(
      [runtime.tuneRingOrigin[0], runtime.tuneRingOrigin[1], 0],
      1,
    )
    if (ringPt.visible) {
      const ringR = runtime.tuneRingRadius * ringPt.pixelsPerUnit
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.strokeStyle = '#fef08a'
      ctx.lineWidth = 2.2
      ctx.globalAlpha = fade * 0.85
      ctx.beginPath()
      ctx.arc(
        Math.round(ringPt.x),
        Math.round(ringPt.y),
        Math.round(ringR),
        0,
        Math.PI * 2,
      )
      ctx.stroke()
      ctx.restore()
    }
    if (tunedNode && tunedNode.realmId === realmId) {
      const targetPt = projectWorld(tunedNode.worldPos, 1)
      if (targetPt.visible) {
        const cx = Math.round(stageWidth * 0.5)
        const cy = Math.round(stageHeight * 0.5)
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.strokeStyle = '#67e8f9'
        ctx.lineWidth = 2.4
        ctx.globalAlpha = fade * 0.85
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(Math.round(targetPt.x), Math.round(targetPt.y))
        ctx.stroke()
        ctx.strokeStyle = '#fef08a'
        ctx.lineWidth = 1
        ctx.globalAlpha = fade * 0.95
        ctx.stroke()
        ctx.restore()
      }
    }
  }
}

function paintAdventureEncounters(
  ctx: CanvasRenderingContext2D,
  chrBank: TimelineChrBank,
  runtime: TimelineStageRuntime,
  stageWidth: number,
  stageHeight: number,
  animationTime: number,
  projectWorld: (pt: Vec3, parallax?: number) => TimelineProjectedWorld,
) {
  const primordial = runtime.activeRealmId === 'primordial-seam'
  for (const enc of runtime.encounters) {
    if (enc.kind === 'boost-ring') {
      const pt = projectWorld([enc.x, enc.y, 0], 1)
      const rPx = Math.max(24, Math.min(76, enc.radius * 0.48 * pt.pixelsPerUnit))
      if (
        !pt.visible ||
        pt.x + rPx * 2 < 0 ||
        pt.x - rPx * 2 > stageWidth ||
        pt.y + rPx * 2 < 0 ||
        pt.y - rPx * 2 > stageHeight
      ) {
        continue
      }
      ctx.save()
      ctx.translate(Math.round(pt.x), Math.round(pt.y))
      // Negate world angle for canvas Y-down coordinates
      ctx.rotate(-enc.angle)
      ctx.globalCompositeOperation = 'lighter'

      // Elliptical vertical slipstream gate ring
      const pulse = 1 + Math.sin(animationTime * 6 + enc.phase) * 0.08
      ctx.strokeStyle = '#fef08a'
      ctx.lineWidth = 2.2
      ctx.globalAlpha = 0.85
      ctx.beginPath()
      ctx.ellipse(0, 0, Math.round(rPx * 0.36 * pulse), Math.round(rPx * pulse), 0, 0, Math.PI * 2)
      ctx.stroke()

      ctx.strokeStyle = '#67e8f9'
      ctx.lineWidth = 1.4
      ctx.globalAlpha = 0.65
      ctx.beginPath()
      ctx.ellipse(0, 0, Math.round(rPx * 0.54 * pulse), Math.round(rPx * 1.18 * pulse), 0, 0, Math.PI * 2)
      ctx.stroke()

      // Animated forward chevrons inside the ring
      for (let c = -1; c <= 1; c++) {
        const shift = ((animationTime * 36 + c * 12) % 36) - 18
        ctx.strokeStyle = '#fef08a'
        ctx.lineWidth = 1.6
        ctx.globalAlpha = 0.72
        ctx.beginPath()
        ctx.moveTo(shift - 6, -10)
        ctx.lineTo(shift + 4, 0)
        ctx.lineTo(shift - 6, 10)
        ctx.stroke()
      }
      ctx.restore()
    } else if (enc.kind === 'relic-cache' && enc.spriteId) {
      const pt = projectWorld([enc.x, enc.y, 0], 1)
      const sizePx = Math.max(46, Math.min(132, 138 * pt.pixelsPerUnit))
      if (
        !pt.visible ||
        pt.x + sizePx < 0 ||
        pt.x - sizePx > stageWidth ||
        pt.y + sizePx < 0 ||
        pt.y - sizePx > stageHeight
      ) {
        continue
      }
      const px = Math.round(pt.x)
      const py = Math.round(pt.y)

      // Pulsing amber salvage halo when undiscovered
      if (!enc.discovered) {
        ctx.save()
        ctx.translate(px, py)
        ctx.globalCompositeOperation = 'lighter'
        ctx.strokeStyle = '#f59e0b'
        ctx.lineWidth = 1.5
        ctx.globalAlpha = 0.52 + Math.sin(animationTime * 4 + enc.phase) * 0.22
        ctx.setLineDash([5, 4])
        ctx.beginPath()
        ctx.arc(0, 0, Math.round(sizePx * 0.64), 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }

      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(Math.sin(animationTime * 0.45 + enc.phase) * 0.14)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = enc.discovered ? 0.72 : 0.96
      chrBank.drawAnimatedSprite(
        ctx,
        enc.spriteId,
        sizePx,
        animationTime,
        enc.phase,
        { allowGlitch: false },
      )
      ctx.restore()
    } else if (enc.kind === 'asteroid-cluster' && enc.rocks) {
      for (const rock of enc.rocks) {
        const [rx, ry] = getClusterRockPosition(enc, rock, animationTime)
        const pt = projectWorld([rx, ry, 0], 1)
        const sizePx = Math.max(
          11,
          Math.min(126, rock.radius * 2.15 * pt.pixelsPerUnit),
        )
        if (
          !pt.visible ||
          pt.x + sizePx < 0 ||
          pt.x - sizePx > stageWidth ||
          pt.y + sizePx < 0 ||
          pt.y - sizePx > stageHeight
        ) {
          continue
        }
        ctx.save()
        ctx.translate(Math.round(pt.x), Math.round(pt.y))
        ctx.rotate(animationTime * 0.25 + rock.phase)
        ctx.globalCompositeOperation = 'source-over'
        ctx.globalAlpha = 0.94
        chrBank.drawAnimatedSprite(
          ctx,
          rock.spriteId,
          sizePx,
          animationTime,
          rock.phase,
          { allowGlitch: false },
        )
        ctx.restore()
      }
    } else if (enc.kind === 'anomaly-well' && enc.spriteId) {
      const pt = projectWorld([enc.x, enc.y, 0], 1)
      const outerR = Math.max(48, Math.min(180, enc.radius * 0.55 * pt.pixelsPerUnit))
      if (
        !pt.visible ||
        pt.x + outerR * 1.6 < 0 ||
        pt.x - outerR * 1.6 > stageWidth ||
        pt.y + outerR * 1.6 < 0 ||
        pt.y - outerR * 1.6 > stageHeight
      ) {
        continue
      }
      const px = Math.round(pt.x)
      const py = Math.round(pt.y)
      ctx.save()
      ctx.translate(px, py)
      ctx.globalCompositeOperation = 'lighter'
      ctx.strokeStyle = '#c084fc'
      ctx.lineWidth = 1.25
      ctx.setLineDash([6, 6])
      ctx.globalAlpha = 0.36
      ctx.beginPath()
      ctx.arc(0, 0, Math.round(outerR), 0, Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = 0.52
      ctx.beginPath()
      ctx.arc(0, 0, Math.round(outerR * 0.62), 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()

      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(animationTime * 0.4 + enc.phase)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 0.94
      chrBank.drawAnimatedSprite(
        ctx,
        enc.spriteId,
        outerR * 1.15,
        animationTime,
        enc.phase,
        { allowGlitch: false },
      )
      ctx.restore()
    } else if (enc.kind === 'watcher-encounter' && enc.spriteId) {
      const [wx, wy] = getWatcherPosition(enc, animationTime)
      const pt = projectWorld([wx, wy, 0], 1)
      const sizePx = Math.max(72, Math.min(220, 210 * pt.pixelsPerUnit))
      if (
        !pt.visible ||
        pt.x + sizePx < 0 ||
        pt.x - sizePx > stageWidth ||
        pt.y + sizePx < 0 ||
        pt.y - sizePx > stageHeight
      ) {
        continue
      }
      const px = Math.round(pt.x)
      const py = Math.round(pt.y)

      // Attack telegraph contracting crimson ring!
      const charge = enc.attackCharge ?? 0
      if (charge > 0.05) {
        ctx.save()
        ctx.translate(px, py)
        ctx.globalCompositeOperation = 'lighter'
        ctx.strokeStyle = '#fb7185'
        ctx.lineWidth = 2.4
        ctx.globalAlpha = 0.45 + charge * 0.5
        ctx.beginPath()
        ctx.arc(0, 0, Math.round(sizePx * (0.85 - charge * 0.38)), 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }

      // Stunned cyan ring after Pulse Shockwave!
      if ((enc.stunTimer ?? 0) > 0) {
        ctx.save()
        ctx.translate(px, py)
        ctx.globalCompositeOperation = 'lighter'
        ctx.strokeStyle = '#67e8f9'
        ctx.lineWidth = 1.8
        ctx.setLineDash([4, 4])
        ctx.globalAlpha = 0.72
        ctx.beginPath()
        ctx.arc(0, 0, Math.round(sizePx * 0.58), 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }

      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(Math.sin(animationTime * 0.32 + enc.phase) * 0.1)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = (enc.stunTimer ?? 0) > 0 ? 0.65 : 0.94
      chrBank.drawAnimatedSprite(
        ctx,
        enc.spriteId,
        sizePx,
        animationTime,
        enc.phase,
        { allowGlitch: false },
      )
      ctx.restore()
    }
  }

  // Render active hostile Void Bolts fired by Watchers!
  for (const bolt of runtime.enemyBolts) {
    const pt = projectWorld([bolt.x, bolt.y, 0], 1)
    if (
      !pt.visible ||
      pt.x < -40 ||
      pt.x > stageWidth + 40 ||
      pt.y < -40 ||
      pt.y > stageHeight + 40
    ) {
      continue
    }
    if (primordial && bolt.color !== '#f43f5e') {
      ctx.save()
      ctx.translate(Math.round(pt.x), Math.round(pt.y))
      const drawn = chrBank.drawAnimatedSprite(ctx, 'primordial-soup', 22, animationTime, bolt.id, { allowGlitch: false })
      ctx.restore()
      if (drawn) continue
    }
    const tailPt = projectWorld(
      [bolt.x - bolt.vx * 0.065, bolt.y - bolt.vy * 0.065, 0],
      1,
    )
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = bolt.color
    ctx.lineWidth = 4
    ctx.globalAlpha = 0.72
    ctx.beginPath()
    ctx.moveTo(Math.round(tailPt.x), Math.round(tailPt.y))
    ctx.lineTo(Math.round(pt.x), Math.round(pt.y))
    ctx.stroke()

    ctx.fillStyle = '#fb7185'
    ctx.globalAlpha = 0.92
    ctx.beginPath()
    ctx.arc(Math.round(pt.x), Math.round(pt.y), 6.5, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#ffffff'
    ctx.globalAlpha = 1
    ctx.beginPath()
    ctx.arc(Math.round(pt.x), Math.round(pt.y), 2.8, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
}

function paintOffCourseVoidStalker(
  ctx: CanvasRenderingContext2D,
  chrBank: TimelineChrBank,
  runtime: TimelineStageRuntime,
  ship: TimelineShipState,
  stageWidth: number,
  stageHeight: number,
  animationTime: number,
  projectWorld: (pt: Vec3, parallax?: number) => TimelineProjectedWorld,
) {
  const stalker = runtime.voidStalker
  if (!stalker.active) return

  const pt = projectWorld([stalker.x, stalker.y, 0], 1)
  if (!pt.visible) return

  const breachT =
    stalker.phase === 'breaching'
      ? Math.min(1, stalker.phaseTimer / 0.9)
      : stalker.phase === 'retreating'
        ? Math.max(0, 1 - stalker.phaseTimer / 1.05)
        : 1

  const baseSize = Math.max(
    118,
    Math.min(188, Math.round(168 * Math.max(0.75, pt.pixelsPerUnit * 2.15))),
  )
  const sizePx = Math.max(18, Math.round(baseSize * (0.2 + 0.8 * breachT)))
  const px = Math.round(pt.x)
  const py = Math.round(pt.y)
  const offScreen =
    px < -sizePx ||
    px > stageWidth + sizePx ||
    py < -sizePx ||
    py > stageHeight + sizePx
  if (offScreen) return

  ctx.save()
  ctx.imageSmoothingEnabled = false

  // 1. Eldritch crimson-violet void breach rift behind the stalking horror
  const riftScale =
    stalker.phase === 'breaching' || stalker.phase === 'retreating'
      ? Math.sin(breachT * Math.PI) * 1.15 + 0.25
      : 0.55 + Math.sin(animationTime * 4.5) * 0.12
  const auraR = Math.round(sizePx * (0.78 + riftScale * 0.28))
  ctx.save()
  ctx.translate(px, py)
  ctx.globalCompositeOperation = 'lighter'
  const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, auraR)
  grad.addColorStop(0, `rgba(244, 63, 94, ${(0.42 * breachT).toFixed(3)})`)
  grad.addColorStop(0.5, `rgba(147, 51, 234, ${(0.28 * breachT).toFixed(3)})`)
  grad.addColorStop(1, 'rgba(3, 5, 13, 0)')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(0, 0, auraR, 0, Math.PI * 2)
  ctx.fill()

  if (stalker.phase === 'breaching' || stalker.phase === 'retreating') {
    // Spinning singularity tear rings as the horror forces its way into space
    ctx.rotate(animationTime * 2.4)
    ctx.strokeStyle = '#f43f5e'
    ctx.lineWidth = 2.4
    ctx.setLineDash([10, 6])
    ctx.globalAlpha = 0.78 * breachT
    ctx.beginPath()
    ctx.arc(0, 0, Math.round(sizePx * 0.62), 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + animationTime * 1.2
      ctx.strokeStyle = k % 2 === 0 ? '#fb7185' : '#c084fc'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * sizePx * 0.35, Math.sin(a) * sizePx * 0.35)
      ctx.lineTo(Math.cos(a) * sizePx * 0.85, Math.sin(a) * sizePx * 0.85)
      ctx.stroke()
    }
  }
  ctx.restore()

  // 2. Menacing void tether / lunge lock-on reticle aimed at the ship
  const shipPt = projectWorld(ship.pos, 1)
  const isCharging = stalker.attackCharge > 0.05
  const isCoiling = stalker.lungeWindup > 0
  const isLunging = stalker.lungeTimer > 0
  if (
    shipPt.visible &&
    stalker.phase === 'stalking' &&
    stalker.stunTimer <= 0 &&
    (isCoiling || isLunging || isCharging)
  ) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = isCoiling || isLunging ? '#f43f5e' : '#c084fc'
    ctx.lineWidth = isLunging ? 2.6 : 1.5
    ctx.setLineDash(isLunging ? [] : [6, 6])
    ctx.lineDashOffset = -animationTime * 68
    ctx.globalAlpha = isLunging ? 0.78 : 0.5
    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.lineTo(Math.round(shipPt.x), Math.round(shipPt.y))
    ctx.stroke()
    ctx.restore()
  }

  // Contracting attack / lunge telegraph ring
  if (isCharging || isCoiling) {
    const t = isCoiling ? 1 - stalker.lungeWindup / 0.48 : stalker.attackCharge
    ctx.save()
    ctx.translate(px, py)
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = isCoiling ? '#f59e0b' : '#f43f5e'
    ctx.lineWidth = 3
    ctx.globalAlpha = 0.55 + t * 0.42
    ctx.beginPath()
    ctx.arc(0, 0, Math.round(sizePx * (0.9 - t * 0.42)), 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  // Cyan Pulse-Scan stun containment halo
  if (stalker.stunTimer > 0) {
    ctx.save()
    ctx.translate(px, py)
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = '#67e8f9'
    ctx.lineWidth = 2.4
    ctx.setLineDash([6, 4])
    ctx.globalAlpha = 0.85
    ctx.beginPath()
    ctx.arc(0, 0, Math.round(sizePx * 0.62), 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  // 3. Colossal 4-frame animated 16-bit SNES Cosmic Horror sprite
  const faceAngle = shipPt.visible
    ? Math.atan2(shipPt.y - py, shipPt.x - px)
    : 0
  const bankTilt =
    stalker.spriteId === 'horror-eye-ring'
      ? animationTime * (isLunging ? 2.8 : 0.9)
      : Math.sin(animationTime * 2.2 + stalker.phaseSeed) * 0.14 +
        Math.max(-0.35, Math.min(0.35, Math.sin(faceAngle) * 0.24))

  ctx.save()
  ctx.translate(px, py)
  if (shipPt.visible && shipPt.x < px && stalker.spriteId !== 'horror-eye-ring') {
    ctx.scale(-1, 1)
  }
  ctx.rotate(bankTilt)
  ctx.globalAlpha = (stalker.stunTimer > 0 ? 0.68 : 0.98) * breachT
  chrBank.drawAnimatedSprite(
    ctx,
    stalker.spriteId,
    sizePx,
    animationTime * (isLunging ? 2.2 : 1.35),
    stalker.phaseSeed,
    { allowGlitch: isLunging || isCoiling || stalker.phase === 'breaching' },
  )
  ctx.restore()

  ctx.restore()
}

export function paintStageWorldMechanics(
  ctx: CanvasRenderingContext2D,
  runtime: TimelineStageRuntime,
  options: {
    chrBank: TimelineChrBank
    graph: TimelineSpacetimeGraph
    ship: TimelineShipState
    stageWidth: number
    stageHeight: number
    animationTime: number
    projectWorld: (pt: Vec3, parallax?: number) => TimelineProjectedWorld
  },
) {
  const {
    chrBank,
    graph,
    ship,
    stageWidth,
    stageHeight,
    animationTime,
    projectWorld,
  } = options
  const realmId = ship.currentRealmId

  ctx.save()

  // --- Shared Chronological Corridor Filament, Shards & Signal-Lock Effects ---
  paintCorridorFilamentAndShards(
    ctx,
    chrBank,
    runtime,
    graph,
    ship,
    stageWidth,
    stageHeight,
    animationTime,
    projectWorld,
  )

  // --- Varied Mid-Leg Adventure Encounters (Boost Rings, Relics, Asteroids, Anomalies, Watchers) ---
  paintAdventureEncounters(
    ctx,
    chrBank,
    runtime,
    stageWidth,
    stageHeight,
    animationTime,
    projectWorld,
  )

  // --- Off-Course Deep-Space Horror Stalker ---
  paintOffCourseVoidStalker(
    ctx,
    chrBank,
    runtime,
    ship,
    stageWidth,
    stageHeight,
    animationTime,
    projectWorld,
  )

  // --- Shared Expanding 2D Pulse Scan Ring ---
  if (runtime.pulseWaveActive) {
    const origin = projectWorld(
      [runtime.pulseWaveOrigin[0], runtime.pulseWaveOrigin[1], 0],
      1,
    )
    const rPx = runtime.pulseWaveRadius * origin.pixelsPerUnit
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = realmId === 'terminal-void' ? '#5eead4' : '#67e8f9'
    ctx.lineWidth = 2
    ctx.globalAlpha = Math.max(0, 1 - runtime.pulseWaveRadius / 3600) * 0.85
    ctx.setLineDash([6, 4])
    ctx.beginPath()
    ctx.arc(
      Math.round(origin.x),
      Math.round(origin.y),
      Math.round(rPx),
      0,
      Math.PI * 2,
    )
    ctx.stroke()
    ctx.restore()
  }

  // --- ACT I: The First Rise — Passing Horizon Echo ---
  if (realmId === 'primordial-seam') {
    const seamCenter = projectWorld([ship.pos[0], 0, 0], 1)
    const echoPt = projectWorld([runtime.echoWaveX, 0, 0], 1)
    if (echoPt.x > -60 && echoPt.x < stageWidth + 60) {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.strokeStyle = '#e879f9'
      ctx.lineWidth = 2.5
      ctx.globalAlpha = 0.55
      ctx.beginPath()
      ctx.moveTo(Math.round(echoPt.x), Math.round(seamCenter.y - 200))
      ctx.lineTo(Math.round(echoPt.x - 24), Math.round(seamCenter.y))
      ctx.lineTo(Math.round(echoPt.x), Math.round(seamCenter.y + 200))
      ctx.stroke()
      ctx.restore()
    }
  }

  // --- ACT II: Machine Awakening — Sweeping Satellite Scanner Cones + Brown-Dwarf Gravity Rings ---
  if (realmId === 'orbital-graveyard') {
    for (const cone of runtime.lightCones) {
      const origin = projectWorld([cone.x, cone.y, 0], 1)
      const rPx = cone.length * origin.pixelsPerUnit
      if (
        origin.x + rPx < 0 ||
        origin.x - rPx > stageWidth ||
        origin.y + rPx < 0 ||
        origin.y - rPx > stageHeight
      ) {
        continue
      }
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)'
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.48)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(Math.round(origin.x), Math.round(origin.y))
      ctx.arc(
        Math.round(origin.x),
        Math.round(origin.y),
        Math.round(rPx),
        -cone.angle - cone.halfSpread,
        -cone.angle + cone.halfSpread,
      )
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()

      ctx.save()
      ctx.translate(Math.round(origin.x), Math.round(origin.y))
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 0.95
      const emitterSize = Math.max(28, Math.min(64, Math.round(rPx * 0.24)))
      const drewEmitter = chrBank.drawAnimatedSprite(
        ctx,
        'derelict-satellite',
        emitterSize,
        animationTime,
        cone.angle,
        { allowGlitch: false },
      )
      if (!drewEmitter) {
        ctx.fillStyle = '#fef08a'
        ctx.fillRect(-3, -3, 6, 6)
      }
      ctx.restore()
    }

    ctx.save()
    ctx.setLineDash([4, 6])
    ctx.strokeStyle = '#fb923c'
    for (const well of runtime.gravityWells) {
      const pt = projectWorld([well.x, well.y, 0], 1)
      const rOuter = well.wellRadius * pt.pixelsPerUnit
      if (pt.x + rOuter < 0 || pt.x - rOuter > stageWidth) continue
      ctx.globalAlpha = 0.2
      ctx.beginPath()
      ctx.arc(
        Math.round(pt.x),
        Math.round(pt.y),
        Math.round(rOuter),
        0,
        Math.PI * 2,
      )
      ctx.stroke()
      ctx.globalAlpha = 0.34
      ctx.beginPath()
      ctx.arc(
        Math.round(pt.x),
        Math.round(pt.y),
        Math.round(rOuter * 0.52),
        0,
        Math.PI * 2,
      )
      ctx.stroke()
    }
    ctx.restore()
  }

  // --- ACT III: Quarnivor & Miranda — Nebula Bands, Temporal Shear, Tachyon Shelters & Supernova Wave ---
  if (realmId === 'alpha-omega-rift') {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 3; i++) {
      const bandOffset =
        ((((i * 250 - ship.pos[1] * 0.08 + Math.sin(animationTime * 0.4 + i) * 20) %
          (stageHeight + 160)) +
          stageHeight +
          160) %
          (stageHeight + 160)) -
        80
      const bandGrad = ctx.createLinearGradient(
        0,
        bandOffset - 36,
        0,
        bandOffset + 36,
      )
      bandGrad.addColorStop(0, 'rgba(244, 114, 182, 0)')
      bandGrad.addColorStop(0.5, 'rgba(244, 114, 182, 0.05)')
      bandGrad.addColorStop(1, 'rgba(244, 114, 182, 0)')
      ctx.fillStyle = bandGrad
      ctx.fillRect(0, Math.round(bandOffset - 36), stageWidth, 72)
    }

    const seamY = projectWorld([ship.pos[0], 0, 0], 1).y
    if (seamY > -40 && seamY < stageHeight + 40) {
      ctx.strokeStyle = '#c084fc'
      ctx.lineWidth = 1.25
      ctx.globalAlpha = 0.36
      ctx.setLineDash([8, 8])
      ctx.lineDashOffset = -animationTime * 22
      ctx.beginPath()
      ctx.moveTo(0, Math.round(seamY))
      ctx.lineTo(stageWidth, Math.round(seamY))
      ctx.stroke()
      ctx.setLineDash([])
    }
    const streakSpan = stageWidth + 120
    for (let row = 0; row < 5; row++) {
      const sy = ((row + 0.5) / 5) * stageHeight
      const isAlpha = sy < seamY
      const dir = isAlpha ? 1 : -1
      ctx.strokeStyle = isAlpha ? '#67e8f9' : '#e879f9'
      ctx.lineWidth = 1.15
      ctx.globalAlpha = 0.2
      for (let col = 0; col < 4; col++) {
        const raw =
          (col * (streakSpan / 4) +
            row * 93 +
            animationTime * 85 * dir -
            ship.pos[0] * 0.12) %
          streakSpan
        const sx = ((raw + streakSpan) % streakSpan) - 60
        ctx.beginPath()
        ctx.moveTo(Math.round(sx), Math.round(sy))
        ctx.lineTo(Math.round(sx + 24 * dir), Math.round(sy))
        ctx.stroke()
      }
    }
    ctx.restore()

    for (let sIdx = 0; sIdx < runtime.shelters.length; sIdx++) {
      const shelter = runtime.shelters[sIdx]
      const pt = projectWorld([shelter.x, shelter.y, 0], 1)
      const rPx = shelter.radius * pt.pixelsPerUnit
      if (pt.x + rPx < 0 || pt.x - rPx > stageWidth) continue
      ctx.save()
      ctx.translate(Math.round(pt.x), Math.round(pt.y))
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 0.88
      const drewShelter = chrBank.drawAnimatedSprite(
        ctx,
        'stage-tachyon-shelter',
        rPx * 2.02,
        animationTime,
        sIdx * 0.9,
        { allowGlitch: false },
      )
      if (!drewShelter) {
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = 'rgba(168, 85, 247, 0.14)'
        ctx.strokeStyle = '#e879f9'
        ctx.lineWidth = 1.8
        ctx.setLineDash([5, 3])
        ctx.beginPath()
        ctx.arc(0, 0, Math.round(rPx), 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      }
      ctx.restore()
    }

    if (runtime.supernovaActive) {
      const core = projectWorld([0, 0, 0], 1)
      const rPx = runtime.supernovaWaveRadius * core.pixelsPerUnit
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.strokeStyle = '#fef08a'
      ctx.lineWidth = 14
      ctx.globalAlpha = 0.72
      ctx.beginPath()
      ctx.arc(
        Math.round(core.x),
        Math.round(core.y),
        Math.round(rPx),
        0,
        Math.PI * 2,
      )
      ctx.stroke()
      ctx.strokeStyle = '#fb7185'
      ctx.lineWidth = 28
      ctx.globalAlpha = 0.35
      ctx.stroke()
      ctx.restore()
    }
  }

  // --- ACT IV: Orion Corporate Empire — High-Speed Slipstream Lanes & Quantum Sauce Surges ---
  if (realmId === 'neon-abyss') {
    const slipAlpha = Math.min(0.28, 0.08 + (ship.speed / 1200) * 0.2)
    const laneSpan = stageWidth + 160
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = '#facc15'
    ctx.lineWidth = 1
    ctx.globalAlpha = slipAlpha
    for (let row = 0; row < 5; row++) {
      const sy = Math.round(((row + 0.5) / 5) * stageHeight)
      const len = 34 + Math.min(54, ship.speed * 0.04)
      for (let col = 0; col < 3; col++) {
        const raw =
          (col * (laneSpan / 3) +
            row * 137 -
            ship.pos[0] * 0.24 -
            animationTime * 60) %
          laneSpan
        const sx = ((raw + laneSpan) % laneSpan) - 80
        ctx.beginPath()
        ctx.moveTo(Math.round(sx), sy)
        ctx.lineTo(Math.round(sx + len), sy)
        ctx.stroke()
      }
    }
    ctx.restore()

    for (const haz of runtime.sauceHazards) {
      const pt = projectWorld([haz.x, haz.y, 0], 1)
      const rPx =
        (haz.radius + Math.sin(animationTime * 3 + haz.phase) * 12) *
        pt.pixelsPerUnit
      if (pt.x + rPx < 0 || pt.x - rPx > stageWidth) continue
      ctx.save()
      ctx.translate(Math.round(pt.x), Math.round(pt.y))
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 0.92
      const drewHazard = chrBank.drawAnimatedSprite(
        ctx,
        haz.isPurifier ? 'stage-purifier-beacon' : 'stage-sauce-rift',
        rPx * 2.05,
        animationTime,
        haz.phase,
        { allowGlitch: false },
      )
      if (!drewHazard) {
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = haz.isPurifier
          ? 'rgba(34, 211, 238, 0.18)'
          : 'rgba(232, 121, 249, 0.2)'
        ctx.strokeStyle = haz.isPurifier ? '#22d3ee' : '#e879f9'
        ctx.lineWidth = 1.8
        ctx.beginPath()
        ctx.arc(0, 0, Math.round(rPx), 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      }
      ctx.restore()
    }
  }

  // --- ACT V: Soft Deep-Void Atmospheric Veil (clears on Pulse Scan) ---
  if (realmId === 'terminal-void') {
    const darkness = Math.max(
      0.04,
      Math.min(0.34, 0.38 - runtime.sonarVisibility * 0.32),
    )
    if (darkness > 0.02) {
      ctx.fillStyle = `rgba(1, 2, 7, ${darkness.toFixed(3)})`
      ctx.fillRect(0, 0, stageWidth, stageHeight)
    }
  }

  ctx.restore()
}

function drawEdgeWaypoint(
  ctx: CanvasRenderingContext2D,
  options: {
    targetX: number
    targetY: number
    stageWidth: number
    stageHeight: number
    color: string
    label: string
    alpha: number
    isWarp: boolean
  },
) {
  const {
    targetX,
    targetY,
    stageWidth,
    stageHeight,
    color,
    label,
    alpha,
    isWarp,
  } = options
  const isLandscapeBezel = stageWidth >= stageHeight
  const padX = isLandscapeBezel
    ? Math.max(48, Math.round(stageWidth * 0.165))
    : Math.min(72, Math.max(36, stageWidth * 0.08))
  const padTop = isLandscapeBezel
    ? Math.max(58, Math.round(stageHeight * 0.21))
    : Math.min(76, Math.max(52, stageHeight * 0.12))
  const padBottom = isLandscapeBezel
    ? Math.max(84, Math.round(stageHeight * 0.22))
    : Math.min(112, Math.max(76, stageHeight * 0.16))

  if (
    targetX >= padX &&
    targetX <= stageWidth - padX &&
    targetY >= padTop &&
    targetY <= stageHeight - padBottom
  ) {
    return
  }

  const cx = stageWidth * 0.5
  const cy = stageHeight * 0.5
  const dx = targetX - cx
  const dy = targetY - cy
  const angle = Math.atan2(dy, dx)
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)

  const maxRx = Math.max(24, stageWidth * 0.5 - padX)
  const maxRyTop = Math.max(24, cy - padTop)
  const maxRyBot = Math.max(24, stageHeight - padBottom - cy)
  const tx =
    Math.abs(cos) > 0.001 ? maxRx / Math.abs(cos) : Number.POSITIVE_INFINITY
  const ty =
    sin < -0.001
      ? maxRyTop / -sin
      : sin > 0.001
        ? maxRyBot / sin
        : Number.POSITIVE_INFINITY
  const distToEdge = Math.min(tx, ty)
  const px = Math.round(cx + cos * distToEdge)
  const py = Math.round(cy + sin * distToEdge)

  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(px, py)

  ctx.save()
  ctx.rotate(angle)
  ctx.fillStyle = color
  ctx.strokeStyle = '#050814'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  if (isWarp) {
    ctx.moveTo(9, 0)
    ctx.lineTo(0, 6)
    ctx.lineTo(-6, 0)
    ctx.lineTo(0, -6)
  } else {
    ctx.moveTo(9, 0)
    ctx.lineTo(-5, 5.5)
    ctx.lineTo(-2, 0)
    ctx.lineTo(-5, -5.5)
  }
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()

  if (label) {
    ctx.font = 'bold 8px monospace'
    const alignRight = px > stageWidth * 0.68
    const alignLeft = px < stageWidth * 0.32
    ctx.textAlign = alignRight ? 'right' : alignLeft ? 'left' : 'center'
    const labelOffsetX = alignRight ? -11 : alignLeft ? 11 : 0
    const labelOffsetY = alignRight || alignLeft ? 3 : py < cy ? 15 : -10
    ctx.fillStyle = color
    ctx.fillText(label, labelOffsetX, labelOffsetY)
  }
  ctx.restore()
}

export function paintStageHudOverlay(
  ctx: CanvasRenderingContext2D,
  runtime: TimelineStageRuntime,
  ship: TimelineShipState,
  stageWidth: number,
  stageHeight: number,
  options?: {
    graph: TimelineSpacetimeGraph
    visitedScreenIndexes: ReadonlySet<number>
    projectWorld: (pt: Vec3, parallax?: number) => TimelineProjectedWorld
  },
) {
  const cx = Math.round(stageWidth * 0.5)
  const realmId = ship.currentRealmId

  ctx.save()

  // 1. Unified on-screen directional waypoints for Next Chronological Signal & Act Warp Gates
  if (options) {
    const { graph, projectWorld } = options
    const scanBoost = runtime.scanHighlightTimer > 0
    const corridor = graph.corridorNodesByRealm[realmId] ?? []
    const untunedInOrder = corridor
      .filter(idx => !runtime.tunedNodes.has(idx))
      .map(idx => graph.nodes[idx])
      .filter((n): n is NonNullable<typeof n> => Boolean(n))

    const signalTargets = untunedInOrder.slice(0, scanBoost ? 3 : 1)
    for (let i = 0; i < signalTargets.length; i++) {
      const node = signalTargets[i]
      const dist = Math.hypot(
        node.worldPos[0] - ship.pos[0],
        node.worldPos[1] - ship.pos[1],
      )
      if (dist < 280) continue
      const pt = projectWorld(node.worldPos, 1)
      if (!pt.visible) continue
      drawEdgeWaypoint(ctx, {
        targetX: pt.x,
        targetY: pt.y,
        stageWidth,
        stageHeight,
        color: i === 0 ? '#67e8f9' : '#94a3b8',
        label: '',
        alpha: i === 0 ? 0.92 : 0.45,
        isWarp: false,
      })
    }

    // During Pulse Scan, also ping the nearest undiscovered Relic / Watcher with a pure visual chevron
    if (scanBoost) {
      const nextDiscovery = runtime.encounters
        .filter(
          e =>
            !e.discovered &&
            (e.kind === 'relic-cache' || e.kind === 'watcher-encounter'),
        )
        .map(e => ({
          enc: e,
          dist: Math.hypot(e.x - ship.pos[0], e.y - ship.pos[1]),
        }))
        .sort((a, b) => a.dist - b.dist)[0]
      if (nextDiscovery && nextDiscovery.dist >= 320) {
        const pt = projectWorld([nextDiscovery.enc.x, nextDiscovery.enc.y, 0], 1)
        if (pt.visible) {
          drawEdgeWaypoint(ctx, {
            targetX: pt.x,
            targetY: pt.y,
            stageWidth,
            stageHeight,
            color: nextDiscovery.enc.color,
            label: '',
            alpha: 0.78,
            isWarp: false,
          })
        }
      }
    }

    // Off-Course Dread Vignette + pure visual Return-to-Trail & Stalker chevrons
    if (runtime.offCourseDistance >= 960 || runtime.voidStalker.active) {
      const dread = runtime.voidStalker.active
        ? 0.85
        : Math.min(0.7, (runtime.offCourseDistance - 960) / 900)
      const pulse = 0.72 + Math.sin(performance.now() * 0.008) * 0.28
      const vGrad = ctx.createRadialGradient(
        stageWidth * 0.5,
        stageHeight * 0.5,
        Math.min(stageWidth, stageHeight) * 0.34,
        stageWidth * 0.5,
        stageHeight * 0.5,
        Math.max(stageWidth, stageHeight) * 0.72,
      )
      vGrad.addColorStop(0, 'rgba(0, 0, 0, 0)')
      vGrad.addColorStop(
        1,
        `rgba(190, 18, 60, ${(0.24 * dread * pulse).toFixed(3)})`,
      )
      ctx.fillStyle = vGrad
      ctx.fillRect(0, 0, stageWidth, stageHeight)

      const trailPt = projectWorld(
        [runtime.nearestTrailPos[0], runtime.nearestTrailPos[1], 0],
        1,
      )
      if (trailPt.visible) {
        drawEdgeWaypoint(ctx, {
          targetX: trailPt.x,
          targetY: trailPt.y,
          stageWidth,
          stageHeight,
          color: '#fde047',
          label: '◄',
          alpha: 0.98,
          isWarp: true,
        })
      }

      if (runtime.voidStalker.active) {
        const stalkerPt = projectWorld(
          [runtime.voidStalker.x, runtime.voidStalker.y, 0],
          1,
        )
        if (stalkerPt.visible) {
          drawEdgeWaypoint(ctx, {
            targetX: stalkerPt.x,
            targetY: stalkerPt.y,
            stageWidth,
            stageHeight,
            color: '#fb7185',
            label: '⚠',
            alpha: 0.96,
            isWarp: false,
          })
        }
      }
    }

    // Prioritize the Forward Warp Gate (pure diamond chevron, glows gold when charged)
    const realmPortals = graph.portals
      .filter(portal => portal.fromRealmId === realmId)
      .sort((a, b) => Number(b.isForward) - Number(a.isForward))

    const portalSlots = scanBoost ? realmPortals.length : 1
    for (let i = 0; i < Math.min(portalSlots, realmPortals.length); i++) {
      const portal = realmPortals[i]
      const dist = Math.hypot(
        portal.pos[0] - ship.pos[0],
        portal.pos[1] - ship.pos[1],
      )
      if (dist < 280) continue
      const pt = projectWorld(portal.pos, 1)
      if (!pt.visible) continue
      const gateReady = portal.isForward && runtime.gateCharge >= 1
      drawEdgeWaypoint(ctx, {
        targetX: pt.x,
        targetY: pt.y,
        stageWidth,
        stageHeight,
        color: gateReady ? '#fef08a' : portal.color || '#e879f9',
        label: gateReady ? '★' : '',
        alpha: gateReady ? 0.96 : i === 0 ? 0.8 : 0.55,
        isWarp: true,
      })
    }
  }

  // 2. Brief, borderless Act title fade (no rule manual box)
  if (runtime.stageBannerTimer > 0) {
    const alpha = Math.min(1, runtime.stageBannerTimer * 1.1)
    const titleY = Math.round(stageHeight * 0.28)
    ctx.globalAlpha = alpha
    ctx.textAlign = 'center'
    ctx.fillStyle = '#050814'
    ctx.font = 'bold 11px monospace'
    ctx.fillText(runtime.stageBannerTitle, cx + 1, titleY + 1)
    ctx.fillStyle = '#fef08a'
    ctx.fillText(runtime.stageBannerTitle, cx, titleY)
  }

  ctx.restore()
}
