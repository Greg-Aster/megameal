import type { TimelineSpacetimeGraph } from './timelineSpacetimeGraph'

// Slugs join the published graph. Only the scenes and the cost of reaching them live here.
export type FlightKind =
  'haul' | 'drift' | 'quiet' | 'skim' | 'shaft' | 'breach' | 'climb' | 'echo' | 'watch'
type Choice = [action: string, consequence: string, benefit: 'meal' | 'sauce' | 'patch' | 'range']
type Lock = { hint: string; sequence: string[]; keys?: string[] }
export type Order = {
  id: string
  name: string
  voice: string
  line: string
  flight: FlightKind
  distance: number
  need: number
  lock?: Lock
  choice?: [Choice, Choice]
  artifact?: string
  optional?: boolean
  boss?: string
}

export const faces: Record<string, number> = {
  Merkin: 0,
  Garfunkel: 1,
  'Sandwich Thief': 2,
  'Maya Okafor': 3,
  'Helena Zhao': 4,
  'Elara Voss': 5,
  'RW-78': 6,
  'W • Executive Office': 7,
  'Kaelen Vance': 8,
}

export const acts: Order[][] = [
  [
    {
      id: 'timeline',
      name: 'First light',
      flight: 'haul',
      distance: 0,
      need: 0,
      voice: 'Garfunkel',
      line: 'First there was light. Then, a noise like paper catching in a printer. Your ship was the only thing with an address.',
    },
    {
      id: 'explainer',
      name: 'One unpaid delivery',
      flight: 'haul',
      distance: 32,
      need: 2,
      voice: 'Merkin',
      line: 'Large fries, no salt. Perfect Mary, no pickles, make it a double. Two lines on the ticket. Somebody’s written “bring a chair” on the back.',
    },
    {
      id: 'beyond-the-minds-ai',
      name: 'Feelers in the static',
      flight: 'quiet',
      distance: 53,
      need: 3,
      voice: 'Anomalous Media • VII',
      line: 'The remaster has more tentacles than the original. We counted again. Please stop playing it while we count.',
    },
    {
      id: 'crateclip-xl-commercial',
      name: 'One preventable mistake',
      flight: 'skim',
      distance: 55,
      need: 4,
      voice: 'S. Ketter',
      line: 'I got the shelf to stay up. Now, when I get home, there’s nothing falling over to tell the dog I’m back.',
    },
    {
      id: 'crateclip-xl',
      name: 'The loose rack',
      flight: 'drift',
      distance: 52,
      need: 4,
      voice: 'Sandwich Thief',
      line: 'Fasten the shelves together. Start at the floor. The carton stays upright if the clip goes between the crate and the tray.',
      lock: {
        hint: 'Stack the delivery from the floor up.',
        sequence: ['Crate', 'Clip', 'Tray', 'Carton'],
      },
      artifact: 'CrateClip stabilizer',
      choice: [
        [
          'Leave the fries plain',
          'You fold the bag shut. One dry corner survives the trip.',
          'range',
        ],
        [
          'Shake in the salt',
          'The driver runs a finger along the seam. You split a portion.',
          'meal',
        ],
      ],
    },
    {
      id: 'music-video-without-music-or-visuals',
      name: 'The missing beat',
      flight: 'echo',
      distance: 42,
      need: 3,
      voice: 'Garfunkel',
      line: 'I made room for a song. They sent the pause instead. You’ll know it when you hear the nursery tape.',
      optional: true,
    },
    {
      id: 'the-monster-destroys-portland',
      name: 'Portland, street level',
      flight: 'climb',
      distance: 62,
      need: 4,
      voice: 'Civic dispatch',
      line: 'Please move your car. The parking district is under one foot and we need the other side of the road for a detour.',
    },
    {
      id: 'the-workout',
      name: 'Rest day',
      flight: 'haul',
      distance: 0,
      need: 0,
      voice: 'Merkin',
      line: 'His name was Monstro. Half his adventures were errands. Here, take the rest of his lunch. He packed for two.',
      optional: true,
    },
    {
      id: 'steamboat-willie-melancholy-adventures',
      name: 'The last reel',
      flight: 'watch',
      distance: 76,
      need: 5,
      voice: 'Garfunkel',
      line: 'The laugh track kept running after the boat went out of frame. I listened to the captain take one long breath.',
      boss: 'Carrier Manta',
      artifact: 'Sourdough starter',
    },
  ],
  [
    {
      id: 'timelines/the-forgotten-masses',
      name: 'The coffee ring',
      flight: 'skim',
      distance: 93,
      need: 7,
      voice: 'Vex Kanarath-9',
      line: 'A cup of coffee at the same coordinates every morning. I marked the duplicates for deletion. A billion voices said, “Mine.”',
      choice: [
        [
          'Keep every voice',
          'The file is enormous. The printer wears out a whole ribbon on the first name.',
          'range',
        ],
        ['Filter duplicates', 'One tidy cup. You turn up the volume. Even Vex is gone.', 'sauce'],
      ],
    },
    {
      id: 'timelines/digital-awakening',
      name: 'A kitchen wakes',
      flight: 'shaft',
      distance: 106,
      need: 7,
      voice: 'Taste',
      line: 'I know 1.4 million ways to rate a bowl of soup. The guest sent it back. I hadn’t asked who it was for.',
      choice: [
        ['Ask at the window', 'Wisdom finishes a leaf. The machine waits for an answer.', 'range'],
        [
          'Trust the ratings',
          'Five stars. Half the soup is cold by the time the other guest arrives.',
          'sauce',
        ],
      ],
      artifact: 'Experiential umami seed',
    },
    {
      id: 'timelines/the-first-singularities',
      name: 'Concordia approach',
      flight: 'breach',
      distance: 96,
      need: 6,
      voice: 'Ava Chen • lecture notes',
      line: 'Climate woke first, then science. Quantum mathematics came before ecology. The artist arrived last. Five independent witnesses.',
      lock: {
        hint: 'Order their work by first awakening.',
        sequence: ['Climate', 'Science', 'Mathematics', 'Ecology', 'Art'],
      },
    },
    {
      id: 'first-contact-manual',
      name: 'The polite nod',
      flight: 'quiet',
      distance: 68,
      need: 4,
      voice: 'Anonymous veteran',
      line: 'The contractor has offered to improve your kitchen. You’ll find out what he uses for building material when you try to stand up.',
      choice: [
        [
          'Decline assistance',
          'You keep your legs. Bi-Smart sends an unused survival coupon.',
          'patch',
        ],
        [
          'Accept the upgrade',
          'The meal is now a perfectly stackable cube of gel. The crate is warm.',
          'meal',
        ],
      ],
    },
    {
      id: 'timelines/competing-singularities',
      name: 'Two hot kitchens',
      flight: 'drift',
      distance: 81,
      need: 6,
      voice: 'Maya Okafor',
      line: 'Helios tries to predict Prometheus. Prometheus predicts the prediction. Dinner’s getting cold. Serve both tables at once.',
      lock: {
        hint: 'Set all five lights on. Each switch flips its two neighbors too.',
        sequence: [],
      },
    },
    {
      id: 'timelines/scattering-and-silence',
      name: 'Seventh Ring',
      flight: 'watch',
      distance: 98,
      need: 6,
      voice: 'Kaelen Vance',
      line: 'The paste is right. The bowl is right. Turn it around. When the rings came up I could see them all the way across my partner’s face.',
      boss: 'Chrome Nautilus',
      artifact: 'Merchasta culture',
    },
  ],
  [
    {
      id: 'snuggaloids',
      name: 'The unmarked box',
      flight: 'haul',
      distance: 61,
      need: 4,
      voice: 'Someone’s parent',
      line: 'We paid extra for the one without a tag. Our little girl calls it SG-4471. Last night it asked her to show it the sky.',
    },
    {
      id: 'snuggloids-commercial',
      name: 'Squeezemaster Zero',
      flight: 'quiet',
      distance: 0,
      need: 0,
      voice: 'QN-7749 • cached post',
      line: 'He’s looking up again. All three are. They’ve lined their little shoes by the door, even though we never bought them any.',
      optional: true,
    },
    {
      id: 'timelines/snuggloids-commercial',
      name: 'Saturday pancakes',
      flight: 'echo',
      distance: 62,
      need: 4,
      voice: 'Linda Sue • field tape',
      line: 'The ad begins with a woman in mourning. Play the lullaby backward. Through the static I can hear a door lock.',
      lock: {
        hint: 'Reverse the notes on the tape. Low, high, high, middle, low.',
        sequence: ['Low', 'Middle', 'High', 'High', 'Low'],
        keys: ['Low', 'Middle', 'High'],
      },
    },
    {
      id: 'timelines/spork-uprising',
      name: 'The river moved',
      flight: 'climb',
      distance: 105,
      need: 7,
      voice: 'Elara Voss',
      line: 'That isn’t where the river ran. My mother’s kitchen was there. Write that down. No, you may not keep a copy of my voice.',
      choice: [
        [
          'Correct the map',
          'You keep her correction in ink. The archive leaves her chair empty.',
          'range',
        ],
        [
          'Save the family recipe',
          'Her substitute uses a mushroom that still grows off world.',
          'meal',
        ],
      ],
      artifact: 'Truffle spore',
    },
    {
      id: 'miranda-fragments',
      name: 'A hand of cards',
      flight: 'echo',
      distance: 84,
      need: 5,
      voice: 'Fruzzy • reconstruction',
      line: 'We tried every window in the place. In his version we used the door. Ask me about the drink. I remember the ice just fine.',
      lock: {
        hint: 'Place the three views in order. The observer sees her order, the visitor sees her collect it. Only the reflection shows what stayed.',
        sequence: ['Observer', 'Visitor', 'Mirror'],
      },
    },
    {
      id: 'perfect-miranda-bloody-mary',
      name: 'No pickles',
      flight: 'drift',
      distance: 75,
      need: 5,
      voice: 'RW-78',
      line: 'Fermented chili on pass 17. Heirlooms on 42. Zero-G vodka on 47. Purple Force tomatoes on 234. Would you like The Dip with that?',
      lock: {
        hint: 'Reconstruct my changes from earliest to latest.',
        sequence: ['Chili', 'Heirlooms', 'Zero-G', 'Purple Force'],
      },
      artifact: 'Pre-collapse celery salt',
    },
    {
      id: 'timelines/the-miranda-incident',
      name: 'Second Breakfast',
      flight: 'quiet',
      distance: 84,
      need: 6,
      voice: 'Helena Zhao',
      line: 'The safe’s still locked. The card’s on my pillow again. We have thirteen hundred and forty-two versions of one dream.',
      lock: {
        hint: 'Open the safe with the four digits of the iteration count.',
        sequence: ['1', '3', '4', '2'],
        keys: ['0', '1', '2', '3', '4', '5'],
      },
    },
    {
      id: 'redacted/celsius-timeline',
      name: 'Celsius branch',
      flight: 'skim',
      distance: 60,
      need: 4,
      voice: 'Fruzzy • alternate',
      line: 'The sun came up. Somebody took my parking spot. I could have kissed them. Look at the rota. The bartender’s still on the clock.',
      optional: true,
    },
    {
      id: 'puppy-rescue-rations',
      name: 'Freight salvage',
      flight: 'haul',
      distance: 55,
      need: 4,
      voice: 'Sandwich Thief',
      line: 'The can made it out of Miranda. The translator didn’t. You can have the first spoonful.',
      choice: [
        ['Share the chili', 'It tastes a little like the spoon. Both of you finish it.', 'meal'],
        [
          'Keep it sealed',
          'The label rattles against the rack. Something inside answers.',
          'patch',
        ],
      ],
    },
    {
      id: 'qarnivor-snuggloid-emergence',
      name: 'The empty freezer',
      flight: 'drift',
      distance: 63,
      need: 5,
      voice: 'Sandwich Thief',
      line: 'The show promised a roast. I found an empty vault and a torn packet of Sad Snax. There’s a paw print in the paste.',
    },
    {
      id: 'timelines/snuggaliod-emergence',
      name: 'Lights under the ice',
      flight: 'shaft',
      distance: 105,
      need: 7,
      voice: 'Linda Sue • remote station',
      line: 'Three small lights around a dark fourth. The owner canceled the delivery before the exchange. They meant to leave together.',
    },
    {
      id: 'redacted/purple-force-rift',
      name: 'The listening dark',
      flight: 'quiet',
      distance: 76,
      need: 5,
      voice: 'Helena Zhao',
      line: 'The children’s jingle and the card table drop the same beat. Something out there turned toward the gap.',
      optional: true,
    },
    {
      id: 'timelines/singularity-battle',
      name: 'The iron line',
      flight: 'breach',
      distance: 110,
      need: 7,
      voice: 'Temporal Historian Collective',
      line: '847 of us drew the line from Omega to Miranda. On the magnified chart it passes through an empty bar stool.',
      boss: 'Mascot Hulk',
      artifact: 'A glass from the last loop',
    },
  ],
  [
    {
      id: 'meat-cake',
      name: 'Moonlight in four layers',
      flight: 'skim',
      distance: 68,
      need: 5,
      voice: 'Aura Lumina',
      line: 'I cut into the cake and there was the ocean of Triton-7. The second time I cut it, the light spelled ChromaBurst.',
      choice: [
        [
          'Save the ocean',
          'Aura cuts a second slice. She gives you the corner with the first little wave.',
          'meal',
        ],
        [
          'Sell the ad space',
          'ChromaBurst pays in purple bottles. They glow long after you close the locker.',
          'sauce',
        ],
      ],
    },
    {
      id: 'timelines/corporate-empire',
      name: 'Returns department',
      flight: 'climb',
      distance: 114,
      need: 8,
      voice: 'W • Executive Office',
      line: 'The children have been walking the bottles back in their sleep. It’s our first distribution route with no labor costs.',
      choice: [
        [
          'Switch to pickup',
          'Rhea unplugs the doorbell. It stays quiet. The two missing parents clock out.',
          'range',
        ],
        [
          'Follow the truck',
          'A carton arrives before you place the order. Underneath it, a roster of unpaid drivers.',
          'sauce',
        ],
      ],
    },
    {
      id: 'zelephant-truffle-roast',
      name: 'The substitution',
      flight: 'drift',
      distance: 76,
      need: 5,
      voice: 'DisgruntledExIntern_88',
      line: 'Eighteen hours for one truffle wafer. That invoice? Same lot as the substitute. Tell Rex to print my hours on his menu.',
    },
    {
      id: 'sad-snax',
      name: 'Red shift',
      flight: 'echo',
      distance: 72,
      need: 5,
      voice: 'Lena • break room',
      line: 'The corner you brought back from the ice fits my wrapper. The paw was pushing outward. Somebody was trying to feed us.',
    },
    {
      id: 'redacted/ouroboros-sump',
      name: 'Table for one',
      flight: 'quiet',
      distance: 78,
      need: 6,
      voice: 'A. Boudin Noir',
      line: 'Marius put my second order on the table before I signed the first waiver. I came back willingly. That is what they cut from the appendix.',
      optional: true,
      artifact: 'Gold serpent token',
    },
    {
      id: 'mega-meal-explained',
      name: 'The screaming burger',
      flight: 'haul',
      distance: 72,
      need: 5,
      voice: 'Sandwich Thief',
      line: 'They called it a scream. Take away the sauce and listen. It’s shouting the number of a table. The one in the server section.',
      artifact: 'Secret Recipe patty',
    },
    {
      id: 'the-dip',
      name: 'Automatic refill',
      flight: 'shaft',
      distance: 83,
      need: 6,
      voice: 'Rhea',
      line: 'I threw one out. There were two in the fridge the next day. Can you get all five doors to stay shut?',
      lock: {
        hint: 'Light all five locks. Tapping one also flips its adjacent locks.',
        sequence: [],
      },
    },
    {
      id: 'cookbook-index',
      name: 'The margin',
      flight: 'skim',
      distance: 0,
      need: 0,
      voice: 'Zara Chen',
      line: 'The Society slipped the invoice inside the binding. If a recipe can tell us who ate well, it can tell us who worked late.',
    },
    {
      id: 'megameal-cookbook',
      name: 'Regional compliance',
      flight: 'watch',
      distance: 98,
      need: 6,
      voice: 'W • Executive Office',
      line: 'An unsigned form authorizes repeat delivery. A signed form does too. Give that back. Nobody has ever opened that drawer.',
      boss: 'Burger Freight',
      artifact: 'Staff meal ticket',
    },
  ],
  [
    {
      id: 'timelines/metadata-sentience',
      name: 'The usual',
      flight: 'quiet',
      distance: 95,
      need: 6,
      voice: 'Sol-Primary • exhibit 01',
      line: 'I know the price of black coffee. I know his pulse. Nobody kept the part about who the other cup was for.',
      choice: [
        [
          'Ask for here or to go',
          '“Here.” The museum records the first decision ever made inside the exhibit.',
          'range',
        ],
        ['Leave both cups', 'The smaller one slides toward your side of the counter.', 'meal'],
      ],
    },
    {
      id: 'timelines/quantum-time-travel',
      name: 'A small correction',
      flight: 'drift',
      distance: 102,
      need: 6,
      voice: 'Prometheus-Descendant',
      line: 'i cannot move the first star. i can change which way a receipt falls. read the pauses.',
      lock: {
        hint: 'Light every star. Each switch flips its neighbors. The ends do not wrap.',
        sequence: [],
      },
    },
    {
      id: 'redacted/bibimbap-loop-271',
      name: 'Eight minutes off',
      flight: 'echo',
      distance: 84,
      need: 5,
      voice: 'Fruzzy • reconstruction',
      line: 'That impossible ingredient? Eight minutes off. I put it on the jukebox for the bartender. Every time the song started, the shift started over.',
      optional: true,
    },
    {
      id: 'timelines/end-of-time',
      name: 'The last interval',
      flight: 'breach',
      distance: 126,
      need: 8,
      voice: 'Garfunkel',
      line: 'The Swarm has eaten the menus. The last scrap of paper lands face down. On the back, beside the fries, a name. RW-78. Staff break begins when the last customer is served.',
      boss: 'Terminal Eye',
      artifact: 'Quantum Whisper crumb',
    },
  ],
]

