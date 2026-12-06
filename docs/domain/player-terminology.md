# Player-facing terminology

The words a player reads at the table, in the rulebook and on the player aid, and the French a translation
will use. This page is the source of truth for **presentation** names. The domain's own words -- the ones in
[glossary.md](glossary.md), in the code and in every serialized contract -- are not renamed by it.

Approved direction: **Dark Fantasy Accessible**. Warlords command monstrous creatures that mutate during an
apocalyptic battle; the words carry that fantasy and stay short, plain and easy to learn.

## Approved names

| Internal (domain, code, data) | Legacy player-facing | Player-facing EN | Player-facing FR |
| --- | --- | --- | --- |
| Tier (`tier:...` ids, `data/Tiers/`) | Package | **Mutation** | **Mutation** |
| Tier prerequisite graph | Talent atlas | **Mutation Tree** | **Arbre des mutations** |
| Tier `level` | Tier (Tier 2) | **Stage** (Stage II) | **Stade** (Stade II) |
| Evolution | Evolution | **Evolution** | **Évolution** |
| Evolution opportunity (a Round the Rule set's schedule gives picks) | Evolution round | **mutation round** | **round de mutation** |
| Speed (`Speed` choice) | Speed | **Tempo** | **Tempo** |
| `Speed.Quick` | Quick | **Instinct** | **Instinct** |
| `Speed.Standard` | Standard | **Precision** | **Précision** |
| A Creature's known Spells (the hand) | Spellbook | **Spellbook** | **Grimoire** |
| The base creature definition (`creature:main:v1`, named `Main`) | Main | **Creature**, numbered by id (Creature 4) | **Créature** (Créature 4) |
| A game against another player, not a bot (the lobby's button, the Create window's tab) | PvP | **Multiplayer** | **Multijoueur** |
| An account the host made without a way to sign in, which plays the tutorials only (`Account.IsGuest`, ADR 0207) | Guest | **Guest** (Playing as a guest) | **Invité** (Vous jouez en invité) |

A Stage is written in Roman numerals, I to IV, in both languages: Stage III, Stade IV. The domain and the data
keep the number (`level: 3`); only what a player reads turns it into a numeral (`stageLabel` in `table/terms.js`). The studio is for
authors, who edit the `level` itself, so it keeps the number (Stage 3). What a screen reader speaks, an
announcement or an `aria-label`, also keeps the number (`stageSpoken`: Stage 1), since "Stage I" may be read
as the pronoun I (#769).

Use the words naturally in a sentence rather than as literal substitutions:

| Before | After |
| --- | --- |
| Choose a package | Choose a mutation |
| Available packages | Available mutations |
| Owned packages | Acquired mutations |
| Buy a package | Acquire a mutation |
| Package acquired | Mutation acquired |
| Tier 2 | Stage II |
| Choose speed | Choose tempo |
| Speeds revealed | Tempos revealed |
| Talent atlas | Mutation Tree |
| Mutation opportunity | Mutation round |
| Evolution round | Mutation round |
| Your spellbook | Your spellbook |

## Round phases

The four phases of the domain's `RoundPhase` keep their internal names; the player reads these:

| Internal (`RoundPhase`) | Legacy player-facing | Player-facing EN | Player-facing FR |
| --- | --- | --- | --- |
| `StartOfRound` | Upkeep | **Round start** | **Début du round** |
| `Planning` | Planning | **Command** | **Commandement** |
| `Combat` | Combat | **Combat** | **Combat** |
| `EndOfRound` | Aftermath | **Round end** | **Fin du round** |

A round a player reads has two phases, **Command → Combat**, between two automatic moments: it opens with the
**Round start** and closes with the **Round end**. Nobody decides anything in either, so neither is a phase to the
player: the round's bar names a phase only while a player decides or watches a cast. At a round's start and end it
names none. Under the round's number it says what the moment gave or ended: `+2 energy each`, `2 conditions ended`.
On a phone it shows the plaques' energy mark and `+2`, or `2 ended` (`roundBar` in `table/battle-upkeep.js`).
The words *Upkeep* and *Aftermath* named these two moments until 2026-11-27 (the first outside playtest,
[first-playtest-plan.md](../tabletop/first-playtest-plan.md)); the pages, the rulebook and the tutorials no longer
say them. The French edition said *Entretien* and *Retombées*, and no longer does.

Round start and Round end are written as labels, with these capitals (`Round start · energy`). Beside the round's
number a label drops its "Round": `Round 3 · Start`, `Round 3 · End` (`inRound` in `table/terms.js`), in French
`Round 3 · Début`, `Round 3 · Fin`. A sentence says "at the start of the round" and "at the end of the round", in
French "au début du round" and "à la fin du round".

Each step belongs to the phase the engine's `RoundFlow` puts it in, and keeps its current name (Evolution, Tempo,
Tie order, Spells, Activation, Cleanup): the table shows a step under its phase, for example *Command · Tempo* or
*Combat · Activation*. Only the step the engine calls `Speed` is shown as Tempo.

| Moment or phase | What a player sees |
| --- | --- |
| Round start | Energy, regeneration and damage over time are applied automatically. |
| Command | Evolution (on a mutation round), Tempo, Tie order. |
| Combat | Spells (Intent selection), then Activation: the timeline is walked slot by slot. |
| Round end | Cleanup: conditions count down, then the next round begins. |

A round whose Command phase offers mutations is a **mutation round** (the table above gives the French), the
rulebook's word: `This is a mutation round.`, `Next mutation round: 5`. The host names it (`NextEvolutionRound`, and
`FollowingEvolutionRound` once this round's mutations are revealed); a page never works the schedule out.

## Plaques

At a round's end the field writes a plaque over each creature a condition left (`endedChip` in
`table/effect-chips.js`). At 320 px a row's three plaques share the width of three creatures, about 93 px each, so a
plaque says a condition's short word and `off`, not its whole name and `ends` (#1396): `Def+ off`. What a screen reader speaks
and History keep the whole name (`Defense Buff ends`); the rulebook names the condition in full.

