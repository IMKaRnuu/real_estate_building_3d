# Gajvakra Heights — 3D Product Decision & Specification Ledger

**Audit Scope:** Full codebase, 3D scene definitions, procedural PBR materials, architectural geometry, room layouts, lighting/rendering pipeline, interactive HUD/UX, and brochure/plan reconciliations.  
**Runtime Stack:** React `19.0.1`, Three.js `0.161.0` (WebGL2 + `OrbitControls` + `RoomEnvironment` PMREM IBL), Vite `8.3.0`, TypeScript `7.0.2`.

---

## 1. Project & Building Massing Decisions

### 1.1 Identity & Location Context
- **Project Name:** Gajvakra Heights (`Gajvakra Realty Pvt. Ltd.`)
- **RERA Registration:** `A51700004111` (displayed on the South facade architectural signboard `GAJVAKRA HEIGHTS · KARJAT · GROUND + 12 STORIES · RERA A51700004111` and loading curtain)
- **Geographic Site Context:** Karjat, Maharashtra (Konkan green valley floor, Ulhas River glint to North-West, dual layered Sahyadri mountain range silhouettes at radii `185 m` and `255 m`, 22 tropical palm trees, 5 bougainvillea hedges, 8 street lamps, South main avenue road).
- **Architectural Style:** Neoclassical mixed-use tower — warm yellow stucco exterior (`#F1D182`) contrasted with pure white (`#FFFFFF` / `#FBFAF7`) Doric/Tuscan colonnades, stringcourse cornices, corner sheer-wall medallion reliefs, green-tinted commercial mezzanine curtain wall, and a rooftop colonnade crown with 6 triangular classical pediments (2 North, 2 South, 1 East, 1 West).

### 1.2 Vertical Stacking & Floor Count (Ground + 12 Stories = 13 Usable Levels + Crown)
| Level | `floorNum` | Program | Base Elevation (`Y`) | Floor-to-Floor Height | Interior Clear Ceiling (`getFloorCeilingH`) | Wall Build Height |
|---|---|---|---|---|---|---|
| **Ground Floor** | `0` | 6 Retail Shops, Grand Entrance Lobby, Society Office, Indoor Activity Room, 2 Lift Cores, 2 Stairs, Rear Stilt + 24 Parking Slots | `0.18 m` (finished plinth; exterior stepped plinth `0.34 m`) | `4.20 m` (`13.78 ft`) | `3.95 m` (`4.20 - 0.25`) | `3.90 m` (`WALL_H_GROUND`) |
| **1st Floor** | `1` | Mixed: 10 South Commercial Offices (`6'7"` passage) + 6 North/Mid Residential Flats (`101–106`) | `4.20 m` | `3.30 m` (`10.83 ft`) | `3.15 m` (`3.30 - 0.15`) | `3.15 m` (offices) / `2.74 m` (flats) |
| **Typical Residential (2nd–12th)** | `2` to `12` (`11` stories) | 9 Flats/Floor (`X01–X09`), L-shaped `5'0"` passage, 2 Lifts, 2 Dog-Legged Stairs, 2 Shafts | `7.50 m + (floor - 2) × 2.90 m` (`7.50 m` at 2nd → `36.50 m` at 12th) | `2.90 m` (`~9'6"`) | `2.76 m` (`2.90 - 0.14`) | `2.74 m` (`WALL_H_TYPICAL`) |
| **Rooftop Colonnade Crown** | Roof | Colonnade (`2.95 m` columns), `0.85 m` parapet, 6 classical pediments, `9.2 × 7.2 × 3.2 m` lift machine room / RWH tank pavilion, 8 solar panel racks | `39.40 m` (`7.5 + 11 × 2.9`) | `5.40 m` | — | Total Apex Height `~44.80 m` (`~147 ft`) |

### 1.3 Coordinate System, Units & Scale Calibration Rules
- **3D Engine Unit:** `1.0 Three.js unit = 1.0 meter`.
- **Architectural Plan Unit:** Feet (`FT = 0.3048` meters/foot). All 2D room rectangles, walls, and walkthrough camera waypoints are authored in feet and multiplied by `FT` during mesh synthesis.
- **Coordinate Axes & Cardinal Orientation:**
  - `X`: West (`-48 ft = -14.63 m`) → East (`+48 ft = +14.63 m`). Total width = **`96'0"` (`29.26 m`)**.
  - `Z`: North (`-42 ft = -12.80 m`, Sahyadri View) → South (`+42 ft = +12.80 m`, Main Karjat Avenue & Shops 1–6). Total depth = **`84'0"` (`25.60 m`)**.
  - `Y`: Vertical up (`Y = 0` at compound grade).
- **Structural Dimensions:**
  - Podium Footprint: `W + 2.4 m` (`31.66 m`) × `D + 2.4 m` (`28.00 m`); stepped granite plinth `32.66 m × 29.00 m × 0.34 m`.
  - Exterior Wall Thickness: `0.58 ft` (`~0.177 m`, ~7 in).
  - Interior Partition Thickness: `0.38 ft` (`~0.116 m`, ~4.5 in).
  - Floor Slab Thickness: `0.16 m` (`BUILDING.slabThickness`); per-room visual tile slab `0.06 m` (`Y = -0.02`) + dark isometric underside plinth `0.12 m` (`Y = -0.11`).
  - Classical Stringcourse Cornices: Project `0.62 m` on Floors `2, 5, 9, 12` (`0.28 m` thick) vs. `0.24 m` standard slab bands (`0.16 m` thick).
  - Corner Sheer Wall Pavilions: `3.2 m × 3.0 m` at all 4 corners with circular plaster medallions (`1.75 × 1.85 m` N/S, `1.65 × 1.85 m` E/W) on alternating floors (`f % 2 === 1`).

---

## 2. Floor-by-Floor & Unit/Room Spatial Rules

### 2.1 Ground Floor (`floorNum = 0`) — Retail, Lobby, Amenities & 24 Parking Slots
- **Front Commercial Retail Wing (South, `Z: 10..42 ft`):**
  - `Shop-1`: Brochure `10'0" × 33'7"` | 3D Rect `X[-48, -35], Z[12, 42]`
  - `Shop-2`: Brochure `10'0" × 35'8"` | 3D Rect `X[-35, -22], Z[12, 42]`
  - `Shop-3`: Brochure `10'0" × 33'2"` | 3D Rect `X[-22, -9], Z[12, 42]`
  - `Shop-4`: Brochure `10'0" × 35'2"` | 3D Rect `X[-9, 4], Z[12, 42]`
  - `Shop-5 (Anchor)`: Brochure `14'11" × 48'8"` | 3D Rect `X[4, 26], Z[10, 42]`
  - `Shop-6 (Corner Anchor)`: Brochure `14'8" × 51'7"` | 3D Rect `X[26, 48], Z[10, 42]`
