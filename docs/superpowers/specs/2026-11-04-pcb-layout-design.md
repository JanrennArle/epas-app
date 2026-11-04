# PCB Layout Lab: Design

**Date:** 2026-11-04
**Status:** Written after the design conversation and a builder check; awaiting the teacher's review
**Parent spec:** `docs/superpowers/specs/2026-09-06-epas-learning-app-design.md`
**Visual authority:** `docs/DESIGN.md`
**Mockups shown in the conversation:** `.superpowers/brainstorm/1837-1793761619/content/routing.html`, `print-sheet.html`

---

## 1. Intent

The class designs printed circuit boards for its projects in KiCad, but the students have no computers, only phones. The teacher wants the board-design half of KiCad inside the app, usable with a finger on a phone, ending in a file the class prints and etches.

The boards are real. Students lay out a board on the phone, print it, transfer it to copper, etch it, drill it and solder it. The first use is the regulated DC power supply of performance Task 1 (schematic to etched and soldered PCB), then simple circuits such as the LED flasher of Task 2.

Success: a student with only a phone takes a given circuit to a printed sheet that etches into a working board, and the teacher can see in the data who got a board through the check and how many tries it took.

## 2. Decisions taken in the conversation

| Question | Decision (teacher's) |
|---|---|
| Where the schematic comes from | **Given.** The app holds ready circuits; the student lays out the board. No schematic drawing in this version. |
| Checking and recording | **Check it, record it.** A board check like KiCad's runs before printing; only a passing board can be printed; every check is recorded. The teacher still grades the etched and soldered board with the task rubric. |
| Etch method | **Both.** One PDF serves toner transfer and hand-drawing with a marker. |
| Circuits | **Starter board, regulated power supply, LED flasher.** The audio amplifier is not in this version. |
| Routing gesture | **Corner by corner, by dragging.** The student drags a straight trace from a pad, lifts to set a corner, drags again from that corner, and lifts on the end pad. (Mockup option A, with drag in place of tap.) |
| The layout screen as played back | Accepted as described in section 4. |
| The print file as shown | Accepted (section 6), with the sheet naming corrected in 6.2. |
| PCB results in the class CSV | **No new columns.** Results stay in each student's exported file (the JSON bundle); the CSV keeps counting sims as it does now. |
| Wire jumpers | **None.** Every connection is copper on one layer. |

## 3. Goals, non-goals, anti-goals

**Goals**

- A student can place every part of a given circuit and route every connection on a phone.
- The board check catches what ruins a home-etched board: missing connections, shorts, traces or gaps too small to survive etching, parts off the board.
- One real-size PDF that etches correctly by toner transfer or by marker, and helps at the drilling and soldering bench.
- Works offline, like the rest of the app, in all three builds (web, single HTML file, Android app).

**Non-goals (this version)**

- Drawing or editing schematics.
- Double-sided boards, vias, surface-mount parts, copper pours or ground planes.
- Gerber files or ordering boards from a manufacturer.
- The audio amplifier and any circuit beyond the three named.
- Opening KiCad files, or exporting to KiCad.

**Anti-goals (would make it a failure even if it worked)**

- **An autorouter, or any tool that routes for the student.** The routing is the skill being learned, and a board the app routed says nothing about the student in the data.
- **A finished example layout of any of the three circuits inside the app.** A student could copy it instead of designing.
- **A sheet that prints at the wrong size or the wrong way round without the student being able to tell.** Copper board and etchant are scarce; a wasted board is a real cost.
- Mains wiring on the board (see section 9).

## 4. The layout screen

The editor shows the board **from the component side**, as KiCad does: parts on top, copper on the underside drawn as if seen through the board.

**Modes:** Place, Route, and a Schematic view. A top bar shows the circuit name, the count of connections still to make ("4 left") and the Check button.

**Placing parts.** Parts start in a tray beside the board. In Place mode the student drags a footprint onto the board; it snaps to the 2.54 mm grid. A Rotate button turns the selected part 90 degrees. Parts are real size with real pin spacing. Polarity is marked on the footprint: the electrolytic's + pad, the diode's cathode band, the LED's flat side, the transistor's flat face and pin letters, the 7805's tab side.

**Rat lines.** Thin dashed lines join pads that still need to be connected, drawn from the circuit's netlist. A rat line disappears when its connection is made by copper.

**Routing (decided: corner by corner, by dragging).**

- In Route mode the student presses on a pad and drags. A straight segment follows the finger, snapped to the routing grid and to 0, 45 or 90 degrees.
- Lifting the finger sets a corner there. The next drag starts from that corner. Lifting on any copper of the same connection (a pad, a trace corner or the middle of a trace) finishes the trace, and a new trace may also start from any copper of its connection. Ground and supply nets branch this way. *(My call, from the builder check: chaining pad to pad only is often impossible.)*
- A magnifier bubble above the fingertip shows the grid point under the finger, so the finger never hides where the corner will land. *(Builder's call on look and offset.)*
- Undo removes the last corner (or the last finished trace). Tapping a finished trace selects it; Delete removes it.
- Two fingers always pan and zoom, in every mode, and are never read as a drag.

**Schematic view.** The given circuit diagram, drawn by the app from the circuit's data. Tapping a part in the schematic highlights it on the board.

**Editing a passed board.** Any change after a pass (moving a part, adding or deleting copper) locks Print again until the board passes a new check, so "board check passed" on the PDF is always true. *(My call.)*

**Saving.** The board in progress saves itself on the phone as the student works, one saved board per circuit, and is there when the student comes back. A Start over button clears it, after a confirm.

**Accessibility.** Placing and routing need a pointer. The mode states this plainly, as the analog meter reading mode does. The board check results, parts list and schematic part list are readable as text.

## 5. The board check

Pressing Check runs every rule below. Errors are listed as text and marked on the board, where the student can tap an error to jump to it. Fix and check again.

| Rule | Value (my call, safe for toner transfer; teacher may adjust) |
|---|---|
| Every connection in the netlist is made by copper | must hold |
| No copper of one net within the clearance of another net's copper or pads (a short or near short) | clearance 0.5 mm |
| Trace width | at least 1.0 mm; the app draws 1.5 mm by default, 2.0 mm on the power supply's high-current nets (rectifier to regulator, and the outputs) |
| Pad size | annular ring at least 0.4 mm around each drill hole |
| Copper and pads inside the board outline, at least 1.0 mm from the edge | must hold |
| Parts inside the board outline and not overlapping each other | must hold |
| Segments only at 0, 45 or 90 degrees | guaranteed by the editor; checked anyway |
| A trace end that connects to nothing (a dangling stub) | warning only, does not fail the board |

**Pads (my call, from the builder check):** a 0.6 mm ring on a 1.0 mm drill makes 2.2 mm pads, which on 2.54 mm pitch parts would sit 0.34 mm apart and fail the clearance rule on every board. So parts on 2.54 mm pitch (transistors, LEDs and the small radial capacitors) get oval pads 1.7 mm along the pin row and 2.4 mm across it, with a 0.8 mm drill, leaving 0.84 mm between neighbouring pins. The 7805 is the exception: a TO-220's legs need a 1.0 mm drill, and a 1.7 mm oval on that drill leaves only a 0.35 mm ring, so its pads are 1.8 mm along the row by 2.8 mm across it, leaving a 0.74 mm gap between pins and a 0.4 mm ring. All other parts get round 2.2 mm pads with a 1.0 mm drill (1.2 mm for the screw terminals). No trace passes between two pins of a 2.54 mm part. The teacher checks these against a first real etch (section 13).

**Copper text (my call):** the code text is not a conductor, so it is exempt from the trace-width rule; its strokes are at least 0.6 mm and its corner zone must stay clear of other copper, which the check enforces.

Print is disabled until the board passes. **A passing board is the only success state.** The check never suggests where a trace should go; it says only what is wrong and where.

## 6. The print file

### 6.1 What it is

One PDF file of one or two pages, true millimetre scale, sized short bond (8.5 x 11 in) with everything inside a 200 x 270 mm safe area, so it prints at true size on A4, short bond and long bond paper alike *(my call: short bond is the usual school paper)*, made inside the app with no internet, saved with a "Save PDF" button. *(Correction, plan 13: the power supply's two copper sheets, placement sheet, parts list, schematic and safety note do not fit one short bond page legibly, so the sheets run in the order below and move onto a second page when the first is full. The header and the 50 mm check bar are on every page.)*

- **Web and the single HTML file:** the PDF downloads.
- **Android app:** the phone's share menu opens (the app already uses `@capacitor/filesystem` and `@capacitor/share` for its exports), so the student can send it to Messenger, Drive or email for whoever prints.

### 6.2 What is on it (accepted in the mockup)

- **Header, on every page:** "EPAS PCB layout", circuit name, participant code, date, "board check passed".
- **The 50 mm check bar, on every page,** with "Print at 100% (actual size). Measure this bar: it must be exactly 50 mm." Phones and print shops often scale to fit the page; if the bar is not 50 mm, the parts will not fit the holes.
- **Sheet 1, toner transfer.** The copper layer as the editor shows it (seen from the component side). Ironed face down onto the copper, it comes out correct. Its caption says: "For toner transfer: laser print on glossy paper, iron this side down. The code in the corner reads backwards here; that is correct."
- **Sheet 2, marker.** The copper layer as seen from the copper side, which is the mirror image of the editor view. Its caption says: "For marker: lay this on the copper side and trace it. The code in the corner reads normally here."
- **Sheet 3, parts placement and drilling.** The component side: part outlines, reference labels (R1, Q1), polarity marks and every drill hole, with the drill sizes.
- **Sheet 4, parts list.** Reference, value and type, resistor colour codes, drill sizes, board size.
- **Sheet 5, the schematic.**
- **The board's copper carries the last six characters of the student's participant code as copper text** (the full 11-character code does not fit the starter board legibly), about 2.5 mm high with 0.6 mm strokes, drawn with a small stroke font built into the app, in a corner the app keeps clear for it. This is the check on direction after etching: if the text reads correctly on the finished copper, the sheet went on the right way round.

**Correction to the mockup, which the teacher should see:** the mockup labelled sheet 1 "mirrored". Which sheet is "mirrored" depends on whether you look from the component side or the copper side, so the sheets are named by their use instead, and the text on the board is the check. The geometry in this section is the binding version.

### 6.3 Characters

The PDF uses the standard built-in fonts, which have no Ω. The PDF writes "ohm" ("470 ohm"); colour codes are written out in words. *(Builder's call how to make the PDF; it must add no fetched assets and should not add a large library.)*

## 7. The circuits

Values are my call from standard teaching circuits; the teacher reviews them. Each circuit is data: its parts with footprints, its netlist, its schematic drawing data and its board size. Adding a circuit later is a data edit.

**Starter board** (board 35 x 25 mm, a little larger than first suggested so the code text fits)
- J1, 9 V battery clip (2 wire pads, 1.0 mm drill)
- R1, 470 ohm, 1/4 W (axial, 10.16 mm pitch)
- LED1, 5 mm red LED (2.54 mm pitch)

**Regulated DC power supply, Task 1** (board 60 x 40 mm)
- J1, transformer secondary in, 2-pin screw terminal (5.08 mm pitch, 1.2 mm drill)
- D1 to D4, 1N4007 bridge (the diode-400 footprint: axial, 10.16 mm pitch, 1.0 mm drill, pads A and K, band at K)
- C1, 1000 µF 25 V electrolytic (radial, 5.0 mm pitch)
- C2, 0.33 µF ceramic (5.08 mm pitch), regulator input
- U1, 7805 regulator (TO-220, 2.54 mm pitch, 1.0 mm drill, keep-out for the heatsink)
- C3, 0.1 µF ceramic, regulator output
- C4, 100 µF 16 V electrolytic, output
- R1, 1 k ohm and LED1, power indicator
- J2, 5 V output, 2-pin screw terminal

**LED flasher, Task 2** (board 50 x 35 mm)
- Q1, Q2, 2N3904 NPN (TO-92, 2.54 mm, pins E B C)
- R1, R4, 470 ohm (LED current)
- R2, R3, 47 k ohm (timing)
- C1, C2, 10 µF 16 V electrolytic
- LED1, LED2, 5 mm red
- J1, 9 V battery clip

Grids: parts snap to 2.54 mm. *Routing grid is the builder's call; 1.27 mm is suggested so corners can sit between pads.*

**Netlists.** The builder writes each circuit's netlist from the standard circuit, and the teacher reviews it with the values (section 13).

**Every circuit must be routable on one layer with no jumpers** (the teacher's decision), with the parts as given, 90 degree rotation and the board size given. The builder proves this for each circuit with a routed fixture that lives only under `tests/` and passes the board check. It never ships in the app, because a finished layout in the app is an anti-goal. If a circuit cannot be routed, the builder may enlarge its board or change a footprint's pitch to another standard one, and says so.

## 8. What is recorded

Every press of Check writes one record through `store.ts`:

```
simId: 'pcb'
moduleId: 'labs'
score: 1 when the board passed, else 0
evidence: {
  version: 1,
  circuit: 'starter' | 'psu' | 'flasher',
  passed: boolean,
  attempt: number,          // counts every check of this circuit on this device; Start over does not reset it
  errors: { kind: string, count: number }[],
  unrouted: number,         // connections still missing
}
```

Success is `evidence.passed`. These records reach the teacher in each student's exported file (the JSON bundle); the class CSV adds no columns for them and counts them in its existing sims totals (the teacher's decision). That is a fifth way success is encoded across the simulations; `docs/superpowers/plans/CARRY-FORWARD.md` and `docs/RESEARCH-CONTEXT.md` must say so. Saving the PDF writes nothing.

The saved board itself is stored through `store.ts` as a new **optional** field on the existing state (as `survey` and `tasks` are). **`SCHEMA_VERSION` must not change** (CLAUDE.md, "The service worker"). Saved boards are not part of the student's export bundle.

## 9. Safety

- **The power supply board carries only the low-voltage side.** The transformer, its primary, the mains lead and switch are off the board, wired by the teacher's procedure in Task 1. The schematic view and the PDF schematic both mark the transformer as off-board, with the Task 1 mains warning.
- **The PDF carries a short etching safety note:** wear gloves and eye protection, work in a ventilated place, ferric chloride stains and corrodes, the hot iron for toner transfer burns, and the used etchant goes back to the teacher for disposal, never down the drain. *(Teacher to review the wording.)*
- Drilling: wear eye protection. The parts placement sheet carries this.
- Red (`--danger`) only for these safety notes on screen. The copper, the board check's errors and the rat lines use other colours.

## 10. Where it appears

- A new card in Labs: "PCB layout", with a blurb that names the subject, never an answer.
- The Task 1 and Task 2 sheets link to it. *(Builder's call how, without changing the quoted brief.)*

## 11. Constraints

- Offline in all three builds; no fetched assets, fonts or libraries at runtime.
- Phones first: smooth on a low-end Android phone at 390 px wide; works with a mouse on a desktop too.
- No em or en dashes in any copy a student reads.
- Logic that decides anything worth testing (nets, connectivity, the board check, PDF geometry and mirroring) lives in pure engines under `src/lib/` and is unit-tested; the screen is checked in a browser.
- The exploit-family rule applies to every surface: nothing on screen (a part's tray order, a label, a colour, the schematic's layout) may lay out or route the board for the student.

## 12. Left to the builder

- How the board is drawn (SVG or canvas) and how pan, zoom and the magnifier are implemented.
- How the PDF is generated, within section 6.3.
- The routing grid, the tray's layout and the exact look, within `DESIGN.md`.
- How the Task sheets link to the lab.
- Footprint geometry details beyond the pitches and drills above.

## 13. Teacher checks before class use

- The circuit values in section 7.
- The rule values in section 5 against what the class's etching actually holds.
- The etching safety note wording.
- A first real print: the 50 mm bar measures 50 mm, the toner sheet transfers the right way round (the code reads correctly on the copper) and a part's legs fit its holes.
