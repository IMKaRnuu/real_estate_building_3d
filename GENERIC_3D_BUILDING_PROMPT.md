# Generic 3D Architectural Visualization & Walkthrough — Master Prompt Template

Use this reusable template alongside any real-estate brochure PDF, CAD/floor plan image, or custom building brief to generate a photorealistic, interactive 3D building visualization with clickable all-floor cutaways, Flat Isometric 3D, `5'6"` human-eye-level walkthroughs, luxury showroom interiors, and toggleable brochure measurements.

Replace the `[BRACKETED]` values below (or attach your brochure/floor plan images and let the generator extract them automatically).

---

```markdown
Build a photorealistic, real-time interactive 3D architectural visualization and 5'6" human-eye-level walkthrough web application for **[PROJECT NAME]** in **[CITY / LOCATION]** (by **[DEVELOPER NAME]**, RERA No. **[RERA NUMBER]**) using React, TypeScript, and Three.js (WebGL2 + OrbitControls + RoomEnvironment PMREM IBL).

If a brochure PDF or floor plan image is attached, strictly extract every floor level, flat/shop/office count, unit numbering scheme, carpet area, room dimension, balcony, and attached terrace (AT) measurement verbatim from the reference material.

---

### 1. Building Massing, Exterior Style & Site Context
- **Scale & Coordinate System:** Use `1 Three.js unit = 1 meter`. Author all floor-plan coordinates in feet (`1 ft = 0.3048 m`) on an orthogonal structural grid (`[WIDTH_FT] × [DEPTH_FT]`, North = `-Z`, South = `+Z`).
- **Vertical Stack (`[GROUND + N STORIES]`):**
  - **Ground Floor (`[GROUND_H, e.g. 4.2m]`):** [e.g. Retail shops / double-height grand entrance lobby / society office / indoor activity room / rear stilt columns / perimeter driveways & numbered parking bays].
  - **Commercial / Podium Mezzanine (if applicable, `[FIRST_H, e.g. 3.3m]`):** [e.g. Tinted reflective curtain-wall commercial offices separated acoustically from residential units, topped by cornice/balustrade].
  - **Typical Residential Floors (`[START_FLOOR]`–`[END_FLOOR]`, `[FLOOR_H, e.g. 2.9m]` slab-to-slab):** [N] apartments per floor.
  - **Rooftop Crown (`[CROWN_H, e.g. 5.4m]`):** [e.g. Architectural parapet / pergola / neoclassical colonnade & pediments / rooftop amenities / lift machine room / tilted solar panel arrays].
- **Architectural Style & Exterior Palette:**
  - Style: **[e.g. Neoclassical / Contemporary Minimalist / Art Deco]**
  - Primary Facade Color & Material: **[e.g. Warm Yellow Stucco `#F1D182` / Warm Ivory / Architectural Concrete]** with **[e.g. Crisp Pure-White `#FFFFFF` fluted columns, cornices, reliefs & dark bronze `#262422` railings/window frames]**.
- **Surrounding Environment:** Model the local landscape context (**[e.g. tropical palms, flowering hedges, paved compound yard, approach road, street lamps, distant hills/city skyline]**) with a dynamic gradient sky dome and atmospheric distance fog.

---

