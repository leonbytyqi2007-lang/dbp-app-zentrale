# Engine Config

Live tweaks over the head unit's own diagnostic link (InternalTasu, DME `0x12`), one tab
each. Opening the app only reads; a command leaves only on a button press (or, with Drive
mode chosen on the Exhaust Flap tab, on a driving mode change).

Every page has its choices on the left and the car on the right; the top right corner stays free for the HMI's
time and status icons. The files:

| | |
|---|---|
| `ui.js` | the pages: which rows each has, what a press runs, the line with the DME's answer |
| `look.js` | how it all looks: rows, buttons, tiles, the car, its light, valves and flames |
| `motion.js` | what moves, by the clock. With nothing moving the page is drawn a few times a second only |
| `pics.js`, `car.pics`, `jpeg.js` | the pictures, unpacked when a page first draws them |
| `names.js` | names of your own for the maps and burble slots (*Edit names*) |
| `datalog.js`, `logpage.js`, `meter.js`, `logger.js`, `phonelog.js` | the Data Log |

Settings: *Car colour* (five) and *Car animations* (off: the pages change without movement).

**The car** is "2021 BMW M3 (G80)" by [twr422](https://sketchfab.com/3d-models/2021-bmw-m3-g80-f153f11578314facb9f03ff96b3eed7a),
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), rendered to pictures; colour changed, BMW logo removed. The app
names it under Settings, *Credits*. The pages
only name the tuning software that was picked: no logos of its makers.

## Exhaust Flap

BMW's own `0x2F` job on DID `0x60FD` (Bosch MG1 / DME8): `2F 60FD 03 03E8` open,
`2F 60FD 03 2328` close, `2F 60FD 00` hands the flap back to the DME. The *Exhaust Flap*
setting is the arm switch and ships **Disarmed** (simulated, nothing is sent). Tested on one
car with an MG1 and on a G20 320i (B48).