The page names no effect (`TablePageContentTests`). The host serves each condition's short word with its cue
(`EffectCue.Plaque`, in `CatalogueProjection`). `PackageTagsTests` holds what `/api/catalogue` serves to the EN
column below. A condition the host gives no word keeps its whole name.

| Condition (`effect.kind`) | Whole name | Plaque EN | Plaque FR |
| --- | --- | --- | --- |
| `DefenseBuff` | Defense Buff | **Def+** | **Déf+** |
| `DefenseDebuff` | Defense Debuff | **Def−** | **Déf−** |
| `DamageBuff` | Damage Buff | **Dmg+** | **Dég+** |
| `InitiativeBuff` | Initiative Buff | **Init+** | **Init+** |
| `InitiativeDebuff` | Initiative Debuff | **Init−** | **Init−** |
| `Regeneration` | Regeneration | **Regen** | **Régén** |
| `EnergyRegeneration` | Energy Regeneration | **EN+** | **EN+** |
| `Bleed` | Bleed | **Bleed** | **Saign.** |
| `Stun` | Stun | **Stun** | **Stun** |

`EN` is energy, as in the round start's `+2 EN`. A `+` is a buff, a `−` (the minus sign) a debuff. A creature that
becomes immune to stun reads `Immune` on its plaque, under the stun's icon (`IMMUNE_PLAQUE` in `table/terms.js`); a
screen reader, History and the round's summary keep `Immune to stun`.