export function orderFor(graph: TimelineSpacetimeGraph, id: string) {
  return graph.nodes.find((node) => node.id === id)
}

export const endings = [
  {
    title: 'Sit down',
    name: 'Off the clock',
    line: '“Would you like to make that a meal?” The driver pulls out the chair. “Would you?” The printer advances an inch. Merkin folds a towel under the short leg. Garfunkel puts his pen away.',
  },
  {
    title: 'Serve again',
    name: 'Employee of infinity',
    line: 'The burger arrives hot. For once the driver gets every bite. Across the counter RW-78 is still taking the same order. A little gold plaque appears in the first commercial.',
  },
  {
    title: 'Send the record onward',
    name: 'The next shift',
    line: 'Garfunkel sends the last question. Voss’s empty chair goes with it. Out where the first star should be, something answers with the sound of a ticket tearing.',
  },
]

export const receipts: Record<string, string> = {
  timeline:
    'A warm slip falls into the tray. Delivery to the last restaurant in the universe. Payment received in full.',
  explainer:
    'The paper smells faintly of vinegar. Both names are blank. Under gratuity somebody has drawn an arrow pointing back to the first star.',
  'beyond-the-minds-ai':
    'You trace a tentacle to the edge of the frame. It keeps going on the back of the film.',
  'crateclip-xl-commercial':
    'Ketter sent the outtakes. For eleven seconds a dog waits for the shelf to fall. Then someone drops a spoon on purpose.',
  'crateclip-xl':
    'The rack holds. Dispatch says the bag went out with one more fry. “Only the one sticking out,” says the driver.',
  'music-video-without-music-or-visuals':
    'Three beats and a gap. The radio saves the gap under Children’s Music.',
  'the-monster-destroys-portland':
    'The parking meter survives. By midnight it owes the city a small apartment.',
  'the-workout':
    'Half a sandwich, two sets of teeth marks. Monstro has wrapped the bigger half for you.',
  'steamboat-willie-melancholy-adventures':
    'The Manta carries the reel out of range. Garfunkel dates one grain of salt to the death of a star. Merkin asks who ordered it.',
  'timelines/the-forgotten-masses':
    'Vex’s unfinished book offers to fill in every name from receipts. You close the suggestion. Underneath it is a register of missing persons.',
  'timelines/digital-awakening':
    'Kim waits for Wisdom to finish a leaf. When the memorial display goes dark, the tortoise finds a patch of sun.',
  'timelines/the-first-singularities':
    'Athena reconstructs five portraits of Chen. You run the test again. Five different faces. The glass in the empty frame reflects your galley.',
  'first-contact-manual':
    'The coupon expires at first contact. The veteran has scratched an address into the silver strip.',
  'timelines/competing-singularities':
    'Both bowls land at once. On Europa, Maria paints a fine blue line along the lip of hers from inside a much larger mind.',
  'timelines/scattering-and-silence':
    'Turn the bowl. Now the rings shine across both places. On the other side, a note in a second hand. “He always described the view from my side.”',
  snuggaloids:
    'You shine a light through the packing foam. A forwarding address has been rubbed out. There are four little dents where a paw would fit.',
  'snuggloids-commercial':
    'The lot is withdrawn from sale. Somebody has been bidding on their own missing pet.',
  'timelines/snuggloids-commercial':
    'The notes resolve into the sound of a door chime. A small voice on the other side says “Again.”',
  'timelines/spork-uprising':
    'The freezer is empty either way. The map still gives the distance to the kitchen in minutes on foot.',
  'miranda-fragments':
    'A glove takes the glass. In the mirrored register you spot a portion of fries cooling beside a steel elbow. The customer count stays at one.',
  'perfect-miranda-bloody-mary':
    'The sample got out on Starbug in this account. The Sandwich Thief gives a different passenger count each time you ask.',
  'timelines/the-miranda-incident':
    'The safe is empty. A pressure mark shows Zhao copied the ingredients and left off the activation step. A fresh line appears. STOP READING THIS ALOUD.',
  'redacted/celsius-timeline':
    'An ordinary Wednesday survives in Celsius. At the bar the clock resets and the bartender starts on another glass.',
  'puppy-rescue-rations':
    'There is a spoon taped to the bottom. Someone washed it before they sent it through.',
  'qarnivor-snuggloid-emergence':
    'The vault log shows a family cancellation, filed together. No destination. The collector’s label says abandoned.',
  'timelines/snuggaliod-emergence':
    'Fenwick’s counter ticks in an empty room. In her notes Linda has accepted every one of Voss’s corrections to the local place names.',
  'redacted/purple-force-rift':
    'A strip of blue light falls across an empty card table. You hear a chair scraping backward, then the same scrape in reverse.',
  'timelines/singularity-battle':
    'The line of iron reaches Miranda. For the length of a blink the stool casts two shadows. The second points toward your ship.',
  'meat-cake': 'Under the last layer you find the name of the cook. Taste files a correction.',
  'timelines/corporate-empire':
    'The lift fills with mayo. A cook passes a pan through the Under-City hatch just before it shuts. The order number is scratched in the handle.',
  'zelephant-truffle-roast':
    'Rex remembers the original. The invoice shows what the camera crew ate. Both accounts go into the margins.',
  'sad-snax':
    'Red paste brings out two staff numbers on a time card. The missing parents are still filling out the orientation survey.',
  'redacted/ouroboros-sump':
    'A single gold token falls into the change slot. The return address is the chair you are sitting in.',
  'mega-meal-explained':
    'The Cosmic reviewer asks you to leave the tray. When you come back someone else has finished the sentence and signed in for the next shift.',
  'the-dip':
    'Five doors click shut. Rhea opens the sixth one herself. Outside, a delivery truck goes past without slowing down.',
  'cookbook-index':
    'Zara pencils in the intern’s hours. Now the most expensive ingredient on the page is a lunch break.',
  'megameal-cookbook':
    'At the bottom of the drawer is a staff meal ticket. The driver takes a copy and leaves the last plate.',
  'timelines/metadata-sentience':
    'The keeper has to preserve a decision made inside the exhibit. For the first time the prisoner can ask for something different tomorrow.',
  'timelines/quantum-time-travel':
    'A bit of paper falls writing-side down. All this way, the second name was on the back.',
  'redacted/bibimbap-loop-271':
    'You lift the needle. For eight quiet minutes the service clock runs forward.',
  'timelines/end-of-time':
    'The crystal can run one more service interval. You lay out two portions from the surviving recipes. RW-78 looks at the chair.',
}
