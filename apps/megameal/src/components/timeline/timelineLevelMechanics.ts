import type { TimelineShipState } from './timelineShipFlight'
import {
  TIMELINE_REALMS,
  type TimelineRealmId,
  type TimelineSpacetimeGraph,
} from './timelineSpacetimeGraph'

export type StagePillar = {
  x: number
  gapY: number
  gapHalfH: number
  width: number
}

export type StageLightCone = {
  x: number
  y: number
  angle: number
  spinSpeed: number
  length: number
  halfSpread: number
}

export type StageGravityWell = {
  x: number
  y: number
  mass: number
  wellRadius: number
  coreRadius: number
}

export type StageTachyonShelter = {
  x: number
  y: number
  radius: number
}

export type StageSauceHazard = {
  x: number
  y: number
  radius: number
  isPurifier: boolean
  phase: number
}

export type StageLaserGate = {
  x: number
  yMin: number
  yMax: number
  period: number
  phase: number
}

export type TimelineStageRuntime = {
  stageBannerTitle: string
  stageBannerSubtitle: string
  stageBannerRule: string
  stageBannerTimer: number
  activeRealmId: TimelineRealmId | null

  // Shared special-action pulse (Space / Action button: Scan / Cloak / Ping)
  pulseWaveOrigin: [number, number]
  pulseWaveRadius: number
  pulseWaveActive: boolean
  lastActionPressed: boolean

  // Stage I (primordial-seam): Revealed node indices & retrocausal echo X
  revealedNodes: Set<number>
  echoWaveX: number

  // Stage II (orbital-graveyard): Server pillars & sweeping Light-Cones
  pillars: StagePillar[]
  lightCones: StageLightCone[]

  // Stage III (diaspora-vortex): Newtonian Brown-Dwarf Gravity Wells
  gravityWells: StageGravityWell[]

  // Stage IV-A (quarnivor-wastes): Acoustic Thrust Signature (0..100) & Silent Running
  noiseSignature: number
  silentRunning: boolean

  // Stage IV-B (alpha-omega-rift): 45s Miranda Supernova Time-Loop + Tachyon Shelters
  mirandaTimer: number
  mirandaLoopCount: number
  supernovaWaveRadius: number
  supernovaActive: boolean
  inTachyonShelter: boolean
  shelters: StageTachyonShelter[]

  // Stage IV-C (neon-abyss): Skyscraper Pillars, Laser Gates & Quantum Sauce Control-Invert
  sauceInvertTimer: number
  sauceHazards: StageSauceHazard[]
  laserGates: StageLaserGate[]

  // Stage V (terminal-void): Pitch-Black Sonar Ping visibility map (nodeIndex -> alpha)
  sonarVisibility: number
}

export const STAGE_ORDER: readonly TimelineRealmId[] = [
  'primordial-seam',
  'orbital-graveyard',
  'diaspora-vortex',
  'quarnivor-wastes',
  'alpha-omega-rift',
  'neon-abyss',
  'terminal-void',
]

export const STAGE_METADATA: Record<
  TimelineRealmId,
  { code: string; title: string; rule: string; actionLabel: string }
> = {
  'primordial-seam': {
    code: 'STAGE I',
    title: 'THE FIRST DISTINCTION',
    rule: 'Hunger pulls you into the void. Press [SPACE] to Pulse-Scan hidden stars into existence.',
    actionLabel: 'PULSE SCAN',
  },
  'orbital-graveyard': {
    code: 'STAGE II',
    title: 'DIGITAL AWAKENING',
    rule: 'Navigate Server-Graveyard pillars & evade sweeping Pioneer Singularity Light-Cones.',
    actionLabel: 'BRAKE',
  },
  'diaspora-vortex': {
    code: 'STAGE III',
    title: 'THE GREAT SCATTERING',
    rule: 'Weak thrusters in deep void — slingshot around giant Brown-Dwarf gravity wells to reach branch rifts!',
    actionLabel: 'STABILIZE',
  },
  'quarnivor-wastes': {
    code: 'STAGE IV-A',
    title: 'QUARNIVOR: EXTINCTION',
    rule: 'Thrusters attract colossal Snuggloids! Hold [SPACE] for Silent Running when horrors prowl near.',
    actionLabel: 'SILENT RUN',
  },
  'alpha-omega-rift': {
    code: 'STAGE IV-B',
    title: 'MIRANDA: 8.7s TO SUPERNOVA',
    rule: '45s Iron-Bombing Time Loop! Reach violet Tachyon Shelters before the supernova shockwave hits.',
    actionLabel: 'BRAKE',
  },
  'neon-abyss': {
    code: 'STAGE IV-C',
    title: 'ORION CORPORATE EMPIRE',
    rule: 'Thread skyline laser gates & avoid magenta Quantum Sauce rifts (inverts controls!). Cyan beacons purify.',
    actionLabel: 'BRAKE',
  },
  'terminal-void': {
    code: 'STAGE V',
    title: 'THE INFINITE HUNGER',
    rule: 'Total heat-death darkness. Press [SPACE] for Sonar Ping to reveal stars — and waking Terminal Swarm gods.',
    actionLabel: 'SONAR PING',
  },
}

