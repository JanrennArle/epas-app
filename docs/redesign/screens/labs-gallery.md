# Screen spec: Labs gallery (`/labs`) and lab full screen (`/labs/:labId`)

Mockup: `mockups/labs.html`. Restyles `src/routes/Labs.tsx` (which holds both screens today).

## Purpose

Every simulation in the course, open for extra practice outside the lessons. Work here records to
`moduleId: 'labs'` and never feeds the research gain, exactly as now.

## Gallery layout

A statement beside an index, the same grammar as Home. One column below 1024 px, two from 1024 px with
the left one sticky.

1. **Statement** (left): the `h1` "Labs" in the display size and one line under it: "Every simulation
   in the course, open for extra practice. Practice here does not count towards your module progress."
2. **Filter chips** (left, under the statement): All, Labs, Fault finding, Activities.
3. **One index per kind** (right), each under its heading row with the number of entries at the right.
   Each row: the title, the blurb, a meta line naming the module, and a chevron. No icon per row.

**The cards are the registry's.** Titles, blurbs, kinds and order come from `src/content/labs.ts`, which
derives them from the activity and scenario registries. The mockup's card copy is a stand-in written
from file names; do not copy it into the app. No card may name its own answers
(`tests/registry.test.tsx` holds this and must keep passing unchanged).

## Lab full screen layout

App mode chrome, a "Labs" quiet back link, the lab's title as `h1`, then the `.lab-frame`
(`design-system.md` 7.13) at up to 1040px. No next-item bar. The frame's own "Full screen" button works
here too.

## Data it reads

`src/content/labs.ts` and `src/interactives/registry.ts`. No progress data: a gallery card shows no done
state and no score.

## States

| State | Behaviour |
|---|---|
| Any | The gallery is never empty and never locked (R25) |
| Filter with no match | Cannot happen: each chip maps to a kind that has cards. If a kind ever empties, its chip is not rendered |
| Unknown `labId` | The shell's not-found card with a link to `/labs` |
| No WebGL, lost context, chunk fails to load | The lab's own fallback inside the frame, as today |
| Lab is a Service Mode scenario | The frame is light; the body is `.service`, unchanged |
| Consent not yet given | The shell redirects, including on `/labs/:labId` deep links |
| Offline | Identical. The 3D chunks are precached (`npm run verify:offline`) |

## Interactions

- A chip shows one kind's list and hides the others; "All" is selected on arrival. The filter is not
  stored.
- A card opens `/labs/:labId`.

## Done when

- [ ] `tests/registry.test.tsx` passes unchanged: every simulation reachable, every card present, every
      shell classified, no card naming its answers.
- [ ] The gallery renders no string that is not in the registry, except the `h1`, the intro line and the
      chip labels.
- [ ] Records from a gallery lab still carry `moduleId: 'labs'` (assert in the existing suite or add one
      test).
- [ ] Browser, `epas-dev`, 390 px and 1280 px: open one of each kind (3D multimeter, 3D Workbench, PCB
      layout, power supply, one Service Mode scenario, one match, one hotspot, one sequence) and compare
      each simulation body against the Phase 0 screenshots from `master`: only the frame and the
      restyled buttons, chips and callouts differ. Service Mode and the meter panels are still dark.