### 2. Floor Plates, Circulation Cores & Unit Layouts
- **Circulation Core:** Reconstruct the exact passage width (**[e.g. 5'0" wide]**), passenger/service elevator cores (brushed stainless steel doors, digital indicators, intercom panels), dog-legged U-shaped staircases (anti-skid treads, mid-landing, SS handrails), light/ventilation shafts, red fire-hose cabinets, and ceiling CCTV domes.
- **Unit & Room Modeling:**
  - Map every unit type (**[1 BHK / 2 BHK / 3 BHK / Duplex / Shops / Offices]**) with exact brochure unit numbering (e.g. `${floor}01`–`${floor}09`), carpet area, and verbatim room/balcony/AT dimension labels.
  - Build real 3D architectural walls (`0.58 ft` exterior, `0.38 ft` interior) with genuine punched openings:
    - **Doors (`2.18 m` tall):** Teakwood/laminated jambs, brass lever handles, pre-swung open `~0.85 rad` for crisp cutaway readability.
    - **Windows (`0.96 m` sill to `2.24 m` head):** Dark anodized aluminum sliding frames with reflective glass.
    - **French Balcony Sliders (`2.34 m` tall):** Side-stacked sliding panels leaving the center open and walkable onto balconies/ATs, protected by `1.02 m` exterior glass/metal railings with collision.
  - Add crisp charcoal **`#242629` cut-wall top caps** that appear ONLY in Cutaway and Isometric modes (hidden in Walkthrough).

---

### 3. Luxury Showroom Interior Design (Procedural PBR Textures)
Generate deterministic, high-resolution procedural Canvas PBR textures (color + bump/roughness maps) with zero external texture dependencies, and furnish every apartment professionally:
- **Floors & Walls:** `2×4 ft` glossy ivory vitrified porcelain tiles with 2mm epoxy grout lines; matte anti-skid tiles in bathrooms and balconies; smooth eggshell-white gypsum walls.
- **Ceiling Millwork (`ceilingGroup` — visible ONLY in Walkthrough, hidden in Cutaway & Isometric):** Recessed perimeter gypsum tray false ceilings with glowing 3000K warm LED cove strips, recessed corner spotlights, 3-blade ceiling fans, and suspended brass-and-opal-glass dining chandeliers.
- **Living & Dining:** Fluted-oak & backlit Calacatta gold-veined marble TV feature wall, floating glossy console, ambient-art OLED TV + soundbar, woven geometric rug, plush sectional sofa with layered accent cushions & throw, marble coffee table, arched brass floor lamp, curated framed canvas wall art, double-layer sheer + blackout drapery, indoor plants, and marble dining table with upholstered chairs.
- **Modular Kitchen:** Glossy handleless cabinets, polished black granite worktop, ceramic dado backsplash, warm under-cabinet LED task lighting, double SS sink with gooseneck tap, 4-burner hob, curved glass/steel chimney hood, countertop espresso machine, RO water purifier, exhaust fan, tall pantry/oven unit, and double-door refrigerator.
- **Bedrooms & Master Suites:** Woven rug, full-width fluted-oak & brass-trimmed headboard feature wall with warm LED uplight, upholstered padded headboard, platform bed with crisp cotton linen, folded throw, stacked pillows & lumbar bolster, framed artwork, twin marble-top nightstands with glowing bedside lamps, and floating dressing vanity with backlit circular mirror in master suites. **[Optional custom rule: e.g., Do NOT place wardrobes in any bedroom.]**
- **Bathrooms / Toilets:** Spa stone dado accent wall, floating fluted-oak vanity with marble top & ceramic vessel basin, backlit LED vanity mirror, frameless glass shower enclosure with overhead chrome rainfall head & lit shampoo niche, wall-hung ceramic WC with concealed cistern & dual-flush plate, chrome towel rail with folded towel, storage geyser, and exhaust fan.
- **Balconies:** Potted tropical planters and outdoor teak café bistro table + lounge chairs on wider balconies.

---

### 4. Four Interactive 3D Modes & Smart Room Experience
1. **Building View (`exterior`):** Full tower in site context (`35 mm` lens). Hovering any floor (`G` through top floor) casts a ray against per-floor hitboxes, highlighting that story with a translucent gold 3D selection band + summary tooltip. Clicking any floor slices directly into that floor's 3D Cutaway.
2. **Floor Cutaway (`cutaway`):** Hides all exterior shells above the active floor and displays the full interior floor plate with charcoal cut-wall caps (`35 mm` lens). Hovering any flat shows flat number, BHK & carpet area; clicking a flat opens Flat Isometric 3D. Clicking any lower visible story re-slices to that floor.
3. **Flat Isometric 3D (`isometric`):** Hides the exterior tower and site, switches to a clean warm studio backdrop (`#F0EDE8`) + matte pedestal, isolates the selected flat (`50 mm` lens). Hovering any room displays its exact name & brochure dimensions; clicking any room glides directly inside that room at `5'6"` eye level.
4. **Human-Eye-Level Walkthrough (`walkthrough`):** Locked at `5'6"` (`1.6764 m`) eye height (`24 mm` lens), hides only the active floor's exterior shell so real balcony views shine, enables ceiling slabs and false-ceiling millwork, and supports `WASD`/Arrow movement (`3.2 m/s`, `Shift` sprint `5.6 m/s`), left-mouse drag look, and circle-vs-AABB sliding wall/railing collision.
   - **Smart Room-Entry Framing:** Entering any room via click or HUD button must position the camera cleanly in an open doorway/edge corner looking toward the room's focal feature wall or balcony view—never spawning inside beds, sofas, counters, or facing blank walls.

---

### 5. Exact Brochure Measurements Feature (Toggleable)
- Provide a dedicated **`Measures`** toggle button (shortcut `D`, OFF at rest) that activates two synchronized views:
  1. **Live Interactive 3D Dimension Pins:** Project exact brochure names and measurements directly over every room, balcony, attached terrace (`AT`), toilet, shop, office, or flat in 3D screen space. Clicking any 3D pin steps straight into that room/balcony (or opens that flat in Isometric from Cutaway).
  2. **Brochure Measurement Schedule Panel:** A clean right-docked scrollable architectural spec card listing every room, balcony/AT, toilet, passage, shop, office, and carpet area for the active flat or floor in monospace tabular numerals; clicking any row glides the camera straight into that space.

---

### 6. Clean Architectural HUD, Lighting & WebGL Performance
- **Full-Bleed Viewport & Minimal HUD:** Keep 95%+ of the viewport completely unobstructed (no top-left title overlays, no `backdrop-filter` over WebGL, no pulsing status indicators).
  - **Bottom Floating HUD Capsule** (collapsible via `H`, gentle idle fade): Brand wordmark | Grouped Camera Preset dropdown | Live Floor/Flat/Room Readout button (`M`, opens an anchored click-outside-to-close **2D Interactive SVG Floor Plan Popover** with tabs for every floor + live camera FOV cone + click-to-teleport) | Mode cycler (`P`) | `Measures` toggle (`D`) | Lighting preset cycler (`Daylight` / `Crisp Noon` / `Blue Hour`) | Lens cycler (`24mm` / `35mm` / `50mm`).
  - **Contextual Action Bar** above the capsule: Adapts per mode—when a flat is selected, displays **`Isometric 3D ⇄ Walk 5'6"`** toggle, **one-click Room Tour buttons** (`Living`, `Kitchen`, `Master Bed`, `Bedroom`, `Bath`, `Balcony`), compact Flat switcher dropdown, `Floor Cutaway`, and `Building` return buttons.
- **Lighting & Rendering:** `ACESFilmicToneMapping`, `SRGBColorSpace`, `PCFSoftShadowMap` (`2048×2048`), `PMREMGenerator` from `RoomEnvironment`, 3 time-of-day presets, and warm-white interior point fill lights (disabled in studio Isometric mode).
- **Performance Safeguards:** Use an on-demand coalesced `requestRender()` loop (0% idle GPU spin), `InstancedMesh` for repetitive balusters/pickets, a single vertically translated `FloorPlateRig` reused across floors, automatic software-WebGL fallback (`SwiftShader`/`llvmpipe` detection disabling MSAA/shadows/transmission with `gl.fenceSync` pacing), and full GPU resource disposal on unmount.
```
