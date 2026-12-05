<script lang="ts">
import { useTask, useThrelte } from '@threlte/core'
import { onMount } from 'svelte'
import type { IntroInputState } from './homeIntroEnvironmentHelpers'
import { createHomeIntroRenderCadence } from './homeIntroMotionCadence'

export let input: IntroInputState
export let portalVisible = true

const { advance, autoRender, camera, renderStage, renderer, scene } =
  useThrelte()
const renderCadence = createHomeIntroRenderCadence()

onMount(() => {
  const previousAutoRender = autoRender.current
  autoRender.set(false)
  renderCadence.holdInitial(performance.now())
  return () => autoRender.set(previousAutoRender)
})

useTask(
  () => {
    if (
      renderCadence.shouldAdvance({
        active: input.active,
        nowMs: performance.now(),
        portalVisible,
        signatureValues: [
          input.x,
          input.y,
          input.dragX,
          input.dragY,
          input.wheel,
          input.reveal,
        ],
      })
    ) {
      advance()
    }
  },
  { autoInvalidate: false },
)

useTask(
  () => {
    if (portalVisible) renderer.render(scene, camera.current)
  },
  { stage: renderStage, autoInvalidate: false },
)
</script>