- **Entrance & Back-of-House:**
  - `Grand Entrance Lobby (Canopy)`: Brochure `25'11" × 10'5"` | 3D Rect `X[20, 48], Z[-3, 9]` under East entrance canopy (`3.4 × 6.2 m` roof on twin `0.24 m` radius classical columns).
  - `Society Office / Driver Room`: Brochure `24'11" × 9'4"` | 3D Rect `X[-46, -21], Z[-14, -4]`.
  - `Indoor Activity Room (Carrom & Chess)`: Brochure/Model `22'0" × 12'0"` | 3D Rect `X[-46, -21], Z[-3, 9]`.
  - `Internal Ground Passage`: Brochure `7'11" Wide` | 3D Rect `X[-21, 20], Z[-14, 10]`.
- **Driveways & 24 Dedicated Parking Slots:**
  - Perimeter vehicular driveway width: `15'10"` (`15.83 ft = 4.82 m`).
  - Rear covered stilt parking zone (`X[-48, 48], Z[-42, -15]`) with `10` structural columns (`0.55 × 0.55 m` at `X = -36, -18, 0, 18, 36 ft` × `Z = -36, -24 ft`).
  - Exterior striped parking bays (`2.45 m × 4.85 m` each, 24 total): **Slots 1–10** along North perimeter, **Slots 11–17** along West perimeter, **Slots 18–24** along East perimeter, populated with 11 parked sedans (`4.15 × 1.72 m`).
  - Dual front vehicular entry/exit gates on South compound wall flanked by 4 classical gate piers (`0.88 × 2.75 × 0.88 m`) with globe lamps.

### 2.2 First Floor (`floorNum = 1`) — Mixed Commercial Offices + Rear Residential Wing
- **Acoustic Separation Wall:** Full-width `X[-48, 48], Z = 17.6 ft` solid exterior-grade wall separating Residential Wing from Commercial Wing.
- **Commercial Office Corridor:** `6'7" Wide` (`X[-48, 48], Z[18, 24.6]`), `3.15 m` ceiling.
- **10 Glass-Partitioned Offices (South Wing, `Z[24.6, 42]`):**
  - `Office-1`: `19'2" × 10'2"` (`X[-48, -38.4]`)
  - `Office-2`: `9'8" × 23'6"` (`X[-38.4, -28.8]`)
  - `Office-3`: `10'10" × 35'9"` (`X[-28.8, -19.2]`)
  - `Office-4`: `9'2" × 27'0"` (`X[-19.2, -9.6]`)
  - `Office-5`: `9'0" × 25'3"` (`X[-9.6, 0]`)
  - `Office-6`: `10'6" × 32'5"` (`X[0, 9.6]`)
  - `Office-7`: `10'4" × 30'4"` (`X[9.6, 19.2]`)
  - `Office-8`: `9'2" × 28'4"` (`X[19.2, 28.8]`)
  - `Office-9`: `8'10" × 26'5"` (`X[28.8, 38.4]`)
  - `Office-10`: `9'8" × 31'1"` (`X[38.4, 48]`)
- **Rear Residential Wing:** Houses **6 flats (`Flats 101–106`)** using Units 1–6 (`availableOnFirstFloor: true`). Units 7, 8, and 9 are suppressed on Floor 1 (`availableOnFirstFloor: false`).

### 2.3 Typical Residential Core Circulation (Floors 1–12)
- **L-Shaped `5'0"` Wide Central Passage:**
  - Upper Horizontal Wing: `X[-29, 24], Z[-18, -13]` (`5'0"` wide)
  - East Vertical Wing: `X[19, 24], Z[-13, 20]` (`5'0"` wide)
  - South Lobby Wing: `X[-6, 19], Z[15, 20]` (`5'0"` wide)
- **Vertical Transport & Shafts:**
  - `Elevator Core 1 (24-Hr Backup)`: `7'0" × 8'0"` (`X[-10, -3], Z[-12, -4]`), doors face North.
  - `North Dog-Legged Staircase (UP)`: `11'0" × 10'0"` (`X[-3, 8], Z[-12, -2]`), 9 stepped treads + mid-landing + central SS handrail.
  - `Central Light & Ventilation Shaft`: `9'0" × 14'0"` (`X[9, 18], Z[-12, 2]`).
  - `Elevator Core 2 (Stretcher/Service)`: `7'0" × 8'6"` (`X[-10, -3], Z[4, 13]`), doors face South.
  - `South Dog-Legged Staircase (UP)`: `11'0" × 10'0"` (`X[-3, 8], Z[3, 14]`).
  - `Fire & MEP Service Duct`: `8'0" × 9'0"` (`X[9, 18], Z[4, 13]`).
- **Passage Life-Safety & Security:** 2 recessed red fire-hose cabinets (`0.68 × 0.92 × 0.22 m` at `[-11.5, -13.2]` and `[18.8, 2.0]`), 3 ceiling CCTV dome cameras (`[-16, -15.5]`, `[21.5, -15.5]`, `[21.5, 16.5]`), lift digital indicators, and intercom panels.

### 2.4 Flat Numbering Logic & Complete 9-Unit Matrix (Total = 105 Residential Flats)
- **Formula:** `getFlatUnitLabel(floorNum, unitId)` = `` `${floorNum}${String(unitId).padStart(2, '0')}` ``
  - Floor 1: `101–106` (**6 flats**)
  - Floors 2–12 (11 floors × 9 flats): `201–209` through `1201–1209` (**99 flats**)
  - Total Residences: **105 Flats** (plus 6 Ground Shops + 10 First-Floor Offices = **121 total units**).
- **Per-Unit Specifications & Room Schedules:**