const MIRANDA_CYCLE_SECONDS = 45

export function createTimelineStageRuntime(): TimelineStageRuntime {
  return {
    stageBannerTitle: '',
    stageBannerSubtitle: '',
    stageBannerRule: '',
    stageBannerTimer: 0,
    activeRealmId: null,
    pulseWaveOrigin: [0, 0],
    pulseWaveRadius: 0,
    pulseWaveActive: false,
    lastActionPressed: false,
    revealedNodes: new Set([0]),
    echoWaveX: 9000,
    pillars: [],
    lightCones: [],
    gravityWells: [],
    noiseSignature: 0,
    silentRunning: false,
    mirandaTimer: MIRANDA_CYCLE_SECONDS,
    mirandaLoopCount: 1342,
    supernovaWaveRadius: 0,
    supernovaActive: false,
    inTachyonShelter: false,
    shelters: [],
    sauceInvertTimer: 0,
    sauceHazards: [],
    laserGates: [],
    sonarVisibility: 0.25,
  }
}

export function initializeStageForRealm(
  runtime: TimelineStageRuntime,
  realmId: TimelineRealmId,
  graph: TimelineSpacetimeGraph,
) {
  runtime.activeRealmId = realmId
  const meta = STAGE_METADATA[realmId]
  const realm = TIMELINE_REALMS[realmId]
  runtime.stageBannerTitle = `${meta.code} · ${meta.title}`
  runtime.stageBannerSubtitle = realm.subtitle
  runtime.stageBannerRule = meta.rule
  runtime.stageBannerTimer = 5.2
  runtime.pulseWaveActive = false
  runtime.pulseWaveRadius = 0
  runtime.noiseSignature = 0
  runtime.sauceInvertTimer = 0
  runtime.sonarVisibility = realmId === 'terminal-void' ? 0.35 : 1

  runtime.pillars = []
  runtime.lightCones = []
  runtime.gravityWells = []
  runtime.shelters = []
  runtime.sauceHazards = []
  runtime.laserGates = []

  let seed = realmId.length * 7919
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  if (realmId === 'orbital-graveyard') {
    // Stage II: 14 Orbital Server-Graveyard Pillar Gates + 9 Pioneer Light-Cones
    for (let i = 0; i < 14; i++) {
      const x = -9600 + i * 1480 + (rand() - 0.5) * 380
      runtime.pillars.push({
        x,
        gapY: (rand() - 0.5) * 2200,
        gapHalfH: 420 + rand() * 240,
        width: 150 + rand() * 70,
      })
    }
    for (let i = 0; i < 9; i++) {
      runtime.lightCones.push({
        x: -8800 + i * 2200,
        y: (i % 2 === 0 ? 1 : -1) * (650 + rand() * 750),
        angle: rand() * Math.PI * 2,
        spinSpeed: (i % 2 === 0 ? 1 : -1) * (0.48 + rand() * 0.35),
        length: 1350,
        halfSpread: 0.24,
      })
    }
  } else if (realmId === 'diaspora-vortex') {
    // Stage III: Giant Brown-Dwarf Gravity Wells for Newtonian orbital slingshots!
    for (const ent of graph.ambientEntities) {
      if (
        ent.realmId === 'diaspora-vortex' &&
        (ent.kind === 'brown-dwarf' || ent.kind === 'planet-giant')
      ) {
        runtime.gravityWells.push({
          x: ent.pos[0],
          y: ent.pos[1],
          mass: 4.8e7,
          wellRadius: 1650,
          coreRadius: ent.baseSize * 0.42,
        })
      }
    }
  } else if (realmId === 'alpha-omega-rift') {
    // Stage IV-B: Miranda 45s Supernova Loop + 7 Violet Tachyon Shelter Bubbles
    runtime.mirandaTimer = MIRANDA_CYCLE_SECONDS
    runtime.supernovaActive = false
    runtime.supernovaWaveRadius = 0
    for (let i = 0; i < 7; i++) {
      runtime.shelters.push({
        x: -9200 + i * 3100 + (rand() - 0.5) * 600,
        y: (rand() - 0.5) * 2400,
        radius: 340,
      })
    }
  } else if (realmId === 'neon-abyss') {
    // Stage IV-C: W Corp Skyscraper Pillars, Timed Laser Gates & Quantum Sauce Rifts
    for (let i = 0; i < 12; i++) {
      const x = -9400 + i * 1680
      runtime.pillars.push({
        x,
        gapY: 220 + (rand() - 0.5) * 1800,
        gapHalfH: 440 + rand() * 180,
        width: 190,
      })
      if (i % 2 === 1) {
        runtime.laserGates.push({
          x: x + 840,
          yMin: -1800,
          yMax: 1800,
          period: 3.6,
          phase: rand() * 3.6,
        })
      }
    }
    for (let i = 0; i < 14; i++) {
      runtime.sauceHazards.push({
        x: -8800 + i * 1350 + (rand() - 0.5) * 400,
        y: (rand() - 0.5) * 2600,
        radius: i % 4 === 3 ? 190 : 250,
        isPurifier: i % 4 === 3,
        phase: rand() * Math.PI * 2,
      })
    }
  }
}