The widest plaque is `Regen off`, about 92 px at 320 in the CI runner's fallback font (DejaVu Sans), which sets it
about 13% wider than Inter does. Three of them side by side leave about 13 px between them (`Regen ends`, at 105 px, left
none: the CI run of #1414 measured an overlap). `battle-playback.spec.js` ("stand apart") holds that gap to 2 px at
least. A new word is measured the same way, the widest repeated along a row,
not counted in characters. The FR column is the word a French table will use; the table is English today, and the
French words are measured when it is built.

## Target tags

While targets are chosen in the battle view (`/battle`), each creature that can be chosen wears a tag over its name: its mark and one word
(`TARGET_TAG` in `table/terms.js`, `battleTargetState` in `table/battle-targets.js`). At 320 px a tag has room for about 103 px,
and `+ Select target` took 111 in the CI runner's fallback font (DejaVu Sans), so it was cut (#1436). The tag says the
short word; a screen reader keeps the sentence.

| State | Tag EN | Tag FR | Spoken EN |
| --- | --- | --- | --- |
| Can be chosen | **+ Target** | **+ Cible** | Select a target |
| Can be chosen, a single-target spell's pick already made | **+ Target** | **+ Cible** | Change the target |
| Chosen | **✓ Selected** | **✓ Choisie** | Selected |

The second row keeps the first row's word: the gold pill on the creature already chosen shows that a press moves the
pick. A stunned creature's tag reads `+ Stunned` or `✓ Stunned` instead, and held sideways under 620 px the name
carries the mark and no tag is drawn. `battle-targets.spec.js` ("fits whole at 11 px") measures the tag in DejaVu Sans.
The archived classic table (`table/table.js`) keeps its own labels.

## Tempo

Every creature picks a tempo each round. The rules are the engine's, unchanged:

- **Instinct** (internally `Quick`) acts before every Precision creature, and **cannot critically hit**.
- **Precision** (internally `Standard`) acts after every Instinct creature, and **keeps its critical-hit
  chance**.
- **Initiative** orders the creatures within each tempo group; a tie between the two teams is settled at random,
  and a tie within one side by its owner's tie order.

Labels, tooltips, the timeline's group headings, action summaries and the critical-chance indicator all say
Instinct and Precision. A critical chance shown on a card is the Precision chance.

## Chance and ties

The app says a chance as a percent and a tie as settled at random; the die belongs to the print edition
(ADR 0208). The engine and its records are unchanged: every chance is a twentieth (ADR 0100), and the record
keeps the face of each roll (ADR 0063, ADR 0154).

| What the engine holds | The app says | Never, in the app |
| --- | --- | --- |
| A Spell's Critical chance, a twentieth | **Crit 75%**, with its tempo (**at Precision**, **Precision only**) | `d20 6+`, a threshold, a face |
| A Critical roll that crit | **Crit!** on the caster; **Crit · 75%** in the journal | The die and the face it showed |
| A Critical roll that did not | Nothing on the caster; **No crit · 75%** in the journal | **Needed 6+** |
| A Roll-off between the two sides | **Tie settled at random**; the place's reason card and the tie window add which team got the earlier place | The faces, a reroll, "roll-off", "dice" |

French: **Crit 75 %**, **Égalité tranchée au hasard**. `table/terminology.test.js` refuses "d20", "dice", "die",
"roll" and "roll-off" in the table's pages, the battle view's labels and the tutorials' lines. The studio is for authors and keeps the
threshold the host serves.

## Choosing spells

In the default combat declaration (`AtActivation`, ADR 0112) a creature **chooses its spell when its slot
comes up**, with its targets, and nothing is declared beforehand: the Spells step passes without asking
anyone. Only a table started with hidden intents (`HiddenIntent`) declares a spell per creature in that step,
before Activation. Player guidance keeps that distinction. The tabletop rulebook still teaches hidden
intents and says so in its opening box.

## Coming back to a game

The recap a player reads on coming back to a game (docs/tabletop/async-recap-plan.md):

| What the page shows | Player-facing EN | Player-facing FR |
| --- | --- | --- |
| Recap (`recap-dialog`) | **Where you are** | **Où vous en êtes** |
| Settle the board on the present | **Go to my turn** | **Aller à mon tour** |
| The same, in a match that ended while away | **See the result** | **Voir le résultat** |
| Play the unseen actions back one at a time | **Replay step by step** | **Revoir pas à pas** |
| The journal's mark where the Last visit ended | **You left here** | **Vous en étiez ici** |
| A line the seat was not shown | **New** | **Nouveau** |
| The recap's count of the two sides, never a lead (#757) | **Standing and health** | **Debout et santé** |
| One side has more creatures standing | **You have more creatures standing** (**Mara has**) | **Vous avez plus de créatures debout** (**Mara a**) |
| As many standing, one side has more health | **As many creatures standing; you have more health** | **Autant de créatures debout ; vous avez plus de santé** |
| Both sides match | **As many creatures standing, as much health** | **Autant de créatures debout, autant de santé** |
| The recap's line on a Your turn card, in the inbox and in the notice | **3 casts since your last visit · last move 5 h ago** (**1 cast** for one) | **3 sorts lancés depuis votre dernière visite · dernier coup il y a 5 h** (**1 sort lancé**) |

## The game

A player's page names the server it talks to "the game", never "host" (the operator's word for it). It says "this
table" only for a match's table (#1288, the owner's word, 2026-12-01). A request that never arrived says **Could not
reach the game. Try again.**, a refusal with no sentence of its own **The game answered 500. Try again.**, and a
route the game does not serve says so in its own sentence (**The game keeps no notices.**). A match the game does not
record is a match, not a game: **The game is not recording matches.**