| Unit | Flats | Type | Carpet Area | 1st Fl? | Entry (`X,Z` / Face) | Exact Brochure Room, Toilet, Balcony & AT Dimensions |
|---|---|---|---|---|---|---|
| **Unit 1** *(Hero Iso Match)* | `101–1201` | **2 BHK** | `667 sq. ft.` | Yes | `(-27.2, -13)` N | Living & Dining `17'9" × 9'10"`, Modular Kitchen `12'10" × 7'11"`, Bedroom `12'6" × 9'0"`, Master Bedroom `13'9" × 9'0"`, Common Toilet `3'11" × 8'1"`, Master Toilet `3'11" × 7'11"`, Internal Passage `4'0" × 19'0"`, West Balcony `4'11" × 9'10"`, 2 × West ATs `2'6" × 9'0"` |
| **Unit 2** | `102–1202` | **1 BHK** | `452 sq. ft.` | Yes | `(-24, -20.5)` E | Living `9'10" × 15'9"`, Kitchen `8'10" × 7'1"`, Master Bedroom `11'10" × 9'0"`, Common Toilet `8'6" × 3'11"`, Attached Toilet `3'11" × 7'11"`, West AT `2'6" × 15'9"`, North AT `2'6" × 11'10"` |
| **Unit 3** | `103–1203` | **1 BHK** | `452 sq. ft.` | Yes | `(-18.5, -18)` S | Living `9'10" × 15'7"`, Kitchen `7'1" × 8'10"`, Master Bedroom `9'0" × 11'10"`, Common Toilet `7'11" × 3'11"`, Attached Toilet `8'2" × 3'11"`, North AT `2'6" × 22'0"` |
| **Unit 4** | `104–1204` | **2 BHK** | `632 sq. ft.` | Yes | `(3.5, -18)` S | Living & Dining `9'10" × 19'8"`, Kitchen `8'1" × 9'6"`, Bedroom `8'10" × 11'2"`, Master Bedroom `11'4" × 12'8"`, Common Toilet `9'6" × 3'11"`, Master Toilet `8'1" × 3'11"`, North AT `2'6" × 26'0"` |
| **Unit 5** | `105–1205` | **2 BHK** | `632 sq. ft.` | Yes | `(24, -16)` W | Living & Dining `16'7" × 9'10"`, Kitchen `9'4" × 10'4"`, Bedroom `11'4" × 9'0"`, Master Bedroom `12'2" × 9'8"`, Common Toilet `3'11" × 7'7"`, Master Toilet `3'11" × 7'11"`, East AT `2'6" × 29'0"` |
| **Unit 6** | `106–1206` | **1 BHK** | `452 sq. ft.` | Yes | `(24, -9.5)` W | Living `15'9" × 9'10"`, Kitchen `6'9" × 10'0"`, Bedroom `12'0" × 10'2"`, Bath & WC `5'11"×3'7" / 4'5"×2'11"`, East Balcony `4'9" × 9'10"` |
| **Unit 7** | `207–1207` | **1 BHK** | `452 sq. ft.` | No | `(24, 15.5)` W | Mirrored Unit 6: Living `15'9" × 9'10"`, Kitchen `6'9" × 10'0"`, Bedroom `12'0" × 10'2"`, Bath & WC `5'11"×3'7" / 4'5"×2'11"`, East Balcony `4'9" × 9'10"` |
| **Unit 8** | `208–1208` | **3 BHK** | `944 sq. ft.` | No | `(6.5, 20)` N | Grand Living `11'10" × 19'8"`, Kitchen `7'11" × 11'10"`, Guest Bedroom `9'6" × 11'6"`, Master Suite 1 `13'4" × 9'10"`, Master Suite 2 `10'10" × 13'4"`, Common Toilet `8'6" × 3'11"`, Toilet 2 `3'11" × 7'11"`, Master Toilet `10'0" × 3'11"`, Grand South Balcony `11'8" × 6'7"`, South Balcony `3'11" Wide`, East AT `2'6" Wide` |
| **Unit 9** | `209–1209` | **3 BHK** | `925 sq. ft.` | No | `(-6.5, 18)` N | Grand Living `11'10" × 19'8"`, Kitchen `7'11" × 12'6"`, Bedroom `9'0" × 12'2"`, West Master Suite `13'9" × 9'10"`, South Master Suite `9'10" × 13'4"`, Master Toilet 1 `8'6" × 3'11"`, Toilet 2 `3'11" × 9'10"`, Common Toilet `8'6" × 3'11"`, Grand South Balcony `11'6" × 6'7"`, South Balcony `4'7" Wide`, West Balcony `5'5" × 15'0"` |

### 2.5 Discrepancies & Architectural Resolutions
1. **Tower Height Evolution (8 Upper Floors → Ground + 12 Stories):** Initial prompt described 8 upper residential floors; revised brochure (`GAJVAKRA Brouchure.pdf`) specified **Ground + 12 stories** (Ground + 1st Mixed + 11 typical floors 2–12). The 3D model implements the full **Ground + 12** stack. *(Note: `metadata.json` description retains the initial turn string per platform policy not to rename/modify `metadata.json`.)*
2. **Unit BHK Mix Revision (Initial Prompt vs. Revised Brochure):** Initial prompt listed `Flat 1 = 1 BHK; Flats 2,3,5,6,7 = 2 BHK; Flats 4,8,9 = 3 BHK`. Revised brochure + `Isometric_Apartment_Floor_Plan.png` remapped **Unit 1 to 2 BHK (667 sq.ft.)** with exact wall-for-wall matching to the isometric reference, **Units 2, 3, 6, 7 to 1 BHK (452 sq.ft.)**, **Units 4, 5 to 2 BHK (632 sq.ft.)**, and **Units 8, 9 to 3 BHK (944 & 925 sq.ft.)**.
3. **Rectangular Footprint Packing (`96' × 84'`) vs. True Brochure Depths:** To pack all 9 flats, 6 retail shops, and 10 commercial offices cleanly into a single unified `96' × 84'` tower grid without geometric Z-fighting or overlaps, several 3D room/shop/office bounding boxes were slightly proportioned to fit the unified perimeter (e.g., Shops 1–6 occupy `Z[10..42]` = 30–32 ft depth in 3D, and Offices 1–10 occupy uniform `9.6 ft × 17.4 ft` grid bays in 3D), while **preserving 100% verbatim brochure `dimLabel` text** across the 2D Floor Plan, 3D Measure Pins, and Measurement Schedule.
4. **Exterior Shell vs. Interior Floor Plate Architecture:** Exterior balconies on `buildingExterior.ts` use regular classical bay spacing (`4 N/S bays`, `4 E/W bays`) for facade symmetry; in `walkthrough` mode, the active floor's solid exterior shell is hidden (`setVisibilityForMode`) so the exact interior flat walls, French doors, and balconies from `floorPlateBuilder.ts` provide unobstructed views out over Karjat.
5. **Bedroom Wardrobes Removed (Explicit User Revision):** All built-in bedroom wardrobes were removed from every bedroom and master suite across all 9 units; Unit 1 Master Bedroom retains its floating Calacatta marble dressing vanity, backlit circular mirror, and upholstered stool.

