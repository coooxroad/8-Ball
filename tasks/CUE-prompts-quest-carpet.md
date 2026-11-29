# CUE image prompts — the quest board (clipboard) and a grey hall carpet (owner 11-29)

Five pictures. Send them back as the file names below (or one zip `CUE-batch-quest.zip`); Claude makes WebP in `web/ui/` and
`web/tex/`.

Why the clipboard is in parts this time: the old one (`ui/scoresheet.webp`) was one fixed picture, stretched to the sheet's
size, so its proportions and sharpness broke on every screen. Now the **board** is a frame that stretches cleanly (9-slice),
the **clip** is a separate picture laid on top at its own size, and the **paper** is a small texture that repeats — the game
draws the ruled lines itself, so they line up with the quest rows at any size.

How to use these prompts in ChatGPT (from OpenAI's prompting guide for its image models):
- Paste one prompt per image, as it is. Pick the **size** the prompt gives (in the app: "square" / "portrait").
- If a result is close but wrong in one way, ask for **one change at a time** ("Change only the clip colour to …; keep
  everything else exactly the same"), and **repeat the key rules** (transparent background, no text) in that follow-up.
- Transparency: say it in the prompt (it is), and check that the downloaded PNG really is transparent — a drawn grey-white
  checkerboard is **not** transparency (open it on a dark background to see).

## COMMON RULES (all five)

- Real product photo look, as sold today: modern office and billiard-hall things, slightly used. Not "AI art": no high
  gloss, no perfect symmetry, no ornaments, no gold, no brass, no antique look, no fantasy styling.
- Matches the game's desk set: dark walnut wood, matte black metal, off-white paper. Light from the **upper right**.
- **No text, no numbers, no logos, no labels, no watermark** anywhere.
- Objects (board, clip): **transparent background**, nothing else in the picture (no desk, no hand, no pen, no paper on the
  board), **no cast shadow** (the game adds its own).
- Textures (paper, carpet): **seamless and tileable**, seen straight from above, **flat even light** (no light spot, no
  vignette, no shadow), so the game can light them.

---

## Q1. `quest-board.png` — the clipboard's board (9-slice frame)

Size: **1024 × 1536** (portrait). Transparent outside the board.

Paste to GPT:

> Product photo of an empty hardboard clipboard board, nothing on it, seen straight from the front (camera square to the
> board, no perspective), filling the image edge to edge with only a thin transparent margin of about 8 pixels.
> Use: a game UI frame that will be stretched, so the board must be very even.
> Board: a 4 mm thick board with a dark walnut wood veneer face (#4a2c1a-ish), satin finish (not glossy), the grain running
> **straight and vertical** across the whole face, fine and even, with **no knots, no swirls, no stains, no light spots** —
> the middle of the board must look the same everywhere. Corners rounded with a radius of about 64 pixels. The cut edge is
> visible as a thin slightly lighter rim all round (about 10 pixels), a little worn on the corners from use.
> Lighting: soft, even, light from the upper right; no reflections, no hot spot.
> Constraints: transparent background (real alpha), no clip, no paper, no hole, no hanger, no screws, no text, no logo,
> no cast shadow, no ornaments.

Check before sending: the four corners are the same shape; the centre has no feature the eye can find (a knot, a blotch, a
light patch) — that part gets stretched.

9-slice (Claude): corners 96 px; the edges and centre stretch.

## Q2. `quest-clip.png` — the clip

Size: **1536 × 1024** (landscape). Transparent background.

Paste to GPT:

> Product photo of a single modern low-profile clipboard clip on its own, removed from any board, seen from the front with the
> camera slightly above (about 15 degrees), centred, filling about 70% of the image width.
> Use: a game UI piece laid on top of a clipboard picture.
> Clip: matte black powder-coated steel, a wide flat spring clip with a gently rounded lever plate and two small rivets on the
> base plate, softly rounded edges, a tiny bit of real wear (very faint scuffs on the lever's front edge where thumbs press).
> The base plate is a straight rectangle along the bottom of the clip, its bottom edge perfectly horizontal (it will sit on the
> top edge of the board).
> Lighting: soft studio light from the upper right; the upper-right edges catch a thin, soft highlight; no mirror shine.
> Constraints: transparent background (real alpha), no board, no paper, no shadow, no text, no logo, no gold, no brass,
> no chrome.

Check before sending: the base plate's bottom edge is straight and level; the clip is black and matte, not shiny.

## Q3. `quest-paper.png` — the paper (a texture that repeats)

Size: **1024 × 1024** (square). Opaque.

Paste to GPT:

> Seamless tileable texture of plain off-white writing paper, photographed straight from above, flat even light, 1024×1024.
> Use: the background of a game's quest sheet; the game draws the ruled lines itself.
> Paper: warm off-white (#f3ede1-ish), uncoated, a very fine natural paper fibre and a few tiny, soft, slightly darker flecks,
> very low contrast so it reads as a clean sheet from arm's length.
> Constraints: no ruled lines, no margins, no holes, no folds, no creases, no stains, no writing, no text, no vignette, no
> shadows, no lighting gradient, no visible seams at the tile edges (left continues into right, top into bottom).

Check before sending: tiled 2 × 2, no seam and no fleck that visibly repeats.

---

## F5. `carpet-grey.png` — the hall's floor, grey (under the 3D table, and 방 참가하기)

Size: **1024 × 1024** (square). Opaque. One picture = a 2 m × 2 m patch of floor (in the game it is repeated across the
room's floor and lit by the table lamps; on 방 참가하기 it is repeated as the screen's background).

Why: the floor now (`tex/carpet-calm.webp`, deep charcoal-navy) reads as plain black. This one is a real grey: calm, but
clearly a carpet.

Paste to GPT:

> Seamless tileable texture of commercial loop-pile carpet tiles on the floor of a modern Korean billiard hall, photographed
> straight from above (orthographic, no perspective), flat even light, 1024×1024.
> Use: a game's floor texture repeated across a room and lit by the game's own lamps, so the picture must carry no light of
> its own.
> Carpet: a **medium neutral grey** (#6e7074-ish), very slightly cool, low contrast; short dense loop pile with a fine visible
> fibre texture and small soft flecks of lighter grey (#8a8c90) and darker charcoal (#4a4c50), evenly scattered. Laid as
> 50 cm square tiles (a 4 × 4 grid in the image) with extremely faint seams, each tile's pile running a slightly different
> direction so neighbouring tiles differ very slightly in sheen. A little real wear, evenly spread (some flattened pile,
> faint scuffs) — no single big mark.
> Constraints: no pattern, no stripes, no checks, no logos, no text, no objects, no furniture, no people, no light spot, no
> vignette, no shadows, no lighting gradient, no visible seams where the image repeats (left edge continues into right edge,
> top into bottom). Realistic photo texture, not illustration.

Check before sending: from arm's length it is one calm grey with texture (not black, not blue, not beige); tiled 2 × 2 nothing
repeats that the eye can catch.

If it comes out too light or too dark, follow up with only: "Change only the overall brightness to a slightly darker /
lighter grey; keep the texture, the tile seams, the seamless edges and everything else exactly the same."
