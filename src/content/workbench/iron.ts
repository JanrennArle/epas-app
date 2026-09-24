import type { Appliance } from '../../lib/workbench'

/**
 * The iron's plan outline, [x, z] in centimetres: a pointed nose at +x and a
 * broad, round-cornered heel. The soleplate and both bands of the cover are
 * lofted from this one outline, so the cover always follows the plate's point.
 */
const PLAN: [number, number][] = [
  [13.2, 0], [10, 2.3], [5.5, 4.4], [0, 5.4], [-6, 5.7], [-10.6, 5.5], [-12.2, 4.3], [-12.6, 2], [-12.7, 0],
  [-12.6, -2], [-12.2, -4.3], [-10.6, -5.5], [-6, -5.7], [0, -5.4], [5.5, -4.4], [10, -2.3],
]

/** A 1000 to 1200 W dry iron, side on: tip toward +x, cord out of the heel. */
export const iron: Appliance = {
  id: 'iron',
  name: 'Flat iron',
  moduleId: 'm4',
  teacherReviewed: false,
  camera: { position: [24, 17, 26], target: [-1, 4, 0] },
  fallbackActivity: 'flat-iron-parts',
  parts: [
    {
      id: 'soleplate',
      name: 'Soleplate',
      what: 'The flat, polished metal plate that touches the cloth.',
      does: 'Spreads the heat from the element evenly over the fabric and lets the iron glide.',
      base: true,
      explode: [0, 0, 0],
      shapes: [
        // The satin body with a small chamfer underneath, then the polished bevel on top.
        { shape: { kind: 'loft', outline: PLAN, samples: 96, layers: [[0, 0.975, 0.96, 0], [0.2, 1, 1, 0], [0.2, 1, 1, 0], [0.72, 1, 1, 0]] }, material: 'aluminium' },
        { shape: { kind: 'loft', outline: PLAN, samples: 96, layers: [[0.72, 1, 1, 0], [0.98, 0.99, 0.975, 0], [1.1, 0.978, 0.95, -0.05]] }, material: 'chrome' },
      ],
    },
    {
      id: 'element',
      name: 'Heating element',
      what: 'A coil of resistance wire sealed inside a metal tube and cast into the soleplate.',
      does: 'Turns electric current into heat. Nearly all of the iron\'s power is used here.',
      test: {
        setting: 'Resistance',
        probes: 'Across the two element terminals, with the wires to them disconnected.',
        healthy: 'A low, steady reading, roughly 40 to 55 ohms for a 1000 to 1200 W iron on 220 to 230 V.',
      },
      base: true,
      explode: [0, 1.5, 0],
      shapes: [
        { shape: { kind: 'tube', path: [[-9, 1.4, -3], [3, 1.4, -3], [7, 1.4, 0], [3, 1.4, 3], [-9, 1.4, 3]], radius: 0.4 }, material: 'steel' },
        { shape: { kind: 'cylinder', radiusTop: 0.3, radiusBottom: 0.3, height: 1.2 }, material: 'brass', position: [-9, 2, -3] },
        { shape: { kind: 'cylinder', radiusTop: 0.3, radiusBottom: 0.3, height: 1.2 }, material: 'brass', position: [-9, 2, 3] },
      ],
    },
    {
      id: 'thermostat',
      name: 'Thermostat',
      what: 'A switch built on a bimetallic strip, which bends as it warms.',
      does: 'Opens its contacts when the plate reaches the chosen temperature and closes them again as it cools, which is why the pilot lamp keeps turning on and off.',
      test: {
        setting: 'Continuity',
        probes: 'Across the two thermostat terminals, iron cold, dial turned to its highest setting.',
        healthy: 'Continuity, near 0 ohms. Turned fully to off, it reads open.',
      },
      explode: [0, 5, 0],
      shapes: [
        // Ceramic base, the bimetallic strip over it, two brass terminal screws, and
        // the adjusting spindle rising to the dial.
        { shape: { kind: 'box', size: [3.4, 0.8, 2.2], radius: 0.18 }, material: 'ceramic', position: [2.4, 1.6, 0] },
        { shape: { kind: 'box', size: [3.0, 0.12, 0.8], radius: 0.04 }, material: 'steel', position: [2.6, 2.1, 0] },
        { shape: { kind: 'lathe', profile: [[0, 0], [0.34, 0], [0.34, 0.14], [0.26, 0.24], [0, 0.26]], segments: 16 }, material: 'brass', position: [1.0, 2.0, 0.65] },
        { shape: { kind: 'lathe', profile: [[0, 0], [0.34, 0], [0.34, 0.14], [0.26, 0.24], [0, 0.26]], segments: 16 }, material: 'brass', position: [1.0, 2.0, -0.65] },
        { shape: { kind: 'cylinder', radiusTop: 0.22, radiusBottom: 0.22, height: 3.4 }, material: 'steel', position: [2.5, 3.8, 0] },
      ],
    },
    {
      id: 'dial',
      name: 'Temperature dial',
      what: 'The knob you turn to choose the fabric setting.',
      does: 'Turns the thermostat\'s adjusting spindle, which sets how far the strip must bend before it opens.',
      explode: [0, 7, 6],
      shapes: [
        // A fluted knob on the cover top, with a raised pointer bar across its face.
        { shape: { kind: 'knob', radius: 1.75, height: 1.25, flutes: 20, depth: 0.14 }, material: 'plastic-dark', position: [2.5, 5.25, 0] },
        { shape: { kind: 'box', size: [2.2, 0.22, 0.34], radius: 0.08 }, material: 'plastic-dark', position: [2.5, 6.55, 0] },
        { shape: { kind: 'box', size: [0.7, 0.06, 0.16] }, material: 'plastic-light', position: [3.25, 6.66, 0] },
      ],
    },
    {
      id: 'fuse',
      name: 'Thermal fuse',
      what: 'A one-time safety cut-out, with its temperature rating printed on the body.',
      does: 'Opens permanently if the iron overheats, for example if the thermostat contacts weld shut. It does not reset and must be replaced with one of the same rating.',
      test: {
        setting: 'Continuity',
        probes: 'Across the fuse\'s two leads, with one lead disconnected.',
        healthy: 'Continuity, near 0 ohms.',
      },
      explode: [0, 3, 6],
      shapes: [
        // A metal-cased cylinder with a sealed ceramic end, a lead out of each end.
        { shape: { kind: 'cylinder', radiusTop: 0.34, radiusBottom: 0.34, height: 1.3, segments: 16 }, material: 'aluminium', position: [-7.15, 2, 1.8], rotation: [0, 0, Math.PI / 2] },
        { shape: { kind: 'cylinder', radiusTop: 0.24, radiusBottom: 0.3, height: 0.4, segments: 16 }, material: 'ceramic', position: [-6.3, 2, 1.8], rotation: [0, 0, -Math.PI / 2] },
        { shape: { kind: 'tube', path: [[-7.8, 2, 1.8], [-8.9, 2, 2.1], [-9.6, 2.1, 2.8], [-9, 2.4, 3]], radius: 0.06 }, material: 'copper' },
        { shape: { kind: 'tube', path: [[-6.1, 2, 1.8], [-3.5, 2.3, 1.5], [-0.5, 2.3, 0.9], [1.0, 2.2, 0.65]], radius: 0.06 }, material: 'copper' },
      ],
    },
    {
      id: 'lamp',
      name: 'Pilot lamp',
      what: 'A small neon indicator lamp wired across the element.',
      does: 'Glows while the thermostat is feeding current to the element, so you can see when the iron is heating.',
      explode: [4, 6, 0],
      shapes: [
        // A domed lens in a dark bezel, set into the cover top in front of the dial.
        { shape: { kind: 'lathe', profile: [[0, 0], [0.62, 0], [0.62, 0.22], [0.5, 0.3], [0, 0.3]], segments: 24 }, material: 'plastic-dark', position: [5.0, 5.05, 0] },
        { shape: { kind: 'lathe', profile: [[0, 0], [0.44, 0], [0.44, 0.3], [0.36, 0.45], [0.2, 0.52], [0, 0.54]], segments: 24 }, material: 'led', position: [5.0, 5.05, 0] },
      ],
    },
    {
      id: 'terminal',
      name: 'Terminal block',
      what: 'A heat-proof ceramic block with screw terminals, at the heel of the iron.',
      does: 'Joins the supply cord to the iron\'s internal wiring, away from the hottest part of the plate.',
      explode: [-6, 3, 0],
      shapes: [
        // Ceramic block with a raised divider between two brass screw terminals.
        { shape: { kind: 'box', size: [2.4, 1, 3.2], radius: 0.18 }, material: 'ceramic', position: [-10.4, 1.8, 0] },
        { shape: { kind: 'box', size: [2.0, 0.5, 0.3], radius: 0.08 }, material: 'ceramic', position: [-10.4, 2.45, 0] },
        { shape: { kind: 'lathe', profile: [[0, 0], [0.38, 0], [0.38, 0.16], [0.3, 0.28], [0, 0.3]], segments: 16 }, material: 'brass', position: [-10.4, 2.3, -0.85] },
        { shape: { kind: 'lathe', profile: [[0, 0], [0.38, 0], [0.38, 0.16], [0.3, 0.28], [0, 0.3]], segments: 16 }, material: 'brass', position: [-10.4, 2.3, 0.85] },
      ],
    },
    {
      id: 'cord',
      name: 'Supply cord',
      what: 'The flexible two-core supply cord and the rubber sleeve that grips it where it enters.',
      does: 'Brings mains power in. The sleeve stops the cord bending sharply at the entry, where repeated flexing breaks the conductors.',
      test: {
        setting: 'Continuity',
        probes: 'From each plug pin to the matching conductor at the free end of the cord, flexing the cord near the entry as you watch.',
        healthy: 'Steady continuity on both conductors that does not flicker as the cord flexes, and none between the two.',
      },
      explode: [-9, 0, 0],
      shapes: [
        // The cord leaves the heel through a ribbed sleeve, drops to the bench and
        // curls round to a two-pin plug lying beside the iron.
        { shape: { kind: 'tube', path: [[-11, 2.3, 0], [-14.5, 2.4, 0], [-17.4, 1.5, 0.5], [-19.4, 0.5, 2.6], [-19.4, 0.45, 5.6], [-17.4, 0.45, 7.9], [-14.8, 0.8, 8.6]], radius: 0.42 }, material: 'rubber' },
        {
          shape: { kind: 'lathe', segments: 20, profile: [[0.01, 0], [0.95, 0], [0.95, 0.5], [0.8, 0.65], [0.84, 1.1], [0.7, 1.25], [0.74, 1.7], [0.62, 1.85], [0.66, 2.3], [0.55, 2.45], [0.58, 2.9], [0.5, 3.1], [0.01, 3.1]] },
          material: 'rubber', position: [-12.2, 2.35, 0], rotation: [0, 0, Math.PI / 2],
        },
        // Plug body, cord grip and the two flat pins.
        { shape: { kind: 'box', size: [2.6, 1.5, 2.3], radius: 0.4 }, material: 'plastic-dark', position: [-12.9, 0.8, 8.7] },
        { shape: { kind: 'cylinder', radiusTop: 0.7, radiusBottom: 0.5, height: 1.0, segments: 16 }, material: 'plastic-dark', position: [-14.6, 0.8, 8.65], rotation: [0, 0, -Math.PI / 2] },
        { shape: { kind: 'box', size: [1.7, 0.65, 0.16] }, material: 'brass', position: [-10.8, 0.8, 8.07] },
        { shape: { kind: 'box', size: [1.7, 0.65, 0.16] }, material: 'brass', position: [-10.8, 0.8, 9.33] },
      ],
    },
    {
      id: 'cover',
      name: 'Cover shell',
      what: 'The plastic upper housing.',
      does: 'Keeps fingers away from live terminals and hot metal, and carries the dial and the handle.',
      shell: true,
      explode: [0, 10, 0],
      shapes: [
        // A light skirt standing on the plate, then a coloured upper body whose sides
        // lean in as they rise, whose nose slopes back and whose heel rolls over.
        // The small step between the two bands reads as the moulding's parting line.
        {
          shape: { kind: 'loft', outline: PLAN, samples: 96, layers: [[1.1, 0.965, 0.93, -0.15], [2.0, 0.957, 0.916, -0.19], [2.7, 0.944, 0.9, -0.26]] },
          material: 'plastic-light',
        },
        {
          shape: {
            kind: 'loft', outline: PLAN, samples: 96,
            layers: [
              [2.7, 0.93, 0.884, -0.32], [3.5, 0.905, 0.845, -0.45], [4.2, 0.85, 0.77, -0.78], [4.75, 0.77, 0.65, -1.26],
              [5.12, 0.67, 0.51, -1.85], [5.33, 0.55, 0.35, -2.45], [5.42, 0.42, 0.18, -3.0],
            ],
          },
          material: 'plastic-colour',
        },
      ],
    },
    {
      id: 'handle',
      name: 'Handle',
      what: 'The moulded grip above the cover.',
      does: 'Lets you hold and steer the iron while keeping your hand clear of the heat.',
      shell: true,
      explode: [0, 15, 0],
      shapes: [
        // One closed loop in the iron's centre plane: rear strut up from the heel, the
        // grip across the top (fullest in the middle), the front strut down onto the
        // nose, and a foot rail that sits sunk into the cover between the two. The
        // struts flare where they meet the cover so the join reads as one moulding.
        {
          shape: {
            kind: 'sweep', closed: true, up: [0, 0, 1], section: [0.92, 0.78],
            path: [[-9.2, 4.6, 0], [-9.9, 7.4, 0], [-8.7, 10.4, 0], [-5.4, 11.7, 0], [-0.5, 12, 0], [4, 11.5, 0], [6.9, 9.5, 0], [7.9, 6.7, 0], [7.4, 4.5, 0], [-1, 4.3, 0]],
            scales: [[1.75, 1.2], [1.3, 1.05], [1.05, 1], [1, 1], [1.12, 1.1], [1, 1], [1.05, 1], [1.3, 1.05], [1.75, 1.2], [0.9, 1]],
          },
          material: 'plastic-dark',
        },
      ],
    },
    {
      id: 'screws',
      name: 'Housing screws',
      what: 'The screws that hold the housing and handle to the soleplate.',
      does: 'Clamp the upper parts down so they cannot shift or expose the live terminals.',
      explode: [-5, 8, 0],
      shapes: [
        // Two pan-head screws on the heel either side of the handle, each with its
        // slot and a shank running down to the plate.
        { shape: { kind: 'lathe', profile: [[0, 0], [0.45, 0], [0.45, 0.12], [0.34, 0.26], [0, 0.3]], segments: 20 }, material: 'chrome', position: [-8.2, 5.2, -2.0] },
        { shape: { kind: 'box', size: [0.7, 0.08, 0.12] }, material: 'chip', position: [-8.2, 5.48, -2.0] },
        { shape: { kind: 'cylinder', radiusTop: 0.15, radiusBottom: 0.15, height: 3.2, segments: 10 }, material: 'steel', position: [-8.2, 3.6, -2.0] },
        { shape: { kind: 'lathe', profile: [[0, 0], [0.45, 0], [0.45, 0.12], [0.34, 0.26], [0, 0.3]], segments: 20 }, material: 'chrome', position: [-8.2, 5.2, 2.0] },
        { shape: { kind: 'box', size: [0.7, 0.08, 0.12] }, material: 'chip', position: [-8.2, 5.48, 2.0] },
        { shape: { kind: 'cylinder', radiusTop: 0.15, radiusBottom: 0.15, height: 3.2, segments: 10 }, material: 'steel', position: [-8.2, 3.6, 2.0] },
      ],
    },
  ],
  takeApart: [
    { id: 's0', remove: [], text: 'Unplug the iron and let it cool completely before you open it.', why: 'The element carries mains voltage when plugged in, and the soleplate stays hot enough to burn for a long time after.' },
    { id: 's1', remove: ['screws'], text: 'Remove the housing screws at the heel.', why: 'They clamp the housing and handle to the soleplate.' },
    { id: 's2', remove: ['dial'], text: 'Pull the temperature dial straight off its spindle.', why: 'The dial sits over the cover and must come off before the cover can lift.' },
    { id: 's3', remove: ['handle'], text: 'Lift away the handle.', why: 'It is held by the screws you removed and sits over the cover.' },
    { id: 's4', remove: ['cover'], text: 'Lift the cover shell off the soleplate.', why: 'This exposes the thermostat, the thermal fuse and the wiring.' },
    { id: 's5', remove: ['cord'], text: 'Loosen the terminal screws and free the supply cord.', why: 'With the cord free you can test it on its own, end to end.' },
    { id: 's6', remove: ['lamp'], text: 'Unclip the pilot lamp and its leads.', why: 'It is wired across the element and comes out as one piece.' },
    { id: 's7', remove: ['fuse'], text: 'Undo the crimped connectors and remove the thermal fuse.', why: 'It is joined by crimps, never solder, because soldering heat could open it.' },
    { id: 's8', remove: ['thermostat'], text: 'Unscrew the thermostat from the soleplate.', why: 'It is screwed down so it senses the plate temperature directly.' },
    { id: 's9', remove: ['terminal'], text: 'Unscrew the terminal block.', why: 'This leaves only the soleplate with its cast-in element.' },
  ],
  reassemblyFinish: 'Restore the supply and check that the iron heats, the pilot lamp cycles on and off, and the plate settles at the dial setting.',
  questions: [
    { id: 'q1', prompt: 'Which part switches the heat on and off to hold the temperature you chose?', answer: 'thermostat', reason: 'The thermostat\'s bimetallic strip bends as it warms and opens its contacts at the set temperature.' },
    { id: 'q2', prompt: 'Which part cuts the power permanently if the iron overheats?', answer: 'fuse', reason: 'The thermal fuse opens once at its rated temperature and never closes again.' },
    { id: 'q3', prompt: 'Which part turns electric current into heat?', answer: 'element', reason: 'The heating element is the resistance coil cast into the soleplate.' },
    { id: 'q4', prompt: 'Which part shows you when the iron is heating?', answer: 'lamp', reason: 'The pilot lamp glows whenever the thermostat is closed.' },
    { id: 'q5', prompt: 'Which part joins the supply cord to the internal wiring?', answer: 'terminal', reason: 'The ceramic terminal block at the heel is where the cord is screwed down.' },
    { id: 'q6', prompt: 'Which part keeps fingers away from the live connections?', answer: 'cover', reason: 'The cover shell encloses the terminals and the hot metal.' },
  ],
}