export function triggerStageAction(
  runtime: TimelineStageRuntime,
  ship: TimelineShipState,
  graph: TimelineSpacetimeGraph,
) {
  const realmId = ship.currentRealmId
  if (realmId === 'primordial-seam' || realmId === 'terminal-void') {
    runtime.pulseWaveOrigin = [ship.pos[0], ship.pos[1]]
    runtime.pulseWaveRadius = 24
    runtime.pulseWaveActive = true
    if (realmId === 'terminal-void') {
      runtime.sonarVisibility = 1
      ship.statusBanner = 'SONAR PING EMITTED — SWARM LISTENING'
      ship.statusBannerTimer = 2.0
      // Pinging subtly draws nearby Terminal Swarm horrors closer!
      for (const ent of graph.ambientEntities) {
        if (ent.realmId !== 'terminal-void') continue
        const dx = ship.pos[0] - ent.pos[0]
        const dy = ship.pos[1] - ent.pos[1]
        const d = Math.hypot(dx, dy)
        if (d > 220 && d < 3600) {
          ent.pos[0] += (dx / d) * 180
          ent.pos[1] += (dy / d) * 180
        }
      }
    } else {
      ship.statusBanner = 'QUANTUM SCAN PULSE'
      ship.statusBannerTimer = 1.4
    }
  } else if (realmId === 'diaspora-vortex') {
    ship.vel[0] *= 0.35
    ship.vel[1] *= 0.35
    ship.statusBanner = 'INERTIAL DAMPERS PULSED'
    ship.statusBannerTimer = 1.2
  }
}