G-series V8s (DME8FF_R at `0x12`, DME8FF_L at `0x13`: N63TU2/3, S63TU4, e.g. M550i, M50i, M5 F90):
each engine unit drives its bank's flap, so the command goes to both (the master's SGBD index
says it is a V8, then `0x13` is probed). BMW's SGBD takes the same `60FD` values there (1000 /
9000). A unit that refuses `60FD` but answers `22 631E` runs the controlled flap
(`GER_EL_AGK`): `2F 611E 03 <% x 81.92>` (open 100 %, closed 0 %), `2F 611E 00` hands it back.
Not yet tried on a V8 (#214).

A DME that answers `conditions not correct` (NRC `22`) has the command but does not take it at that
moment: the tab says the engine refuses it right now, and *Hold* asks again. The controlled flap's
refusal is named only by a DME that has it.

The tab shows the car's four tailpipes, the valves turning in the outer two, and four rows:

| Button | What it does |
|---|---|
| Open | the flap open |
| Close | the flap closed (the rpm guard below) |
| OEM | the flap handed back to the DME |
| Drive mode | the flap follows the driving mode (FES) on every change: Sport / Sport+ / Sport Individual → Open; Comfort / Comfort+ / Comfort Individual / Adaptive → OEM; Eco Pro / Eco Pro+ / Eco Pro Individual → Close. On a plug-in hybrid (330e, X5 45e ...): Sport / Sport Individual / Sport+ / Boost → Open; Hybrid / Hybrid Comfort → OEM; Hybrid Eco / Electric / Electric Individual → Close. The line under the state word names the driving mode. Open, Close or OEM stop following it. Saved with the settings (key `driveLink`, not in the menu), so it is still on after the next start |

**With MHD picked** (*Tuning software*, below; still behind the *Exhaust Flap* arm switch) the tab uses MHD's own flap
setting instead, the one in MHD's menu in the cluster: `2F 02 00` OEM, `2F 02 01` open, `2F 02 02` closed, sent once.
The DME keeps it, so *Hold* and *Close: hand back above* do not apply. The DME's setting is read whenever the app looks
for the DME, and every 2 s while the tab is on screen with the ignition on (`mhd.js`). Until it has been read, nothing
is selected. A DME that doesn't have MHD's flap command (a tune without it) gets BMW's job instead, with *Hold* and
*Close: hand back above* as without a tune.

What the flap should do is `auto.js`; every command still goes through `controller.js`.

| Setting | Default | |
|---|---|---|
| Hold Open / Close | On | the DME lets a tester's command go after ~20 s: On sends Open / Close again every 15 s, or every 5 s (so the flap opens again sooner after the engine starts on its own strategy, issue #342) (armed only); Off lets the car take over |
| Open after every start | Off | the flap opens by itself after every start and is held, without opening the app (issue #364; armed, with Hold on). Open, Close or OEM pressed later counts until the next start. Drive mode, when chosen, is followed instead; MHD's flap keeps its own setting. The app starts with the car for this and stays idle, sending nothing, while it is off |
| Close: hand back above | 4,000 rpm | 2,500 – 5,500 rpm or Never: Close is paused (OEM sent, the DME opens the flap as it needs) while the live engine speed is above it, and resumed 500 rpm below it. Open and OEM are never paused |

**No engine speed** (armed, a Close limit set, no live engine speed for 5 s): a manual Close
becomes OEM and stays OEM until Close is pressed again; Drive mode's Eco Pro becomes OEM and
Close comes back by itself once a live engine speed below the limit is back. Demo data never
counts as an engine speed. Tests: `kit/tools/test_live_adjustments_exhaust.js`.

### The exhaust flap by the steering wheel (experimental)

Setting *Steering wheel: hold Cancel* → *Exhaust flap* (ships **Off**, issue #342). Holding the cruise
control's **Cancel** key for 4 s (or 2 or 3 s: *Steering wheel: how long Cancel is held*) opens the flap; holding it again goes back to what was chosen before
(Close, OEM or Drive mode; OEM when it was open already). It is the same as pressing the tab's buttons, so
*Exhaust Flap* has to be **Armed** for the real valve and Stop all still wins. It works with the ignition on at any speed:
only reads go to the BDC, and the flap's command is the app's usual one. Where the BDC does not report Cancel in a
known place, it is learned once (*Learn*: hold Cancel about 3 s, then release). The Exhaust Flap tab shows its state
in the top left corner. A Cancel hold while the cruise control runs also cancels the cruise control, as it always does.

## Tuned DME: BM3, MHD and MG Flasher

Engine Map, Burbles, Active Sound and Max Cooling are **not BMW jobs**: the tuner's code in
the DME handles them. Pick the tuning software the car runs in Settings, *Tuning software*,
and its tabs appear. It ships **Off**, and then nothing at all is sent — no detection, no
command — and no extra tab appears. Code: `tune.js`.

| Tab | BM3 | MHD | MG Flasher |
|---|---|---|---|
| Exhaust Flap | BMW's job, as without a tune | `2F 02 <0 OEM, 1 open, 2 closed>`, read back; BMW's job when the DME doesn't have it | BMW's job |
| Engine Map | maps 1–4, memory write, confirmed by read-back | `2F 01 <map-1>`, accepted on the DME's echo, read back; each map's fuel and power, or the tune's name | slots 0–4, `2E 69 45` |
| Burbles | aggression 0–12 in 0.5 steps, read-back, Off | — | slots 0–5, `2E 69 46` |
| Active Sound | ASD on / off (`2E 5FFD 00` / `01`), accepted, not read back | — | — |
| Max Cooling | — | `2F 03 01` / `2F 03 00`, accepted on the echo; **On only with the engine running** (live engine speed over 500 rpm, demo data never counts); Off always | `2E 69 47 01` / `00`, On only with the engine running |
| Valet | — | — | `2E 69 4A 01` / `00`, less power |

**BM3** (this replaces the separate BM3 Live app; `bm3_protocol.js`, `bm3_profiles.js`): when
BM3 is picked, the app reads the CustomROM marker and it must match a known ROM profile in
`bm3_profiles.js`. Unknown ROMs are rejected and no memory is written. `config.bm3MarkerAddress`
in `app.json` is the firmware-dependent marker location (limited validation). The profiles
hold only ROM identifiers and address / scale metadata, no tune contents. This app is
independent of and unaffiliated with bootmod3.

**MHD** commands come from captures a1-mapping attached to PR #23. MHD's own marker sits at a
ROM-dependent address (`0x807FF750` in that capture; another MG1 answered `7F 23 72` there),
so it is not read: a press counts only when the DME echoes it back. An untuned DME refuses it
and the tab says *Not available on this car*.

The flap and the active map are read from the DME's memory (`mhd.js`), so both show without pressing anything (the map
while its tab is on screen with the ignition on):
`23 24 B0 00 60 E5 00 01` (flap: 0 OEM, 1 open, 2 closed) and `23 24 B0 00 60 FD 00 01` (map - 1). They are only read
when the DME's software list (`22 F1 01`) names `00005C64` or `00005D55`. With other software, or when the DME refuses
the read, nothing is selected until something is pressed. One car (`00005D55`) answered both; that they follow a change
in MHD's menu is not confirmed yet.

The map tab also shows what each map is for. Once the active map has been read, the DME is asked for the tune's name
(`31 01 02 05` and the calibration's entry of `22 F1 01`: its info text, the name in the last 64 bytes), once each time
the app is opened. An MHD multi-map names the fuel and power of its four maps, shown under them; for a single map or a
custom tune the name itself is shown. Read on one car with an MHD Stage 1 multi-map.

**MG Flasher** (experimental; Custom Code 6.9 and later): the engine map (slots 0 to 4), burbles, Max Cooling and valet.
The map's command is `2E 69 45 <slot> <sum of the three bytes>`, the others' `46`, `47` and `4A` in the same form, as published in
[mlurker/bmw-idrive7-advokat](https://github.com/mlurker/bmw-idrive7-advokat), sent as tester `F4`. **It has not been seen
working from the head unit yet**: that project's changelog tells of a car that refused every write sent as the head unit's own
`F2` (`7F 2E 69`). The active map isn't read back: only `6E 69 45` selects a map (the others alike), and after a refusal or no answer the page
says that it may not have changed. A busy DME is asked again for 2 s. Independent of and unaffiliated with MG Flasher.

**V8 and V12: no map or burbles changes** (`one_unit.js`, all three tunes). They have two engine units, `0x12` and `0x13`,
one for each bank, and the commands here go to `0x12` only. Before the first change after a start the app makes sure there is only one: the DME's
index (`22 F1 50`) has to be one of BMW's single units, `0x13` has to stay silent twice, and the DME has to answer
again after that. Whatever isn't certain is not sent, and the tab says why. MG Flasher's valet and Max Cooling on are held to the same; Max Cooling off always goes out.

**Validated on a car** (one MG1 with MHD multi-map): Engine Map and Max Cooling work from the
app. Over ENET, `2F 01 01` was echoed and the engine note changed (map 2), and `2F 01 02` made
the check engine light flash (MHD's map-change indication) — the map page says that is
normal. None of the DIDs MHD reads (`22 3010/3020/3030/3031/3032/37FE/586A/4098`) changed
between map 1 and map 2. BM3: limited smoke testing on one G22 (as the former BM3 Live app).

**PIN for Engine Map and Burbles** (setting, off by default): the Engine Map and Burbles tabs show a keypad
until the PIN is entered (one PIN, one unlock for both). Turned on, it asks for a new 4-digit PIN twice. It locks again whenever the app leaves the screen;
5 wrong PINs block it for 60 s. Turning the setting off asks for the PIN first. Only a salted hash is saved
(`mapPinCode`). Forgot it: delete the app's `settings.json` or reinstall the app.

**Other tuning software**: add a choice to the `tuner` setting in
`app.json`, its tabs to `FEATURES` in `tune.js` and its commands there, with a test case in
`kit/tools/test_live_adjustments.js`. Contributions from owners who can capture the commands
on their own car are welcome; please test in the live emulator (`node kit/tools/emu.js
live_adjustments`) before opening a PR.

## Data Log

Records up to six of fourteen engine values up to ten times a second. Stopped, the log is saved and its page opens.

- **Reading** (`meter.js`): `22` and OBD-II `01` to the engine unit `0x12` through the kit's `ReadOnlyDiag`, only while the
  page is shown or a log runs, the ignition is on and no other request of the app is out. A value the engine unit doesn't
  have is marked in the list. Recording goes on over the other pages and with the app in the background.
- **Files** (`logger.js`): CSV in the app's own data, on the car only. The last **5** logs stay, the oldest goes. A log ends
  by itself after 30 minutes, at 3 MB, without values for 30 s or with the storage nearly full.
- **To the phone** (`phonelog.js`): the saved page's QR code *is* the log, packed into a link behind the `#`, the part of an
  address a browser never sends. [docs/log](../../docs/log/index.html) unpacks it in the phone's browser, draws it and saves
  it as CSV, so it needs no connection between phone and car and works with CarPlay and Android Auto in use. A long log is
  spread over up to four codes with fewer values a second.
- **To a USB stick**: the CSV in the folder `EngineConfig`.

## Build and test

```sh
python3 kit/tools/build.py live_adjustments
node kit/tools/test_live_adjustments.js     # in-memory DMEs: off / MHD / BM3 / MG Flasher / wrong tune / untuned; in-memory DSC: xDrive
node kit/tools/test_engine_config.js        # the pages, what moves, names, the Data Log and its codes
node kit/tools/test_bm3_protocol.js         # BM3 protocol and ROM profiles
```
