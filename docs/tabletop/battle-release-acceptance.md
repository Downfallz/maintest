# Battle release candidate — A8 acceptance record

Candidate first prepared on `c2a1112b` (merged A7 #432) on 2026-11-04, and reconciled on 2026-11-05 with
main `53af584a`, after AU1–AU14 (#440–#464) and ART-2–ART-6 (#436–#450). The battle view remains a preview.
The lobby defaults to Table; players may explicitly select Battle for this browser. The Table link remains
available in the battle view, including renderer recovery.

The reconciliation drops A8's own synthesized sound: ART-6's opt-in playback sound
([ADR 0134](../adr/0134-polish-confirmed-playback-with-opt-in-sound.md)) covers it, and a second engine
would put two sound switches in one settings dialog. The rest of A8 stands, as
[ADR 0136](../adr/0136-gate-the-arena-release-behind-a-reversible-preference.md) records.

## Repeatable gates

- `npm --prefix battle run build`: strict TypeScript, isolated bundle graph, asset budgets.
- `node --test studio/*.test.js table/*.test.js`: all pure presentation/transport tests.
- The battle view suites listed in AGENTS.md, `battle-release.spec.js` among them: interactions, lifecycle,
  missing art, reduced motion, keyboard/focus, rollout and recovery.
- `cd studio/browser && node node_modules/playwright/cli.js test --config battle.release.config.js`:
  complete normal 3v3 games, short round-cap games, recorded replay and two independent seats in desktop
  Chromium, Android touch emulation and iOS WebKit, with sound enabled. Install `chromium webkit` first;
  `--project=release-ios` plays one profile. CI plays one job per profile, and on a pull request WebKit alone
  (ADR 0190).
- CI artifacts `battle-release-<profile>`: screenshots, failure traces and `release-metrics.json`.

The frame sample measures 89 requestAnimationFrame intervals on the loaded board. It is a diagnostic,
not a pass/fail FPS claim or a sustained GPU benchmark. Software rendering and CI load affect it.
`720×500` tests the CSS layout available at 200% zoom on a 1440×1000 desktop; it does not emulate every
browser's text-only zoom or assistive technology.

## Asset budgets and coverage

| Resource | Measured bytes on main `f6c841f` | Enforced limit |
| --- | ---: | ---: |
| Art a visit loads (background and four creature bodies) | 1,528,370 | 2,097,152 |
| Live JavaScript | 1,834,828 | 1,900,544 (raised four times from 1,638,400, below) |
| Live JavaScript, gzip estimate | 520,865 | 573,440 (raised once from 524,288, below) |

The retired three-form sheet (`creatures.webp`, 487,084 bytes) is still served but no longer loaded, so the
budget does not count it. The live bundle uses 97% of its raw budget: the next large battle feature is
expected to cross it, and raising it is a decision to record here with the measurement that motivated it.

**Raised to 1,703,936 bytes (1,664 KiB), 2026-11-09.** Main measured 1,637,158 bytes of live JavaScript after the
d20s on the field (ADR 0154) and the History summary, 1,242 bytes under the limit. Showing which roll-off dice
broke which tie, and the face a critical roll needed, made it 1,640,170 (458,455 gzip). Phaser remains most of
the bundle; the game code around it keeps growing with each battle feature, so the raw limit rises by 64 KiB. The
gzip limit (524,288) is unchanged.

**Raised to 1,769,472 bytes (1,728 KiB), 2026-11-17.** Main measured 1,697,712 bytes, 6,224 under the limit. The
recap's sheet (docs/tabletop/async-recap-plan.md, R3) and the recap model it draws brought it to 1,711,206 bytes
(483,705 gzip). The raw limit rises by 64 KiB again; the gzip limit (524,288) is unchanged.

**Raised to 1,835,008 bytes (1,792 KiB), 2026-11-20.** Main measured 1,764,648 bytes, 4,824 under the limit, once
the spell portraits of #1004 brought the picture kit's module (`table/page-art.js`, ADR 0198) into the bundle. The
portraits of every spell and three capstones (#1005 to #1010) add 39 entries to that module and brought the bundle
to 1,774,322 bytes (503,442 gzip). The module lists every page's pictures, not only the battle's: a module of the
battle's own would take most of it back out. The raw limit rises by 64 KiB; the gzip limit (524,288) is unchanged.

**Raised to 1,900,544 bytes (1,856 KiB), 2026-12-05.** Main measured 1,834,964 bytes, 44 under the limit. Docking
the side sheets under the round's bar, which keeps the whole width on a wide screen (#1363), measures where the bar
and the member's header end, and brought the bundle to 1,835,371 bytes (521,071 gzip). The raw limit rises by
64 KiB; the gzip limit (524,288) is unchanged, 3,217 bytes away: the next feature of size is expected to reach it.
Laying out the plaques of the field together, and an order's places as their disc where the row does not fit
(#1416), brought it to 1,836,625 bytes (521,601 gzip), 2,687 under the gzip limit. The limits do not move.

**Gzip limit raised to 573,440 bytes (560 KiB), 2026-12-05 (#1434).** Main measured 1,834,828 bytes of live
JavaScript, 520,865 gzip at `f6c841f`: 3,423 bytes under the gzip limit, which had never moved, while the raw limit
had 65,716 left. What the features added since 2026-11-09 compresses to about 32% (195,201 raw bytes, 62,616 gzip, in
the rows above), so the raw headroom alone would add about 21 KB of gzip. The gzip limit would bind first. It rises
by 48 KiB: 52,575 bytes of gzip hold about 164 KB of new code at 32%, the raw headroom and one more 64 KiB raise. So
the raw limit is again the first one a new feature reaches. A later raw raise checks the gzip headroom again. The owner
chose the raise over a lighter bundle. The bundle already carries only the battle's own pictures (#1016).

The download budget does not bound GPU memory. No remote fonts or audio downloads are needed.

**Lightened, 2026-11-23 (#1016).** The bundle draws from `table/battle-page-art.js`, the battle's own pictures,
which `table/page-art.js` imports and adds every other page's to; `battle/build.mjs` refuses a bundle that carries
`page-art.js`. Main measured 1,819,028 bytes (515,245 gzip) at `587077a`; the bundle is now 1,813,650 (512,742 gzip), 21,358
under the limit. Most of the module was the battle's own: its 47 spell portraits and 21 forms, which it draws, and
the forms gained the field guide's widths (#967). The limits do not move.


| Surface | Current coverage | Release limitation |
| --- | --- | --- |
| Battle backdrop | One local WebP, 315,644 bytes | Provisional environment |
| Six creature slots | Four audited bodies chosen by acquired mutations (ADR 0130), bounded mutation cues (ADR 0133) | Final art review still open |
| Missing art | Vector figure with DOM name, stats and legal hit target | Graphical detail is lost, legal input remains |
| Confirmed spells | Visual vocabulary (ADR 0131), text, opt-in playback sound (ADR 0134) | No authored audio files |

## Comparison with the table

Both views use the same host questions, options, catalogue and command endpoints. The battle view completes
mutations, tempos, ties, actions, upkeep/aftermath, history, inspection, results, notes, notices and
replay; [the AU14 record](battle-ux-acceptance.md) lists the parity evidence feature by feature. Choosing
Battle does not transfer a seat, accept an invitation, acknowledge a question or submit a decision; those
actions keep their existing explicit boundaries. Invitations and account recovery stay at the table.

## Local automated evidence after reconciliation (2026-11-05, on main `53af584a`)

The release profile passed all 14 desktop Chromium and Android-profile cases locally in 9 minutes: both
complete-match declarations with sound enabled, recorded sessions, simultaneous seats, the lobby rollout,
renderer recovery, the keyboard/short-viewport check and the cold-scene sample. WebKit runs in CI; its
native libraries are unavailable in the local container. The cold scene fetched `live.js` and exactly the
five WebPs the scene loads. Sampled frame intervals on an idle loaded board, headless Chromium 153, one
worker: 1440×1000 desktop 66.7 ms median / 83.4 ms 95th percentile; 412×839 Android profile at DPR 2.625,
33.2 / 33.4 ms. As below, these are diagnostics of a software-rendered container, not device performance.

## Local automated evidence at first preparation (2026-11-04, on A7)

On 2026-11-04, the six battle browser suites passed 225 cases with six pre-existing duplicate-viewport
skips. All 836 JavaScript tests and 11 direct host route tests passed; the .NET solution built with zero
warnings/errors. The standard local .NET test/format launchers hit a named-pipe permission restriction;
CI runs the normal commands. Changed C# whitespace was checked separately.

The release suite additionally passed all 16 desktop Chromium/Android-profile cases locally, including
both complete-match declarations, recorded sessions and simultaneous seats. WebKit runs in CI; its native
libraries were unavailable in the local container. These remain emulated browsers, not physical phones.

Headless Chromium 153 in this container, with two test workers and an idle loaded board:

| CSS viewport | Sample median frame interval | Sample 95th percentile |
| --- | ---: | ---: |
| 320×740 | 16.7 ms | 33.3 ms |
| 390×844 | 16.7 ms | 33.4 ms |
| 1440×1000 | 49.9 ms | 50.1 ms |

The desktop sample shows why these measurements cannot certify device performance. It is a loaded
headless environment; the separate single-worker desktop sample measured 33.3/50.1 ms. Reproduce the
release suite on target hardware and retain its JSON before changing the default. No FPS guarantee is made.

## Physical-device release gate — still pending

| Environment | Required exercise | Evidence needed |
| --- | --- | --- |
| Android Chrome, actual phone | Full match, portrait/landscape, browser bars, hide/return, sound on/off, renderer recovery | Device/OS/browser, screenshots, warm frame-time sample and any thermal/input problems |
| iOS Safari, actual phone | Same full match plus audio gesture/background resume and safe-area controls | Device/OS/browser and same evidence |
| Desktop with keyboard and screen reader | Full choice/target/confirm flow, dialogs, result/replay, 200% zoom | Browser/AT versions, focus and announcement findings |

Use a normal twelve-round 3v3, exercise late mutations and a defeated creature, then read its recording.
Repeat the same workflow in Table and confirm the host outcomes and legal choices agree. Keep all primary
controls visible and tappable; hiding overflow alone is not acceptance. If a candidate fails, select Table
in the lobby and use the retained Table link; no deployment or data migration is needed.

Do not promote the battle view to the default until these physical-device checks and final art review are recorded.

## Captures from the real host

[Desktop presentation settings](images/battle-release/desktop-settings.jpg) ·
[Android-profile settings](images/battle-release/phone-settings.jpg)