---

## 3. Material, Finish & Fixture Decisions

### 3.1 Exterior Palette & Procedural Textures
- **Primary Facade Stucco (`stuccoCream`):** Warm neoclassical yellow **`#F1D182`** (`512×512` procedural canvas with 240 soft tonal mottles + 6,500 micro-plaster bump grains, repeat `4×4`, `roughness: 0.84`, `metalness: 0.02`, `bumpScale: 0.015`). Explicitly calibrated to yellow per user mandate.
- **Medallion / Relief Accent (`stuccoAccent`):** `#E6BF68`, `roughness: 0.78`.
- **Classical Columns & Trim (`whiteColumn`, `whiteTrim`):** Crisp alabaster/pure white `#FBFAF7` (`roughness: 0.48`) and `#FFFFFF` (`roughness: 0.44`).
- **1st-Floor Commercial Mezzanine Curtain Wall (`mezzanineGreenGlass`):** `MeshPhysicalMaterial`, `#357564`, `roughness: 0.07`, `metalness: 0.22`, `clearcoat: 1.0`, `reflectivity: 0.96`, `opacity: 0.80` (`0.74` on software GL).
- **Residential Sliding Glazing (`windowGlass`):** `#DCEEF2`, `roughness: 0.06`, `clearcoat: 1.0`, `transmission: 0.65` (`0` on software GL), `ior: 1.5`, `opacity: 0.42` (`0.34` software GL), `depthWrite: false`.
- **Railings & Window Mullions (`darkBronze`):** Anodized dark bronze / wrought iron `#262422`, `roughness: 0.34`, `metalness: 0.78`. Exterior balcony railings `1.00 m` high with vertical pickets every `~0.28 m`; interior French exterior parapets `1.02 m` glass + bronze rail.
- **Ventilation Jali (`jaliStone`):** `#EEEBE4`, `roughness: 0.72` (5 horizontal louvers per floor along core shafts).
- **Cutaway Wall Cap (`cutWallCap`):** Crisp architectural charcoal `#242629` (`0.032 m` thick top cap on every solid wall, visible **only** in Cutaway and Isometric modes to match `Isometric_Apartment_Floor_Plan.png`).

### 3.2 Interior Architectural Finishes
- **Living / Bedroom / Kitchen / Passage Flooring (`vitrifiedFloor`):** Large-format `2×4 ft` glossy ivory/alabaster vitrified porcelain tiles (`#F5F2EC` with soft grey veining + 2mm epoxy grout lines in color & roughness maps, `512×512`, repeat `6×6`, `roughness: 0.20`, `metalness: 0.05`).
- **Bathroom Anti-Skid Flooring (`bathFloor`):** Matte speckled stone `#C6C2B8` with `4×4` grid grout (`256×256`, `roughness: 0.82`).
- **Balcony / AT Tiles (`balconyTile`):** Skid-resistant matte grey `#C2BCB2`, `roughness: 0.74`.
- **Staircase Treads (`stairTile`):** Anti-skid vitrified grey `#BAB4A8`, `roughness: 0.72`.
- **Interior Walls (`gypsumWall`):** Smooth eggshell white `#FBFAF7`, `roughness: 0.74`.
- **False Ceilings & Coves (`ceilingWhite`, `coveLedWarm`):** Recessed perimeter gypsum tray soffits (`0.34 m` wide, `0.11 m` drop) with 4-sided 3000K glowing LED cove strips (`#FFF8EB`, emissive `#FFE8C2`, `emissiveIntensity: 0.85` scaled by sun preset), 4 corner recessed spotlights, and 3-blade teak-and-brass ceiling fans (`addCeilingFan`). Grouped in `ceilingDecorsList` — **visible in Walkthrough `5'6"`, hidden in Cutaway & Isometric**.
- **Doors & Openings (`floorPlateBuilder.ts`):**
  - Door Height: `2.18 m` (`~7'2"`). Teakwood jambs (`0.055 m`), laminated teakwood flush door leaf (`0.044 m` thick, procedural vertical grain + bump), pre-swung open (`0.75–0.95 rad`) for isometric clarity, brushed brass lever handles at `Y = 1.02 m`.
  - Standard Windows: Sill `0.96 m`, head `2.24 m`, dark bronze aluminum sliding frame.
  - French Sliding Doors: Full-height `2.34 m` (`Math.min(wallH - 0.28, 2.34)`), side-stacked sliding panels (`34%` each side) leaving the center unobstructed and walkable onto balconies/ATs.

### 3.3 Designer Showroom Furnishings, Appliances & Amenities
- **Living & Dining:**
  - Vertical fluted-oak slats (`flutedOak`, 32-slat procedural color + groove bump) flanking backlit Italian Calacatta gold-veined marble (`calacattaMarble`, `clearcoat: 0.85`) TV feature wall.
  - Floating glossy white console (`glossyCabinetWhite`) with marble top, OLED ambient Karjat sunset gallery TV (`tvAmbientScreen`), soundbar.
  - Woven geometric chevron rug (`designerRug`), plush multi-cushion sectional sofa (`sofaFabric` `#E2DBD0`) with teal velvet (`velvetTeal` `#385E5C`) and terracotta (`cushionAccent` `#8F5B3C`) pillows + throw.
  - Calacatta marble & brass coffee table with stacked art books & ceramic vase; arched brass floor lamp; 2 curated brass-framed abstract canvases (`artCanvas1`, `artCanvas2`); double-layer sheer (`sheerCurtain`) + taupe blackout drapery (`draperyTaupe`); indoor fiddle-leaf fig plant.
  - 4-seater Calacatta marble dining table with tapered teak legs, 4 velvet chairs, ceramic centerpiece bowl, and 3-globe brass-and-opal-glass pendant chandelier (in `ceilingGroup`).
- **Modular Kitchen:**
  - Glossy white lower/upper modular cabinets with dark bronze toe-kick, polished black Indian granite worktop (`graniteBlack`, `roughness: 0.16`), ceramic dado backsplash (`bathWall`), warm under-cabinet LED task strip (`coveLedWarm`).
  - Double SS sink + chrome gooseneck tap, 4-burner black glass hob + curved glass & brushed-chrome chimney hood, countertop espresso machine & teak cutting board, wall-mounted white RO water purifier, chrome exhaust fan, full-height pantry tower with built-in microwave/oven (Unit 1), and brushed-steel double-door refrigerator.