export function stepTimelineStageMechanics(options: {
  runtime: TimelineStageRuntime
  ship: TimelineShipState
  graph: TimelineSpacetimeGraph
  actionHeld: boolean
  isThrusting: boolean
  animationTime: number
  delta: number
  autopilotActive: boolean
}) {
  const {
    runtime,
    ship,
    graph,
    actionHeld,
    isThrusting,
    animationTime,
    delta,
    autopilotActive,
  } = options

  if (runtime.activeRealmId !== ship.currentRealmId) {
    initializeStageForRealm(runtime, ship.currentRealmId, graph)
  }

  runtime.stageBannerTimer = Math.max(0, runtime.stageBannerTimer - delta)

  // Rising-edge trigger for pulse actions (Stage I & Stage V)
  if (actionHeld && !runtime.lastActionPressed) {
    triggerStageAction(runtime, ship, graph)
  }
  runtime.lastActionPressed = actionHeld

  // Expand active Scan / Sonar wave
  if (runtime.pulseWaveActive) {
    runtime.pulseWaveRadius += delta * 1850
    for (const node of graph.nodes) {
      if (node.realmId !== ship.currentRealmId) continue
      const d = Math.hypot(
        node.worldPos[0] - runtime.pulseWaveOrigin[0],
        node.worldPos[1] - runtime.pulseWaveOrigin[1],
      )
      if (d <= runtime.pulseWaveRadius) {
        runtime.revealedNodes.add(node.index)
      }
    }
    if (runtime.pulseWaveRadius > 3400) {
      runtime.pulseWaveActive = false
    }
  }

  const realmId = ship.currentRealmId

  // --- STAGE I: THE FIRST DISTINCTION (Hunger Void Gravity + Retrocausal Seam Wave) ---
  if (realmId === 'primordial-seam') {
    // Auto-reveal nearby stars within close sensor range (360u) so player is never soft-locked
    for (const node of graph.nodes) {
      if (node.realmId !== 'primordial-seam') continue
      if (
        Math.hypot(
          node.worldPos[0] - ship.pos[0],
          node.worldPos[1] - ship.pos[1],
        ) < 460
      ) {
        runtime.revealedNodes.add(node.index)
      }
    }
    if (!autopilotActive) {
      // The Hunger Principle pulls ships that drift off y=0 deeper toward the upper/lower void!
      const signY = ship.pos[1] >= 0 ? 1 : -1
      const hungerPull = Math.min(240, 38 + Math.abs(ship.pos[1]) * 0.085)
      ship.vel[1] += signY * hungerPull * delta
    }
    runtime.echoWaveX -= delta * 760
    if (runtime.echoWaveX < -11000) runtime.echoWaveX = 11000
    if (
      Math.abs(ship.pos[0] - runtime.echoWaveX) < 110 &&
      Math.abs(ship.pos[1]) < 650 &&
      !autopilotActive
    ) {
      ship.vel[0] -= 280 * delta
      ship.cameraShake = Math.max(ship.cameraShake, 0.35)
    }
  }

  // --- STAGE II: DIGITAL AWAKENING (Server Pillars + Sweeping Singularity Light-Cones) ---
  else if (realmId === 'orbital-graveyard') {
    for (const pillar of runtime.pillars) {
      if (
        !autopilotActive &&
        Math.abs(ship.pos[0] - pillar.x) < pillar.width * 0.5 + 18 &&
        Math.abs(ship.pos[1] - pillar.gapY) > pillar.gapHalfH - 18
      ) {
        const pushDir = ship.pos[0] < pillar.x ? -1 : 1
        ship.pos[0] = pillar.x + pushDir * (pillar.width * 0.5 + 22)
        ship.vel[0] = pushDir * 220
        ship.cameraShake = 0.75
        ship.statusBanner = 'SERVER MONOLITH COLLISION'
        ship.statusBannerTimer = 1.3
      }
    }

    for (const cone of runtime.lightCones) {
      cone.angle = (cone.angle + cone.spinSpeed * delta) % (Math.PI * 2)
      if (autopilotActive) continue
      const dx = ship.pos[0] - cone.x
      const dy = ship.pos[1] - cone.y
      const dist = Math.hypot(dx, dy)
      if (dist > 40 && dist < cone.length) {
        let diff = Math.atan2(dy, dx) - cone.angle
        while (diff > Math.PI) diff -= Math.PI * 2
        while (diff < -Math.PI) diff += Math.PI * 2
        if (Math.abs(diff) < cone.halfSpread) {
          ship.horrorProximity = Math.max(ship.horrorProximity, 0.85)
          ship.vel[0] += (dx / dist) * 520 * delta
          ship.vel[1] += (dy / dist) * 520 * delta
          ship.cameraShake = Math.max(ship.cameraShake, 0.45)
          ship.statusBanner = 'CAUGHT IN SINGULARITY LIGHT-CONE!'
          ship.statusBannerTimer = 1.1
        }
      }
    }
  }

  // --- STAGE III: THE GREAT SCATTERING (Newtonian Brown-Dwarf Gravity Slingshot!) ---
  else if (realmId === 'diaspora-vortex' && !autopilotActive) {
    for (const well of runtime.gravityWells) {
      const dx = well.x - ship.pos[0]
      const dy = well.y - ship.pos[1]
      const dist = Math.hypot(dx, dy)
      if (dist < well.wellRadius && dist > 20) {
        if (dist < well.coreRadius) {
          // Bounce off dense substellar atmosphere with tremendous slingshot kick!
          const nx = -dx / dist
          const ny = -dy / dist
          ship.pos[0] = well.x + nx * (well.coreRadius + 8)
          ship.pos[1] = well.y + ny * (well.coreRadius + 8)
          ship.vel[0] = nx * 680
          ship.vel[1] = ny * 680
          ship.cameraShake = 0.8
          ship.statusBanner = 'BROWN DWARF ATMOSPHERIC SLINGSHOT!'
          ship.statusBannerTimer = 1.8
        } else {
          const pull = Math.min(680, well.mass / (dist * dist + 18000))
          ship.vel[0] += (dx / dist) * pull * delta
          ship.vel[1] += (dy / dist) * pull * delta
          if (dist < well.coreRadius * 2.1 && isThrusting) {
            // Oberth effect slingshot boost near periapsis!
            ship.vel[0] *= 1 + 0.45 * delta
            ship.vel[1] *= 1 + 0.45 * delta
          }
        }
      }
    }
  }

  // --- STAGE IV-A: QUARNIVOR WASTES (Silent-Running Acoustic Stealth!) ---
  else if (realmId === 'quarnivor-wastes') {
    runtime.silentRunning = actionHeld
    if (runtime.silentRunning) {
      runtime.noiseSignature = Math.max(0, runtime.noiseSignature - delta * 48)
    } else if (isThrusting) {
      runtime.noiseSignature = Math.min(
        100,
        runtime.noiseSignature + delta * 34,
      )
    } else {
      runtime.noiseSignature = Math.max(0, runtime.noiseSignature - delta * 18)
    }

    if (runtime.noiseSignature > 48 && !autopilotActive) {
      // Loud thrusters attract nearby Snuggloid Leviathans & Void Tentacles!
      for (const ent of graph.ambientEntities) {
        if (ent.realmId !== 'quarnivor-wastes') continue
        if (ent.kind !== 'leviathan' && ent.kind !== 'void-tentacle') continue
        const dx = ship.pos[0] - ent.pos[0] * ent.parallax
        const dy = ship.pos[1] - ent.pos[1] * ent.parallax
        const dist = Math.hypot(dx, dy)
        if (dist < 1800 && dist > 30) {
          ent.pos[0] += (dx / dist) * 260 * delta
          ent.pos[1] += (dy / dist) * 260 * delta
          if (dist < 260) {
            ship.horrorProximity = 1
            ship.cameraShake = 0.9
            ship.vel[0] = (dx / dist) * 540
            ship.vel[1] = (dy / dist) * 540
            ship.statusBanner = 'SNUGGLOID COLOSSUS DETECTED YOUR THRUSTERS!'
            ship.statusBannerTimer = 2.0
          }
        }
      }
    }
  }

  // --- STAGE IV-B: MIRANDA 45s SUPERNOVA TIME-LOOP ---
  else if (realmId === 'alpha-omega-rift') {
    runtime.inTachyonShelter = runtime.shelters.some(
      s => Math.hypot(ship.pos[0] - s.x, ship.pos[1] - s.y) < s.radius,
    )

    if (!runtime.supernovaActive) {
      runtime.mirandaTimer -= delta
      if (runtime.mirandaTimer <= 8.7 && runtime.mirandaTimer + delta > 8.7) {
        ship.statusBanner = '8.7s ANOMALY — SEEK VIOLET TACHYON SHELTER!'
        ship.statusBannerTimer = 3.5
      }
      if (runtime.mirandaTimer <= 0) {
        runtime.supernovaActive = true
        runtime.supernovaWaveRadius = 40
      }
    } else {
      runtime.supernovaWaveRadius += delta * 6800
      ship.cameraShake = Math.max(ship.cameraShake, 0.7)
      const distFromCore = Math.hypot(ship.pos[0], ship.pos[1])
      if (
        !autopilotActive &&
        !runtime.inTachyonShelter &&
        Math.abs(distFromCore - runtime.supernovaWaveRadius) < 420
      ) {
        // Caught outside shelter — loop resets just like RW-78's 1,342 iterations!
        runtime.mirandaLoopCount += 1
        runtime.supernovaActive = false
        runtime.mirandaTimer = MIRANDA_CYCLE_SECONDS
        ship.pos = [-4200, 0, 0]
        ship.vel = [0, 0, 0]
        ship.retrocausalJumpFlash = 1
        ship.statusBanner = `IRON SUPERNOVA — LOOP #${runtime.mirandaLoopCount} RESET`
        ship.statusBannerTimer = 3.2
      } else if (runtime.supernovaWaveRadius > 18000) {
        runtime.supernovaActive = false
        runtime.mirandaTimer = MIRANDA_CYCLE_SECONDS
        if (runtime.inTachyonShelter) {
          ship.statusBanner = 'SURVIVED IN CAUSAL ISOLATION BUBBLE!'
          ship.statusBannerTimer = 2.8
        }
      }
    }
  }

  // --- STAGE IV-C: ORION CORPORATE EMPIRE (Skyscraper Canyons, Laser Gates & Quantum Sauce) ---
  else if (realmId === 'neon-abyss') {
    runtime.sauceInvertTimer = Math.max(0, runtime.sauceInvertTimer - delta)

    for (const pillar of runtime.pillars) {
      if (
        !autopilotActive &&
        Math.abs(ship.pos[0] - pillar.x) < pillar.width * 0.5 + 18 &&
        Math.abs(ship.pos[1] - pillar.gapY) > pillar.gapHalfH - 18
      ) {
        const pushDir = ship.pos[0] < pillar.x ? -1 : 1
        ship.pos[0] = pillar.x + pushDir * (pillar.width * 0.5 + 22)
        ship.vel[0] = pushDir * 240
        ship.cameraShake = 0.7
        ship.statusBanner = 'W-CORP CITADEL HULL IMPACT'
        ship.statusBannerTimer = 1.2
      }
    }

    for (const gate of runtime.laserGates) {
      const cycle = (animationTime + gate.phase) % gate.period
      const laserOn = cycle < gate.period * 0.58
      if (
        laserOn &&
        !autopilotActive &&
        Math.abs(ship.pos[0] - gate.x) < 26 &&
        ship.pos[1] > gate.yMin &&
        ship.pos[1] < gate.yMax
      ) {
        ship.vel[0] = -Math.sign(ship.vel[0] || 1) * 460
        ship.cameraShake = 0.85
        ship.horrorProximity = Math.max(ship.horrorProximity, 0.75)
        ship.statusBanner = 'ASSET PROTECTION LASER BARRIER!'
        ship.statusBannerTimer = 1.5
      }
    }

    for (const haz of runtime.sauceHazards) {
      const d = Math.hypot(ship.pos[0] - haz.x, ship.pos[1] - haz.y)
      if (d < haz.radius && !autopilotActive) {
        if (haz.isPurifier) {
          if (runtime.sauceInvertTimer > 0) {
            runtime.sauceInvertTimer = 0
            ship.statusBanner = 'CLEAN PLATE BEACON — CONDITIONING PURGED!'
            ship.statusBannerTimer = 2.0
          }
        } else if (runtime.sauceInvertTimer <= 0.2) {
          runtime.sauceInvertTimer = 4.5
          ship.horrorProximity = 0.9
          ship.cameraShake = 0.65
          ship.statusBanner = 'QUANTUM SAUCE™ EXPOSURE — CONTROLS INVERTED!'
          ship.statusBannerTimer = 2.6
        }
      }
    }
  }

  // --- STAGE V: THE INFINITE HUNGER (Pitch-Black Sonar-Ping Decay) ---
  else if (realmId === 'terminal-void') {
    runtime.sonarVisibility = Math.max(
      0.04,
      runtime.sonarVisibility - delta * 0.24,
    )
    // Gentle automatic faint heartbeat pulse every 7 seconds if completely dark
    if (
      runtime.sonarVisibility <= 0.05 &&
      Math.floor(animationTime) % 7 === 0 &&
      !runtime.pulseWaveActive
    ) {
      runtime.pulseWaveOrigin = [ship.pos[0], ship.pos[1]]
      runtime.pulseWaveRadius = 20
      runtime.pulseWaveActive = true
      runtime.sonarVisibility = 0.52
    }
  }
}
