<script lang="ts">
import { formatTimelineYear } from '@merkin/shared-content'
import { createEventDispatcher, onMount, tick } from 'svelte'
import {
  loadSiteAudioManager,
  loadSiteSfxManager,
  readSiteAudioEnabledPreference,
} from '../../utils/site-audio-loader'
import { url } from '../../utils/url-utils'
import TimelinePilot from './TimelinePilot.svelte'
import TimelineVoyageArt from './TimelineVoyageArt.svelte'
import { acts, endings, faces, orderFor, receipts, type Order } from './timelineOrders'
import type { TimelineSpacetimeGraph } from './timelineSpacetimeGraph'
import {
  actOf,
  blankTicket,
  canFly,
  charted,
  decodeTicket,
  dock,
  eras,
  guide,
  lightRelay,
  nextStop,
  pass,
  routes,
  saveKey,
  startLights,
  switches,
  toggle,
} from './timelineMultiverseModes'
import { launch, type Run } from './timelineRun'

export let practice = ''
export let unsaved: string | null = null
export let graph: TimelineSpacetimeGraph
export let reduced = false
export let reading = false
export let active = true
const send = createEventDispatcher<{ archive: undefined; read: number }>()
type Page =
  | 'title'
  | 'reset'
  | 'help'
  | 'map'
  | 'brief'
  | 'lock'
  | 'flight'
  | 'loss'
  | 'choice'
  | 'receipt'
  | 'tray'
  | 'counter'
  | 'credits'
let page: Page = 'title'
let back: Page = 'title'
let main: HTMLDivElement
let ticket = blankTicket()
let order = routes[0]
let run: Run
let storage = true
let audio = false
let answer: string[] = []
let lights = 0
let hint = ''
let ending = 0
let mounted = false
let error = ''
let departure = ''
let relayMessage = ''
let returnFocus: HTMLElement | null = null
const gifts = { meal: 'Full rations', patch: 'Full repairs', range: 'Wider pickup', sauce: '+6 sauce' }
$: sector = actOf(order)
$: node = orderFor(graph, order.id)
$: done = ticket.cleared.includes(order.id)
$: echo =
  node?.retrocausalTargetIndex != null ? charted.get(graph.nodes[node.retrocausalTargetIndex].id) : null
$: cleared = ticket.cleared.includes(pass(4).id)
$: available = canFly(ticket, order)
$: lock = order.lock
$: portrait = faces[order.voice]
$: result = order.choice?.[ticket.choices[order.id]]
$: pending = acts[sector].filter((o) => !o.optional && !o.boss && !ticket.cleared.includes(o.id)).length
$: if (!reading && returnFocus) {
  returnFocus.focus({ preventScroll: true })
  returnFocus = null
}