- **Bedrooms & Master Suites (Wardrobe-Free):**
  - Woven geometric rug, full-width vertical fluted-oak & brass-trimmed headboard feature wall with top LED uplight, upholstered velvet/linen padded headboard, teak platform bed with crisp cotton mattress (`bedLinen`), folded velvet/sage throw, 4 stacked pillows + terracotta lumbar bolster, framed canvas artwork above headboard.
  - Twin floating walnut nightstands with Calacatta marble tops and glowing brass bedside lamps.
  - Unit 1 Master Suite adds floating Calacatta marble dressing vanity (`1.05 × 0.42 m`), backlit circular LED mirror, velvet ottoman stool, sheer curtains, and indoor planter.
- **Bathrooms / Toilets:**
  - Full-height spa dado accent wall (`2.35 m`), floating fluted-oak vanity with Calacatta marble top & ceramic vessel basin, backlit LED vanity mirror (`mirrorGlass`, `metalness: 0.96`, `roughness: 0.04`).
  - Frameless glass shower enclosure (`2.02 m` tall) with overhead brushed-chrome rainfall showerhead (`Y = 2.12 m`) and recessed backlit shampoo niche.
  - Wall-hung ceramic WC + concealed cistern + chrome dual-flush plate, chrome towel rail with folded ivory towel (`towelIvory`), cylindrical white storage geyser (`Y = 2.08 m`), and exhaust fan (`Y = 2.22 m`).
- **Balconies:** Potted tropical planters (`addIndoorPlant`) + outdoor teak café bistro table, ceramic mug, and 2 lounge chairs on balconies `>= 1.28 m` wide.
- **Ground Amenities & Rooftop Sustainability:**
  - Ground Lobby: Teak/granite reception desk + waiting sofa.
  - Indoor Activity Room: Wooden Carrom table & board + Chess table with 2 lounge chairs.
  - Commercial Offices: Executive teak desk + monitor + ergonomic chair per office.
  - Rooftop: 8 tilted photovoltaic solar panel racks (`4.4 × 2.1 m`, tilted `0.24 rad` South, `solarPanelBlue` `#162944`) + central lift machine room / rainwater harvesting pavilion.

---

## 4. Camera, Walkthrough & UX/Interaction Decisions

### 4.1 Camera Physics, Lenses & Collision
- **Human Eye-Level Height:** `BUILDING.eyeHeight = 5.5 * FT = 1.6764 m` (`5'6"`), locked on active floor `getFloorBaseY(activeFloor) + 1.6764 m`.
- **Optical Lens Presets (35mm full-frame sensor `24 mm` vertical height):**
  - `24 mm` (`~53.1°` vertical FOV) — default for `Walk 5'6"` interior immersion.
  - `35 mm` (`~37.8°` vertical FOV) — default for `Building` exterior and `Floor Cutaway`.
  - `50 mm` (`~27.0°` vertical FOV) — default for `Isometric 3D` architectural compression.
  - Smooth FOV damping (`THREE.MathUtils.damp`, rate `7`).
- **Camera Transitions:** Exponential damping (`k = 6.2`), snaps cleanly within `0.05 m`, cancels immediately on user drag or key input.
- **Walkthrough Controls & Collision:**
  - `WASD` / Arrow keys move at `3.2 m/s` (`5.6 m/s` holding `Shift`); left-mouse drag rotates `walkYaw` / `walkPitch` (`sens = 0.0042`, pitch clamped `[-0.88, +0.88]` rad, Euler order `YXZ`).
  - Circle-vs-AABB sliding collision (`radius = 0.32 m`) against active floor's solid wall segments, exterior balcony parapets, lift cores, and staircases (`floorPlate.getActiveColliders()`).

### 4.2 Four Core View Modes & Transitions
1. **`exterior` (`Building`):** Full G+12 tower + Karjat site. Hovering any of the 13 floors (`G, 1..12`) casts rays against invisible `floorHitTargets`, illuminating a translucent gold 3D selection band (`#FFD37A`, `opacity: 0.28` + `#FFE4A0` outline) and tooltip. Clicking any floor immediately slices into that floor's `cutaway`.
2. **`cutaway` (`Floor Cutaway`):** Hides crown and all exterior shells above `activeFloor`; shows active floor's full 3D interior without ceilings and with charcoal `cutWallCap` tops. Hovering flats shows flat number, BHK & sq.ft.; clicking any flat opens it in `isometric`. Clicking lower visible tower stories re-slices to that floor.
3. **`isometric` (`Flat Isometric`):** Hides exterior tower, sky dome, and Karjat terrain; switches to warm studio off-white background (`#F0EDE8`) + matte studio floor pedestal (`#ECE9E4`), isolating the selected flat at `Y = 0.05 m` with `50 mm` lens. Hovering any room shows its exact brochure name & dimensions; clicking any room glides straight inside at `5'6"` eye level (`enterRoomInFlat`).
4. **`walkthrough` (`Walk 5'6"`):** Restores sky/site + hides only the active floor's exterior shell + enables ceiling slabs, recessed false ceilings, cove LEDs, ceiling fans, and hanging dining chandeliers.

### 4.3 Smart Room-Entry Framing (`enterRoomInFlat`)
- **`living`:** Stands at open SE corner (`x2 - 2.2 ft`, `z2 - 1.8 ft`) looking NW across dining, marble TV wall, sectional sofa & balcony window.
- **`kitchen`:** Stands at open SW walkway (`x1 + 2.2 ft`, `z2 - 1.8 ft`) looking NE across granite counter, LED backsplash, hob, chimney & tall pantry.
- **`bedroom` / `master`:** Stands in open SE doorway corner (`x2 - 2.2 ft` / `2.6 ft` for Unit 1 Master, `z2 - 1.8 ft` / `2.2 ft`) looking NW across headboard feature wall, bed, lamps & terrace doors (never spawning inside the bed).
- **`bathroom`:** Stands just inside SW entrance (`x1 + 1.4 ft`, `z2 - 1.6 ft`) looking North toward glass shower, backlit LED mirror & vanity.
- **`balcony`:** Stands centered on balcony looking outward along `balconyEdge` (`W/E/N/S`) at a slight diagonal to frame both outdoor seating and the Karjat/Sahyadri horizon.

