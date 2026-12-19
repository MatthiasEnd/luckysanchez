# Lucky Sanchez — Asset Guide

All original graphics and sounds were extracted from `OldGame/LuckySanchez.jar` and renamed to clean English ASCII filenames.
To improve a sprite, replace the corresponding PNG file keeping the same filename (and ideally the same dimensions, or higher-resolution with the same aspect ratio).

## Images (`assets/images/`)

| New Filename | Original JAR File | Size | Description |
|---|---|---|---|
| `player_1.png` | `Bilder/Gamer1.png` | 32×32 | Player walk frame 1 (faces left) |
| `player_2.png` | `Bilder/Gamer2.png` | 32×32 | Player walk frame 2 |
| `player_3.png` | `Bilder/Gamer3.png` | 32×32 | Player walk frame 3 |
| `player_4.png` | `Bilder/Gamer4.png` | 32×32 | Player walk frame 4 |
| `player_5.png` | `Bilder/Gamer5.png` | 32×32 | Player walk frame 5 |
| `player_usa.png` | `Bilder/gamerusa.png` | 32×32 | Player USA skin (used in bonus level 51 & ending) |
| `floor.png` | `Bilder/boden.png` | 32×32 | Ground floor tile |
| `wall.png` | `Bilder/wand.png` | 32×32 | Wall tile (X) |
| `wall_alt.png` | `Bilder/wand2.png` | 32×32 | Alternate wall tile (x) |
| `stone.png` | `Bilder/Stein.png` | 32×32 | Unused original stone sprite |
| `stone_pushable.png` | `Bilder/Stein2.png` | 32×32 | Pushable stone (#) & revealed invisible stone (<) |
| `palm_small.png` | `Bilder/palme.png` | 62×62 | Unused original palm sprite |
| `palm.png` | `Bilder/Palme2.png` | 62×62 | Palm tree obstacle + canopy overhang (P) |
| `door_red_h.png` | `Bilder/Tür1.png` | 32×12 | Red horizontal door, closed (L) |
| `door_red_h_open.png` | `Bilder/Tür1o.png` | 32×12 | Red horizontal door, open (L) |
| `door_red_v.png` | `Bilder/Tür1b.png` | 12×32 | Red vertical door, closed (l) |
| `door_red_v_open.png` | `Bilder/Tür1bo.png` | 12×32 | Red vertical door, open (l) |
| `door_blue_h.png` | `Bilder/Tür2.png` | 32×12 | Blue horizontal door, closed (T) |
| `door_blue_h_open.png` | `Bilder/Tür2o.png` | 32×12 | Blue horizontal door, open (T) |
| `door_blue_v.png` | `Bilder/Tür2b.png` | 12×32 | Blue vertical door, closed (t) |
| `door_blue_v_open.png` | `Bilder/Tür2bo.png` | 12×32 | Blue vertical door, open (t) |
| `switch_red_off.png` | `Bilder/schalter1f.png` | 32×32 | Red floor switch off (I) & fake switch (F) |
| `switch_blue_off.png` | `Bilder/schalter2f.png` | 32×32 | Blue floor switch off (R) |
| `switch_on.png` | `Bilder/schaltert.png` | 32×32 | Floor switch pressed (red or blue) |
| `stone_on_red_switch.png` | `Bilder/SaufSRot.png` | 32×32 | Overlay drawn on stone sitting on red switch |
| `stone_on_blue_switch.png` | `Bilder/SaufSBlau.png` | 32×32 | Overlay drawn on stone sitting on blue switch |
| `nachos.png` | `Bilder/punkte.png` | 32×32 | Nachos pickup (*): +1 point, -1 drunkness |
| `tequila.png` | `Bilder/Tequila.png` | 22×32 | Tequila bottle (+): +1 drunkness (max 4) |
| `key.png` | `Bilder/schlüssel.png` | 18×32 | Key pickup (S): unlocks goal |
| `goal_closed.png` | `Bilder/Ziel1.png` | 96×64 | Goal closed (Z, 3x2 tiles) |
| `goal_open.png` | `Bilder/Ziel2.png` | 96×64 | Goal open (after key collected) |
| `laser.png` | `Bilder/laser.png` | 32×12 | Laser beam (a horizontal, b vertical) |
| `lock.png` | `Bilder/schloss.png` | 70×70 | Lock icon for locked levels in level select |
| `hud_bar.png` | `Bilder/leiste.png` | 1024×64 | Bottom HUD bar background (y=704) |
| `button.png` | `Bilder/Button.png` | 200×200 | UI button normal state |
| `button_hover.png` | `Bilder/Button2.png` | 200×200 | UI button hover state |
| `menu_panel.png` | `Bilder/Buttonleiste.png` | 1024×300 | Menu button bar background |
| `menu_bg.png` | `Bilder/Hintergrund.png` | 1024×768 | Menu & level select tiled background |
| `logo.png` | `Bilder/luckysanchez.png` | 1024×300 | Lucky Sanchez title logo |
| `loading_bg.png` | `Bilder/backload.png` | 1024×768 | Transition/loading background |
| `instructions_bg.png` | `Bilder/Instructions.png` | 1024×768 | Original German instructions image |
| `sanchez_portrait.png` | `Bilder/Sanchez1.png` | 400×571 | Sanchez character portrait on level select |
| `speech_bubble.png` | `Bilder/blase.png` | 300×300 | Speech bubble on level select |
| `speech_bubble_center.png` | `Bilder/blasenmitte.png` | 370×269 | Speech bubble center on ending screen |
| `speech_bubble_border.png` | `Bilder/blasenrand.png` | 370×269 | Speech bubble border on ending screen |
| `ending_bg.png` | `Bilder/Ending.png` | 1024×768 | Ending cutscene background |
| `ending_finale_bg.png` | `Bilder/letztesendeback.png` | 1024×768 | Final ending screen background |

## Sounds (`assets/sounds/`)

| New Filename | Original JAR File | Description |
|---|---|---|
| `gameover.wav` | `Sounds/gameover.wav` | Game over sound effect |
| `footsteps.wav` | `Sounds/schritte.wav` | Footsteps sound effect |