function save() {
  if (practice) return
  const snapshot = JSON.stringify(ticket)
  try {
    localStorage.setItem(saveKey, snapshot)
    unsaved = null
    storage = true
  } catch {
    // Keep the last dock across trips into the free archive, even if storage is full.
    unsaved = snapshot
    storage = false
  }
}
function go(where: Page) {
  page = where
  relayMessage = ''
  if (where === 'help') audio = readSiteAudioEnabledPreference()
  if (where === 'flight') return
  tick().then(() => {
    if (!main) return
    main.scrollTop = 0
    main.focus({ preventScroll: true })
  })
}
function read() {
  if (node && !node.isRedacted) {
    returnFocus = document.activeElement as HTMLElement
    send('read', node.index)
  }
}
function chart(o = nextStop(ticket)) {
  if (practice) return send('archive')
  order = o
  go('map')
}
function start() {
  order = routes[0]
  ticket = blankTicket()
  save()
  go('brief')
}
function begin() {
  if (order.lock && !done) {
    lights = startLights(order)
    answer = []
    hint = ''
    go('lock')
  } else fly()
}
function fly() {
  run = launch(order, ticket)
  if (order.distance) go('flight')
  else finish(run)
}
function finish(flight: Run) {
  if (flight.outcome && flight.outcome !== 'Docked') {
    go('loss')
    return
  }
  if (order.choice && !done) go('choice')
  else record(0)
}
function record(choice: number) {
  departure = ticket.last
  ticket = run.ticket
  dock(ticket, order, choice)
  save()
  go('receipt')
}
function relay() {
  if (lightRelay(ticket, order)) {
    ticket = ticket
    relayMessage = 'Kitchen online. Repairs complete. Your pantry is full and food lasts longer.'
    save()
  }
}
function pressKey(label: string) {
  if (!lock) return
  if (label !== lock.sequence[answer.length]) {
    hint = 'Signal lost. Start again.'
    answer = []
    return
  }
  hint = ''
  answer = [...answer, label]
  if (answer.length === lock.sequence.length) fly()
}
function setLamp(n: number) {
  hint = ''
  lights = toggle(lights, n)
  if (lights === 31) fly()
}
function conclude(i: number) {
  ending = i
  if (!ticket.endings.includes(i)) ticket.endings = [...ticket.endings, i]
  save()
  go('credits')
}
async function sound() {
  try {
    const manager = await loadSiteAudioManager()
    audio = !readSiteAudioEnabledPreference()
    manager.setEnabled(audio)
    if (audio) {
      await manager.unlockFromGesture()
      ;(await loadSiteSfxManager()).play('confirm')
    }
  } catch {
    error = 'Audio unavailable'
  }
}
function input(e: KeyboardEvent) {
  if (reading || !active || page === 'flight' || e.altKey || e.metaKey || e.ctrlKey || !main) return
  if (
    e.target instanceof HTMLElement &&
    e.target.closest('a,button,input,textarea') &&
    !main.contains(e.target)
  )
    return
  if (e.key === 'Escape') {
    e.preventDefault()
    if (page === 'help' || page === 'tray') go(back)
    else if (page === 'map' || page === 'reset') go('title')
    else if (page === 'brief' || page === 'loss' || page === 'receipt') chart()
    else if (page === 'lock') go('brief')
    return
  }
  const buttons = Array.from(main.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
  const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
  if (e.key.startsWith('Arrow') && buttons.length) {
    const dir = ['ArrowUp', 'ArrowLeft'].includes(e.key) ? -1 : 1
    buttons[i < 0 ? 0 : (i + dir + buttons.length) % buttons.length].focus()
    e.preventDefault()
  } else if (i < 0 && (e.key === 'Enter' || e.key === ' ') && !(e.target instanceof HTMLAnchorElement)) {
    e.preventDefault()
    if (!e.repeat) (main.querySelector<HTMLButtonElement>('button.sb-hot') || buttons[0])?.click()
  }
}
onMount(() => {
  try {
    ticket = decodeTicket(unsaved ?? localStorage.getItem(saveKey))
    storage = unsaved === null
  } catch {
    storage = false
  }
  audio = readSiteAudioEnabledPreference()
  if (audio) void loadSiteSfxManager().catch(() => {})
  if (practice && charted.has(practice)) {
    order = charted.get(practice)!
    ticket = blankTicket()
    go('brief')
  }
  mounted = true
})
</script>
<svelte:window on:keydown={input}/>
<div class="sb-game" data-timeline-interactive data-voyage={page} bind:this={main} tabindex="-1" inert={reading}>
  {#if page==='flight'}
    <TimelinePilot {run} {reduced} {storage} active={active&&!reading} on:finish={e=>finish(e.detail)}
      on:read={read} on:exit={()=>chart(order)} />
  {:else}
    <div class="sb-layout" class:sb-chart={page==='map'} class:sb-final={page==='credits'||page==='counter'}>
      <TimelineVoyageArt title={page==='title'} origin={page==='brief'&&order.id==='timeline'} chart={page==='map'}
        closing={page==='credits'||page==='counter'} {sector} {ticket} {departure} {reduced} selected={order}
        choose={o=>{order=o;relayMessage=''}} />
      {#if page==='title'}
        <section class="sb-title" aria-label="Snack Box" data-timeline-title-screen>
          <div class="sb-kicker">MegaMeal presents</div>
          <img src={url('/assets/sprites/timeline/snack-title.webp')} width="456" height="300" alt="Snack Box" />
          <div class="sb-sub">The last order</div>
          <div class="sb-menu">
            <button type="button" class="sb-hot" disabled={!mounted}
              on:click={()=>ticket.cleared.length?(cleared?go('counter'):chart()):start()}>
              {cleared?'Return to the counter':ticket.cleared.length?'Continue · Act '+(actOf(nextStop(ticket))+1):'Start delivery'}
            </button>
            {#if cleared}<button type="button" on:click={()=>chart()}>Revisit signals</button>{/if}
            <button type="button" on:click={()=>{back='title';go('help')}}>How to play</button>
            <button type="button" on:click={()=>send('archive')}>Explore archive</button>
            {#if ticket.cleared.length}<button type="button" on:click={()=>go('reset')}>New ticket</button>{/if}
          </div>
        </section>
        <a class="sb-home" href={url('/')}>‹ MegaMeal</a>
      {:else}
        <section class="sb-card">
          {#if page==='map'}
            <div class="sb-actions sb-acts">
              {#each eras as era,i}
                <button type="button" aria-label={era} title={era} disabled={i>0&&!ticket.cleared.includes(pass(i-1).id)}
                  aria-pressed={sector===i} on:click={()=>chart(acts[i].find(o=>!o.optional&&!ticket.cleared.includes(o.id))||acts[i][0])}>{['I','II','III','IV','V'][i]}</button>
              {/each}
            </div>
            <div class="sb-kicker">{eras[sector]} · {pending?pending+' to gate':'Gate open'}</div>
            <h2>{order.name}</h2>
            {#if node && !node.isRedacted}<div class="sb-meta">Year {node.year>=1e9?formatTimelineYear(node.year,{prefix:''}):node.year.toLocaleString('en-US')}</div>{/if}
            <p>{order.boss || (order.optional?'Optional signal':order.distance?guide[order.flight][0]:'Transmission')}
              {order.lock?' · Puzzle':''} {done?' · Recovered':''}</p>
            <p class="sb-meta">Hull {ticket.hull} · Shield {ticket.shield} · Food {Math.ceil(ticket.food)}% · Sauce {ticket.sauce}</p>
            <div class="sb-actions">
              {#if available}
                <button class="sb-hot" type="button" on:click={()=>go('brief')}>{done?'Revisit':'Tune in'}</button>
              {:else}
                <button class="sb-hot" type="button" on:click={()=>chart()}>Find next stop</button>
              {/if}
              <button type="button" on:click={()=>{back='map';go('tray')}}>Ticket {ticket.cleared.length}/{routes.length}</button>
              <button type="button" on:click={()=>go('title')}>Menu</button>
            </div>
            {#if !available}<p>{!ticket.cleared.includes('explainer')?'Take the first delivery to open the chart.':'Recover the numbered signals before approaching the gate.'}</p>{/if}
            {#if done}
              <p>{result?.[1] || receipts[order.id]}</p>
              {#if order.id==='timeline' && ticket.endings.includes(0)}<p>Somebody already took care of the tip. In the silence after the blast you hear a chair scrape.</p>{/if}
              {#if order.id==='crateclip-xl-commercial' && ticket.endings.includes(1)}<p>There’s a new plaque by the shelf. RW-78, Employee of Infinity.</p>{/if}
              {#if order.id==='timeline' && ticket.endings.includes(2)}<p>Before the first recorded sound, the spectrograph picks up the tearing of a ticket.</p>{/if}
              {#if echo}<button type="button" on:click={()=>echo && chart(echo)}>{node?.retrocausalLabel} → {echo.name}</button>{/if}
              {#if !node?.isRedacted && !ticket.relays.includes(order.id)}
                <button type="button" disabled={ticket.sauce<10} on:click={relay}>Light kitchen · 10 sauce</button>
              {/if}
            {/if}
          {:else if page==='brief'}
            <div class="sb-kicker">{practice?'Archive practice':order.id==='timeline'?'Time zero · Big Bang':eras[sector]}</div>
            <h2>{order.name}</h2>
            <div class="sb-message">
              {#if portrait!=null}
                <div class="sb-face"><img alt="" src={url('/assets/sprites/timeline/crew.webp')}
                  style:left={-100*(portrait%3)+'%'} style:top={-100*Math.floor(portrait/3)+'%'} /></div>
              {/if}
              <div><b>{order.voice}</b><p>{order.line}</p></div>
            </div>
            {#if node?.redactedHint}<p>{node.redactedHint}</p>{/if}
            {#if order.distance}
              <p><b>{order.boss||guide[order.flight][0]}</b> · Catch {order.need} glowing supplies. {guide[order.flight][1]}
                {order.boss && order.flight!=='watch'?'Dodge the striped strikes.':''}</p>
              {#if order.id==='explainer'}<p>Steer with drag or arrows. Dock in the gold ring. Space pulses. Shift boosts and burns more food. Esc pauses.</p>{/if}
            {/if}
            <div class="sb-actions">
              <button type="button" class="sb-hot" on:click={begin}>{order.lock&&!done?'Decode':order.distance?'Launch':'Receive signal'}</button>
              {#if order.id!=='timeline'}<button type="button" on:click={()=>chart(order)}>{practice?'Archive':'Chart'}</button>{/if}
              <button type="button" on:click={()=>{back='brief';go('help')}}>Controls</button>
            </div>
          {:else if page==='lock' && lock}
            <div class="sb-kicker">Signal lock</div><h2>{order.name}</h2>
            <p>{order.line}</p><p><b>{lock.hint}</b></p>
            <div class="sb-actions">
              {#if lock.sequence.length}
                {#each lock.keys || [...lock.sequence.slice(2),lock.sequence[1],lock.sequence[0]] as key}
                  <button type="button" on:click={()=>pressKey(key)}>{key}</button>
                {/each}
              {:else}
                {#each [0,1,2,3,4] as n}
                  <button type="button" aria-pressed={!!(lights&(1<<n))} on:click={()=>setLamp(n)}>{n+1} {lights&(1<<n)?'★':'○'}</button>
                {/each}
              {/if}
            </div>
            <p role="status">{answer.join(' / ')} {hint}</p>
            <div class="sb-actions">
              <button type="button" on:click={()=>hint='Next · '+(lock?.sequence.length?lock.sequence[answer.length]:switches(lights)[0]+1)}>Hint</button>
              <button type="button" on:click={()=>go('brief')}>Back</button>
            </div>
          {:else if page==='choice' && order.choice}
            <div class="sb-kicker">Add to the ticket</div><h2>{order.name}</h2>
            <p>{order.line}</p>
            <div class="sb-menu">
              {#each order.choice as option,i}<button type="button" on:click={()=>record(i)}>{option[0]} · {gifts[option[2]]}</button>{/each}
            </div>
          {:else if page==='receipt'}
            <div class="sb-kicker">{practice?'Practice complete':storage?'Docked · Saved':'Docked'} {order.artifact?' · '+order.artifact:''}</div>
            <h2>{order.name}</h2>
            {#if result}<p><b>{result[1]}</b></p>{/if}
            <p>{receipts[order.id]}</p>
            {#if order.distance}<p class="sb-meta">{run.count} salvaged · {run.hits} hits · {Math.floor(run.time)}s</p>{/if}
            <div class="sb-actions">
              <button class="sb-hot" type="button" on:click={()=>practice?send('archive'):order===pass(4)?go('counter'):chart()}>
                {practice?'Return to archive':order===pass(4)?'Take a seat':'Star chart'}</button>
              {#if !practice && order.distance && !ticket.relays.includes(order.id) && !node?.isRedacted}
                <button type="button" disabled={ticket.sauce<10} on:click={relay}>Light kitchen · 10 sauce</button>
              {/if}
            </div>
          {:else if page==='loss'}
            <div class="sb-kicker">Signal lost · {order.name}</div><h2>{run.outcome}</h2>
            <p>{run.outcome==='Starved'?'Boost consumes extra food. Catch the fries, chili and snacks inside blue rings.':'A pulse clears debris. Gates and striped strikes cut through it. Aim for the gaps.'}</p>
            <p>{Math.floor(Math.min(1,run.travel/order.distance)*100)}% traveled · {run.count}/{order.need} supplies · Cargo rolled back</p>
            <div class="sb-actions"><button type="button" class="sb-hot" on:click={fly}>Retry flight</button>
              <button type="button" on:click={()=>chart(order)}>{practice?'Archive':'Chart'}</button></div>
          {:else if page==='help'}
            <div class="sb-kicker">Snack Box · Pilot manual</div><h2>Keep the order warm</h2>
            <p>Recover numbered signals in any order. A question mark is optional. The last stop in each act is a creature too big to fight.</p>
            <p>Steer with WASD, arrows or drag. Space pulls in cargo and clears nearby rocks. Hold Shift for boost. Escape pauses. Use Tab or arrows and Enter in menus.</p>
            <p>Collect glowing supplies before you run out of food. Blue cells repair shields. The next hit after shields fail takes hull. Zero hull or food ends the run.</p>
            <p>Spend 10 Quantum Sauce at a cleared star for repairs, rations and slower hunger. Enter the gold ring to dock and save on this device.</p>
            <div class="sb-actions"><button type="button" class="sb-hot" on:click={()=>go(back)}>Back</button>
              <button type="button" on:click={sound}>Site audio · {audio?'On':'Off'}</button></div>
          {:else if page==='tray'}
            <div class="sb-kicker">Paid in full · {Math.floor(ticket.seconds/60)} min flown</div>
            <h2>Please bring a chair</h2>
            <p>Large fries, no salt. Perfect Mary, no pickles. Make it a double.</p>
            <p>{ticket.relays.length} kitchens · {ticket.endings.length}/3 endings</p>
            <button type="button" class="sb-hot" on:click={()=>go(back)}>Back</button>
            {#each ticket.cleared as id}
              {@const stop=charted.get(id)}
              {#if stop}
                <p><b>{ticket.relays.includes(id)?'★ ':''}{stop.name}</b> {stop.artifact || ''} {stop.choice?.[ticket.choices[id]]?.[0] || ''}</p>
                {#if ticket.relays.includes(id)}<p>{receipts[id]}</p>{/if}
              {/if}
            {/each}
          {:else if page==='counter'}
            <div class="sb-kicker">RW-78 · End of service</div><h2>Is the chair for me?</h2>
            <p>Two names. The drink was hers. The fries were mine. It says I can sit when everyone’s been served.</p>
            <p>{ticket.choices['crateclip-xl']?'The driver breaks open the biggest fry. The center is still plain.':'The driver sets down a bag of unsalted fries.'}
              {ticket.choices['puppy-rescue-rations']?' RW-78 asks her to read the label on the tin aloud.':''}</p>
            <div class="sb-menu">
              {#each endings as scene,i}<button type="button" on:click={()=>conclude(i)}>{scene.title}{ticket.endings.includes(i)?' ✓':''}</button>{/each}
            </div>
          {:else if page==='credits'}
            <div class="sb-kicker">The last order · {ticket.endings.length}/3</div><h2>{endings[ending].name}</h2>
            <p>{endings[ending].line}</p>
            {#if ending===2}
              <p>{ticket.choices['timelines/spork-uprising']?'The substitute recipe rides the signal.':'The river runs through the old kitchen again on the restored map.'} Voss’s voice track stays blank.</p>
            {:else if ending===0}
              <p>“There’s a bit of every one of them in this towel.” Garfunkel reaches for the loose thread. Merkin holds it down. They carry it together.</p>
            {/if}
            <p class="sb-gold">{'★'.repeat(ticket.relays.length)}</p>
            <p>{ticket.relays.length} kitchen lights · {ticket.cleared.length} signals · {Math.floor(ticket.seconds/60)} min flown</p>
            <div class="sb-actions"><button class="sb-hot" type="button" on:click={()=>go('title')}>Title screen</button>
              <button type="button" on:click={()=>go('counter')}>Another interval</button></div>
          {:else if page==='reset'}
            <h2>Replace this ticket?</h2><p>This erases your voyage on this device. Your archive visits stay saved.</p>
            <div class="sb-actions"><button type="button" class="sb-hot" on:click={()=>go('title')}>Keep ticket</button>
              <button type="button" on:click={start}>Replace ticket</button></div>
          {/if}
          {#if relayMessage}<p role="status">{relayMessage}</p>{/if}
          {#if (page==='brief'||page==='receipt'||page==='map') && node && !node.isRedacted}
            <button type="button" class="sb-source" on:click={read}>Archive · {node.title} ↗</button>
            {#if node.id==='first-contact-manual'}<a href={url('reader/first-contact-manual/')} target="_blank" rel="noopener">Open manual ↗</a>{/if}
          {/if}
        </section>
      {/if}
    </div>
    {#if !storage||error}<div class="sb-error" role="status">{error||'Storage unavailable · Keep this page open'}</div>{/if}
  {/if}
</div>