The two fallbacks are written once, in `table/reach.js` (`UNREACHABLE`, `answeredWith`), and every player page takes
them from there, the battle view too (#1341). A request a page sends goes through `reach`, and its answer is read
through `readText` or `readJson`: they mark a request that never arrived, or was cut off on its way back,
`unreached`. A page says a failure with `reachLine`, which gives **Could not reach the game. Try again.** for it and
never the browser's own words ("Failed to fetch"). The game refuses in JSON or in a line of text; a page of HTML in
front of it (a 52x of Cloudflare) is said by its status, never in its markup (`ownMessage`).
`table/terminology.test.js` refuses a second copy of either sentence, or a variant of it, in a player page, and a page
that shows a failure's own message instead of going through `reachLine`.

## Notifications

What a notification service answers is said as "notification service", never "push service", and a refusal by the
server as "the game", never "host" (#1233, #1288). Settings, the seat page and the battle view say a refusal in one sentence, the
host's (`PushTest.UnknownServiceMessage`). The other sentences of the notification pages say "the game" and
"notification service" too (#1266). Settings, the seat page and the battle view say a failure with `reachProblem`, which is
`reachLine` for the notification pages. It shows the game's own sentence only when the answer carried one
(`accountRequest`'s `own`). It says "Could not reach the game" only when the request never arrived (`unreached`, a
timeout included), never for a bug of the page's own. The fallbacks come from `reach.js` (see "The game" above);
`push.js` re-exports them and adds its own `BROWSER_REFUSED`. `table/terminology.test.js` refuses "host" and "push
service" in every player page. The push routes' and push tests' sentences are `PushTest`'s constants.

A page names its own control: Settings' switch is "Pop-ups on this device", the seat page's and the battle
view's button "Notify me when it's my turn". A sentence about the browser's feature says "notifications"; one about
what appears on the screen says "pop-ups", as Settings does.

| What the page shows | Player-facing EN | Player-facing FR |
| --- | --- | --- |
| A browser whose notification service the game does not send to | **This browser's notification service is not one the game can send to. Try another browser.** | **Le service de notifications de ce navigateur n'est pas de ceux auxquels le jeu peut envoyer. Essayez un autre navigateur.** |
| The game could not be reached (Settings, the seat page's and the battle view's test) | **Could not reach the game. Try again.** | **Impossible de joindre le jeu. Réessayez.** |
| The game refused a test without a sentence of its own | **The game answered 503. Try again.** (503 stands for the status) | **Le jeu a répondu 503. Réessayez.** |
| The body of the page's own test notice | **Shown by the page itself. A notification from the game should follow.** | **Affichée par la page elle-même. Une notification envoyée par le jeu devrait suivre.** |
| A subscription its notification service let go of, refused again (Settings) | **This subscription is gone from its notification service. Turn "Pop-ups on this device" on again.** | **Cet abonnement n'existe plus chez son service de notifications. Réactivez « Fenêtres surgissantes sur cet appareil ».** |
| The same, on a seat | **This subscription is gone from its notification service. Tap "Notify me when it's my turn" again.** | **Cet abonnement n'existe plus chez son service de notifications. Touchez de nouveau « Me prévenir quand c'est mon tour ».** |
| A game given no push keys | **The game sends no notifications.** | **Le jeu n'envoie pas de notifications.** |
| A game that keeps no settings (Settings' notification kinds) | **The game keeps no settings.** | **Le jeu ne garde aucun réglage.** |
| The browser would not subscribe | **This browser could not turn notifications on. Try again.** | **Ce navigateur n'a pas pu activer les notifications. Réessayez.** |
| A test whose subscription keys cannot be used (Settings) | **This device's subscription could not be used. Turn "Pop-ups on this device" off and on again.** | **L'abonnement de cet appareil n'a pas pu servir. Désactivez puis réactivez « Fenêtres surgissantes sur cet appareil ».** |
| The same, on a seat | **This device's subscription could not be used. Tap "Stop notifying me", then "Notify me when it's my turn".** | **L'abonnement de cet appareil n'a pas pu servir. Touchez « Ne plus me prévenir », puis « Me prévenir quand c'est mon tour ».** |

Settings' ways to sign in name a way whose removal stopped before it finished (#1262):

| What the page shows | Player-facing EN | Player-facing FR |
| --- | --- | --- |
| The way's line | **Its removal did not finish. You no longer sign in with it.** | **Son retrait n'a pas abouti. Vous ne vous en servez plus pour vous connecter.** |
| Its button | **Finish removing** | **Terminer le retrait** |
| What the button asks first | **Finish removing Discord?** *You no longer sign in with Discord. This finishes its removal. You stay signed in here. Pop-ups stop on every device, this one too.* | **Terminer le retrait de Discord ?** *Vous ne vous connectez plus avec Discord. Ceci termine son retrait. Vous restez connecté ici. Les fenêtres surgissantes s'arrêtent sur tous les appareils, celui-ci compris.* |
| The line once done | **Discord removed.** | **Discord retiré.** |

A removal answered signed out sends the player to sign in again (#1334), and a way added or removed is told in the
bell (#1218):

| What the page shows | Player-facing EN | Player-facing FR |
| --- | --- | --- |
| Settings' line after signing in again | **Signed in again. Discord may already be removed. Check the list above.** | **Vous êtes reconnecté. Discord est peut-être déjà retiré. Vérifiez la liste ci-dessus.** |
| The bell's entry, a way added | **Discord was added to your account** | **Discord a été ajouté à votre compte** |
| The bell's entry, a way removed | **Google was removed from your account** | **Google a été retiré de votre compte** |
| The bell's line under either | **Not you? From the lobby, open Settings, check how you sign in, then sign out everywhere.** | **Ce n'était pas vous ? Depuis le salon, ouvrez les Réglages, vérifiez vos façons de vous connecter, puis déconnectez-vous partout.** |

## The ladder

The leaderboard and the rulebook's section on it (ADR 0124, `rules/05-reference.md`):

| What the page shows | Player-facing EN | Player-facing FR |
| --- | --- | --- |
| The leaderboard (`/leaderboard`) | **Ladder** | **Classement** |
| A player's Glicko-2 rating | **Rating** | **Cote** |
| The rating's deviation | **±** | **±** |
| A rating whose deviation is above the threshold | **Provisional** | **Provisoire** |
| A rating whose deviation is at or below it | **Settled** | **Établie** |
| A game that counts on the ladder (ADR 0155, ADR 0171) | **Ranked** | **Classée** (partie classée) |
| A game opened not to count | **Unranked** | **Hors classement** |

## Presentation and identifiers

These names are presentation only. Nothing below is renamed, and no game rule, balance value or simulation
behaviour moves with them:

- Domain types and enums: `Speed.Quick`, `Speed.Standard`, `RoundPhase.StartOfRound`, `Planning`, `Combat`,
  `EndOfRound`, `SubPhase`, `Tier`.
- Content ids and files: `tier:...:vN`, `data/Tiers/`, spell ids, the balance knobs and the content hash.
- Serialized values: commands (`{ "kind": "Speed", "speed": "Quick" }`), `waitingFor` values, DTOs, the HTTP
  API, traces, datasets and recorded sessions.
- CSS classes, element ids and test hooks of the static pages (`tab-mat`, `talent-*`, `speed-*`,
  `package-card`).

The table translates once, in [`table/terms.js`](../../table/terms.js): the tempo labels, the phase labels and the
stage label all come from there, so no page spells them out a second time. `table/terminology.test.js` reads the
tables of this page. It holds `terms.js` to the Player-facing EN column. It also fails when the table's pages, the
sentences of its scripts or the battle view use a legacy word that column replaced: Package, Talent atlas, Tier, PvP,
and Speed, Quick, Standard or Planning as a capitalised label; or a sentence the Before column lists, in any case.
The content studio is an authoring tool and keeps the content's own words (Tier, level) where they name the file
being edited.

French ships in one place: the official rulebook's French edition (`rules/fr/`, ADR 0193), whose build refuses
an English word where this page's FR column has another. The pages have no localization layer; `/rules` alone
reads in French. The promotion's French words, a cut's captions and a post's, are held to the same column by
`table/terminology.test.js`, with the rulebook build's check.

## Unchanged names

Approved and already in place, not revisited here: the mutation and spell names of
[package-renaming-plan.md](package-renaming-plan.md) -- Brute, Predator, Warped, their evolution paths and
their spells -- and the starting spells **Focus** and **Strike**.

## Still undecided

These keep their current words until a separate naming discussion settles them:

Energy gain, Ongoing effects, Turn order resolution, Tie order, Intent selection, Activation, Cleanup,
Finalization, Battlefield, Round, Match, Round recap, Critical hit, Passive, Capstone.

Until then, the rulebook's French edition (`rules/fr/`, ADR 0193) writes them as: partie (Match), round,
Résolution de l'ordre des tours, Ordre des égalités, Activation, Nettoyage (Cleanup), Clôture (Finalization),
critique, passif, clé de voûte (Capstone); and, for words of its own, frise (timeline) and brèche (sunder). A tie
between the teams is "tranchée au hasard" (ADR 0208), no longer a "départage". A French text elsewhere uses the
same words.

Historical records -- ADRs, journal entries, frozen experiment records, `spells.md` and the two
`tier-evolution-*` documents -- keep the words they were written in.