### 4.4 HUD Architecture & Interactive Controls (Koerner-Hall-Inspired Minimalism)
- **Zero Top-Left Clutter / No `backdrop-filter`:** Solid translucent warm-carbon surfaces (`rgba(20, 19, 18, 0.88–0.96)`), gold accents (`#D4A36A` / `#E7BC86`), `Google Sans` + `Google Sans Code` monospace tabular numerals.
- **Single Compact Floating Bottom HUD Capsule (`#hud-capsule`)** with collapsible hide tab (`H`) and `4.5 s` idle opacity fade (`0.32`):
  - Brand wordmark (`Gajvakra Heights`)
  - Grouped Camera Preset `<select>` (18 curated presets across Exterior, Cutaway & Isometric, Ground & 1st Floor, Residences 5'6")
  - Live Floor/Flat/Room Dimension Readout button (`#hud-floorplan-btn`, shortcut `M`) toggling the anchored **2D Interactive SVG Floor Plan Popover** (`G`–`12` tabs, live camera FOV cone, click-to-teleport, click-outside-to-close)
  - Mode cycler (`Building` / `Floor Cutaway` / `Flat Isometric` / `Walk 5'6"`, shortcut `P`)
  - **`Measures` toggle button** (shortcut `D`): Off at rest; when ON, projects live interactive **3D Dimension Pins** over every room, balcony, AT, toilet, shop, office, or flat in view AND opens the right-docked **Brochure Measurement Schedule Panel** (`296 px` wide, grouped by Rooms / Balconies & ATs / Toilets, click any row or 3D pin to step directly inside)
  - Sun Lighting cycler (`Daylight` / `Crisp Noon` / `Blue Hour`)
  - Lens cycler (`24mm` / `35mm` / `50mm`)
- **Contextual Action Bar (`#context-view-bar`)** floating directly above the capsule:
  - In `exterior`: Quick exterior presets + `Slice Any Floor (G–12)`.
  - In `cutaway`: Instant `G, 1..12` floor tabs + `Flat Iso` + `Building`.
  - In `isometric` / `walkthrough` (floor >= 1): **`Isometric 3D` ⇄ `Walk 5'6"`** toggle + **one-click Room Tour buttons** (`Living`, `Kitchen`, `Master Bed`, `Bedroom`, `Bath`, `Balcony`) + compact Flat switcher `<select>` + `Floor X Cutaway` + `Building`.

---

## 5. Lighting, Environment & Rendering Decisions

### 5.1 Three Curated Karjat Lighting Presets (`SUN_PRESETS`)
| Preset (`id`) | UI Label | Sun Position `[x,y,z]` | Sun Color / Intensity | Hemi Sky / Ground / Int | Sky Gradient (Top → Mid → Horizon) | Fog Color / Density | Exposure | Interior / Street Glow |
|---|---|---|---|---|---|---|---|---|
| `golden` *(Default)* | `Daylight` | `[-64, 58, 56]` | `#FFF5E8` / `2.35` | `#C2DEFA` / `#868A82` / `1.05` | `#2E63A8` → `#7CB2E0` → `#E1ECF6` | `#DCE7F1` / `0.0014` | `1.02` | `0.65` / `0.15` |
| `noon` | `Crisp Noon` | `[-22, 92, 34]` | `#FFFFFF` / `2.65` | `#B8DCFA` / `#888F86` / `1.12` | `#245CA6` → `#6FAAE0` → `#D9E8F5` | `#D4E4F2` / `0.0013` | `1.04` | `0.45` / `0.05` |
| `dusk` | `Blue Hour` | `[-80, 14, 38]` | `#FFD2AD` / `1.15` | `#627EA8` / `#3B3E45` / `0.72` | `#162542` → `#3C537A` → `#B99386` | `#4B5870` / `0.0022` | `0.98` | `1.45` / `2.40` |

### 5.2 Secondary Lights, IBL & Tone Mapping
- **Cool Sky Fill Light:** `DirectionalLight(0xCBE0F8, 0.72)` at `[55, 34, -44]`.
- **Interior Fill Lights:** 5 `PointLight(0xFFF6EA, 1.45, distance: 22, decay: 1.5)` at `Y = 2.35 m` across the floor plate (`[-34,-8]`, `[-22,26]`, `[22,26]`, `[34,-26]`, `[0,-15]` ft). Disabled in `isometric` studio mode for clean architectural daylight shadows.
- **IBL Environment:** Procedural `THREE.PMREMGenerator` from `RoomEnvironment` (`sigma = 0.04`) applied to `scene.environment` for realistic chrome, marble, mirror, and glass reflections with zero HDR network dependency.
- **Renderer Pipeline:** `ACESFilmicToneMapping`, `SRGBColorSpace`, `PCFSoftShadowMap` (`2048×2048` sun shadow map covering `±52 m` ortho frustum, `near: 10`, `far: 210`, `bias: -0.0005`, `normalBias: 0.03`).

### 5.3 Performance & Software-WebGL Safeguards
- **On-Demand Coalesced Render Loop (`requestRender`):** Renders only when animating transitions, moving via WASD, orbiting, or resizing — **0% idle GPU spin**.
- **Software WebGL Detection (`detectSoftwareWebGL`):** Detects `SwiftShader|llvmpipe|softpipe|Software|Basic Render`; when active, disables MSAA and shadow maps, locks `pixelRatio = 1`, disables `OrbitControls` damping and glass `transmission`, and paces frames via WebGL2 `fenceSync` + `80 ms` cooldown (`afterDraw`).
- **Instancing & Single-Rig Reuse:** First-floor balustrade uses `THREE.InstancedMesh`; a single parameterized `FloorPlateRig` translates vertically via `getFloorBaseY(floorNum)` rather than duplicating 13 floors of high-detail interior furniture.
- **Full GPU Disposal:** All geometries, materials, procedural `CanvasTexture`s, `PMREM` env map, and DOM listeners are explicitly disposed on unmount.

---

## 6. Inferred Assumptions & Open Gaps

### 6.1 Inferred & Standardized Architectural Details (Not Explicitly Specified in Brochure)
1. **Overall Tower Footprint (`96' × 84'`):** Standardized into an orthogonal rectangular envelope so Ground, 1st Floor, and Typical Floors align structurally column-to-column; real plot boundaries on Brochure Page 4 have a slight trapezoidal road-front angle.
2. **Floor-to-Floor Heights:** Assumed `4.20 m` Ground, `3.30 m` First Floor, `2.90 m` Typical Residential, and `5.40 m` Crown (~`44.8 m` total) based on standard Maharashtra residential/commercial practice and brochure elevation proportions.
3. **Door/Window Dimensions:** Standardized main/room doors to `2.18 m` (`~7'2"`) height (widths `2.3–3.3 ft`), standard window sills to `0.96 m`–`2.24 m`, and French sliding doors to `2.34 m`.
4. **Interior Designer Package:** Fluted oak slats, Calacatta marble feature walls, tray false ceilings with 3000K coves, brass pendant chandeliers, woven chevron rugs, framed abstract art, arched floor lamps, dining sets, sofa upholstery, and spa vessel basins were professionally designed as showroom staging.
5. **Ground Activity Room Dimensions:** Standardized to `22'0" × 12'0"` in the 3D/2D plan to house the brochure-mentioned indoor games (Carrom & Chess) cleanly adjacent to the Society Office (`24'11" × 9'4"`).
6. **Stilt & Perimeter Parking Distribution:** All 24 numbered parking slots are represented visually as `10 North + 7 West + 7 East` perimeter striped bays plus an open rear covered stilt bay.
7. **Ulhas River & Sahyadri Topography:** Procedural aesthetic backdrop representing Karjat's natural setting rather than GIS/DEM-accurate elevation data.

### 6.2 Open Gaps Requiring Verification Before Final Engineering/Marketing Sign-Off
- **Exact CAD/RERA Carpet-Area Polygon Reconciliation:** 3D wall centerlines for Shops 1–6, Offices 1–10, and Units 2–9 are packed proportionally inside `96' × 84'`; exact CAD DXF/DWG coordinates should be substituted if millimetre-accurate area takeoffs or sunlight/shadow legal studies are required.
- **True Plot Boundary & Road Angle:** Brochure Page 4 shows a slightly angled front approach road and exact setback callouts; currently modeled orthogonally.
- **Unit 6 & Unit 7 Split Bath/WC Partition:** Currently rendered as a combined `Bath & WC` (`5'11"×3'7" / 4'5"×2'11"`) room rect rather than two separate walled cubicles.
- **Non-Unit-1 Bedroom Dressing Vanities & Balconies:** Currently only Unit 1 Master Suite includes the floating dressing vanity & circular mirror; Units 2–9 bedrooms have bed/headboard/nightstands/lamps/ceiling coves/fans without wardrobes.
- **Basement/Utility Details:** Overhead water tank capacity, DG backup generator enclosure, STP/transformer yard locations, and exact rainwater harvesting pit placements on the site plan are not explicitly modeled.
- **Legacy `metadata.json` Description:** Still references `"8 residential floors"` from the initial prompt (preserved intentionally per platform metadata policy).

---

## 7. Reusable Generation Seed Prompt & Configuration Block

### 7.1 Master Generation Prompt (Self-Contained Seed)

> Build a photorealistic, real-time interactive 3D architectural visualization and `5'6"` human-eye-level walkthrough web application for **Gajvakra Heights, Karjat** (by Gajvakra Realty Pvt. Ltd., RERA No. `A51700004111`) using React, TypeScript, and Three.js (WebGL2 + `OrbitControls` + `RoomEnvironment` PMREM IBL).
>
> **1. Scale, Coordinate System & Building Massing:**
> - Use `1 Three.js unit = 1 meter`, authoring all architectural floor plans in feet (`1 ft = 0.3048 m`) on an orthogonal `96'0" × 84'0"` (`X: -48..+48 ft`, `Z: -42..+42 ft`, North = `-Z` Sahyadri view, South = `+Z` main avenue) footprint.
> - Construct a **Ground + 12-story** classical neoclassical tower (`~44.8 m` total height):
>   - **Ground Floor (`Y = 0..4.2 m`):** Stepped stone plinth, encircling pure-white Tuscan colonnade, 6 South street-facing retail shopfronts (`Shop-1` to `Shop-6`), East grand entrance canopy over the `25'11" × 10'5"` marble lobby, Society Office (`24'11" × 9'4"`), Indoor Activity Room (carrom & chess), rear covered stilt columns, `15'10"` perimeter vehicular driveways, and 24 striped parking slots (`10 N + 7 W + 7 E`).
>   - **1st Floor (`Y = 4.2..7.5 m`):** South green-tinted reflective glass commercial mezzanine (`10` glass-partitioned offices along a `6'7"` passage), acoustically separated from `6` rear residential apartments (`Flats 101–106`), crowned by a projecting cornice and instanced classical stone balustrade.
>   - **Typical Residential Floors 2–12 (`11` stories, `2.90 m` floor-to-floor, `Y = 7.5..39.4 m`):** Warm neoclassical yellow stucco (`#F1D182`) with pure-white (`#FFFFFF` / `#FBFAF7`) multi-story fluted columns, projecting stringcourses on Floors 2/5/9/12, corner sheer walls with circular plaster medallions on alternating stories, vertical jali ventilation louvers along core shafts, recessed dark-bronze sliding French windows, and wrought-iron railings.
>   - **Rooftop Crown (`Y = 39.4..44.8 m`):** Perimeter colonnade (`2.95 m` fluted columns), 6 triangular classical pediments (2 North, 2 South, 1 East, 1 West), central lift machine room pavilion, and 8 south-tilted rooftop solar panel arrays.
>
> **2. Floor Plate, Unit Mapping & Interiors:**
> - Center all residential floors on an L-shaped `5'0"` passage, 2 brushed-steel elevator cores, 2 dog-legged U-shaped staircases with anti-skid treads & SS handrails, 2 light/MEP shafts, red fire-hose cabinets, and 3 ceiling CCTV domes.
> - Build all **9 apartment units per typical floor** (`Units 1–9`, numbered `${floor}01`–`${floor}09`, `Units 1–6` on 1st floor): Unit 1 (2 BHK, 667 sf, hero exact-walled layout), Units 2/3/6/7 (1 BHK, 452 sf), Units 4/5 (2 BHK, 632 sf), Unit 8 (3 BHK, 944 sf), Unit 9 (3 BHK, 925 sf), preserving exact brochure dimensions for every room, toilet, balcony, and `2'6"` attached terrace (`AT`).
> - Furnish every flat to luxury showroom standards using deterministic procedural Canvas PBR textures: `2×4 ft` glossy ivory vitrified tiles, matte anti-skid bath/balcony tiles, smooth eggshell gypsum walls, charcoal `#242629` cut-wall caps (hidden in walkthrough), recessed tray false ceilings with 3000K cove LEDs + spotlights + ceiling fans + hanging brass dining chandeliers (visible only in walkthrough), fluted-oak & backlit Calacatta marble TV feature walls, plush sectionals, woven rugs, framed art, modular kitchens (black granite, under-cabinet LEDs, double sink, 4-burner hob, curved chimney, espresso machine, RO purifier, exhaust, fridge), spa bathrooms (fluted-oak vanity, vessel basin, backlit LED mirror, frameless glass rainfall shower, wall-hung WC, towel rail, geyser, exhaust), and balcony bistro seating. **Do NOT place wardrobes in any bedroom.**
>
> **3. Interactive Modes, Smart Room Cameras, Measurements & Minimal HUD:**
> - Support 4 seamless modes: **`Building`** (hover & click any floor `G–12` directly on the 3D tower with a gold selection band to slice open its cutaway), **`Floor Cutaway`** (click any flat to open Isometric 3D or lower floors to re-slice), **`Flat Isometric`** (warm studio `#F0EDE8` backdrop isolating the flat with `50 mm` lens; hover any room for dimensions and click to glide inside), and **`Walk 5'6"`** (`1.6764 m` eye height, `24 mm` lens, WASD + mouse-drag look + wall/balcony collision + smart room-entry framing that stands in open doorway corners looking toward each room's focal wall/view).
> - Provide a compact floating bottom HUD capsule (zero top-left clutter, no `backdrop-filter`, idle fade, `H` to collapse) with view preset selector, interactive Ground+12 SVG Floor Plan popover (`M`), mode cycler (`P`), **`Measures` toggle (`D`)** that displays live interactive 3D dimension pins over every room/balcony/shop/office plus a right-docked brochure Measurement Schedule drawer (click any pin or row to enter that room), 3 Karjat daylight presets (`Daylight`, `Crisp Noon`, `Blue Hour`), and `24/35/50 mm` lens toggle, plus a contextual bar above the capsule offering one-click `Isometric 3D ⇄ Walk 5'6"` switching and per-room tour buttons (`Living`, `Kitchen`, `Master Bed`, `Bedroom`, `Bath`, `Balcony`).
> - Enforce on-demand coalesced rendering and automatic software-WebGL fallback (`fenceSync`, no MSAA/shadows/transmission on SwiftShader).

### 7.2 Reusable JSON Specification Seed

```json
{
  "project": {
    "name": "Gajvakra Heights",
    "developer": "Gajvakra Realty Pvt. Ltd.",
    "location": "Karjat, Maharashtra, India",
    "rera": "A51700004111",
    "style": "Neoclassical Mixed-Use Tower"
  },
  "scaleAndMassing": {
    "units": { "plan": "feet", "world": "meters", "feetToMeters": 0.3048 },
    "footprintFt": { "widthX": 96, "depthZ": 84, "xRange": [-48, 48], "zRange": [-42, 42] },
    "orientation": { "north": "-Z (Sahyadri View)", "south": "+Z (Main Avenue & Shops)" },
    "floors": {
      "minFloor": 0,
      "maxFloor": 12,
      "groundHeightM": 4.2,
      "firstHeightM": 3.3,
      "typicalFloorHeightM": 2.9,
      "numTypicalFloors": 11,
      "crownBaseYM": 39.4,
      "crownHeightM": 5.4,
      "totalHeightM": 44.8
    },
    "walls": {
      "exteriorThickFt": 0.58,
      "interiorThickFt": 0.38,
      "typicalWallHeightM": 2.74,
      "groundWallHeightM": 3.9,
      "doorHeightM": 2.18,
      "frenchDoorHeightM": 2.34,
      "windowSillM": 0.96,
      "windowHeadM": 2.24
    }
  },
  "palette": {
    "exteriorStucco": "#F1D182",
    "exteriorAccent": "#E6BF68",
    "columnsAndTrim": "#FFFFFF",
    "commercialGlass": "#357564",
    "bronzeRailings": "#262422",
    "cutWallCap": "#242629",
    "interiorWalls": "#FBFAF7",
    "vitrifiedTile": "#F5F2EC",
    "graniteCounter": "#1B1D20",
    "isoStudioBg": "#F0EDE8"
  },
  "program": {
    "groundFloor": {
      "shops": 6,
      "lobby": "25'11\" × 10'5\"",
      "societyOffice": "24'11\" × 9'4\"",
      "activityRoom": "22'0\" × 12'0\" (Carrom & Chess)",
      "drivewayWidth": "15'10\"",
      "internalPassageWidth": "7'11\"",
      "parkingSlots": 24
    },
    "firstFloor": {
      "commercialOffices": 10,
      "commercialPassageWidth": "6'7\"",
      "residentialUnits": [1, 2, 3, 4, 5, 6]
    },
    "typicalFloors": {
      "passageWidth": "5'0\"",
      "lifts": 2,
      "staircases": 2,
      "unitsPerFloor": 9,
      "unitCatalog": [
        { "id": 1, "bhk": "2 BHK", "carpetSqFt": 667, "firstFloor": true },
        { "id": 2, "bhk": "1 BHK", "carpetSqFt": 452, "firstFloor": true },
        { "id": 3, "bhk": "1 BHK", "carpetSqFt": 452, "firstFloor": true },
        { "id": 4, "bhk": "2 BHK", "carpetSqFt": 632, "firstFloor": true },
        { "id": 5, "bhk": "2 BHK", "carpetSqFt": 632, "firstFloor": true },
        { "id": 6, "bhk": "1 BHK", "carpetSqFt": 452, "firstFloor": true },
        { "id": 7, "bhk": "1 BHK", "carpetSqFt": 452, "firstFloor": false },
        { "id": 8, "bhk": "3 BHK", "carpetSqFt": 944, "firstFloor": false },
        { "id": 9, "bhk": "3 BHK", "carpetSqFt": 925, "firstFloor": false }
      ]
    },
    "interiorRules": {
      "bedroomWardrobes": false,
      "ceilingMillworkVisibleIn": ["walkthrough"],
      "cutWallCapsVisibleIn": ["cutaway", "isometric"]
    }
  },
  "cameraAndUX": {
    "eyeHeightFt": 5.5,
    "eyeHeightM": 1.6764,
    "lensesMm": [24, 35, 50],
    "modes": ["exterior", "cutaway", "isometric", "walkthrough"],
    "walkSpeedMps": { "normal": 3.2, "sprint": 5.6 },
    "collisionRadiusM": 0.32,
    "features": [
      "3d-clickable-floors-G-to-12",
      "isometric-to-walk-toggle",
      "clickable-rooms-in-isometric",
      "one-click-room-tour-buttons",
      "toggleable-3d-measurement-pins-and-schedule",
      "anchored-2d-svg-floorplan-popover"
    ]
  }
}
```
