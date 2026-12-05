export interface MutationLayer { id: string; family: string; stage: number; motif: string; slot: string; }
export interface Creature {
  id: string; name: string; form: string; health: number; maxHealth: number;
  energy: number; totalDefense: number; conditions: string[]; isAlive: boolean;
}
// The one action the lab offers, carried by the state so no module hardcodes who acts or who may be hit.
export interface SampleAction { actor: string; label: string; targets: readonly string[]; }
// The stages of the one sample, in the order they are reached; `windup` and `impact` are the cast in flight.
export type Stage = 'decision' | 'targeting' | 'windup' | 'impact' | 'resolved';
export interface LabState {
  stage: Stage; target: string | null; inspected: string; action: SampleAction;
  board: { allies: Creature[]; enemies: Creature[]; roundNumber: number; phase: string;
    timeline: { creature: string; owner: string; speed: string }[]; slot: string };
  changes: { creature: string; health?: number; energy?: number; defeated?: boolean }[];
}
// `head` is the y of the figure's visible top at rest, read from its picture by the scene: the layout gives the slot,
// which on a wide field stands far above a figure scaled to fit its width (#1323).
export interface CaptionBox { left: number; top: number; right: number; bottom: number; }
export interface Placement { x: number; y: number; size: number; hitWidth: number; lift?: number; caption?: number; head?: number; nameRoom?: number; badgesRow?: boolean; shortField?: boolean; besideHead?: boolean; }
// `staging` is the card's own list of beats, as the host serves it (ADR 0196); `table/battle-staging.js` reads it.
export interface SpellVisual { family: string; motif: string; delivery: string; staging?: unknown; }
export const creaturesOf = (state: LabState) => [...state.board.allies, ...state.board.enemies];
export const isEnemy = (state: LabState, id: string) => state.board.enemies.some(one => one.id === id);

// A render frame has presentation state only. The live adapter never imports the lab's sample or reducer.
export interface UpkeepMarker {
  id: string; name: string; side: string; lines: { text: string; tone: string }[];
}
// A public mutation reveal as the battlefield writes it: the mutation and its Stage, on one line; what it bought is
// the receipt's and See's to say (#1398).
export interface MutationRevealMarker {
  id: string; mutation: string; stage: number | null; colour: string;
}
export interface SceneFrame {
  round: number | null;
  mutationFocus?: string;
  // The creatures the field lights in blue: the one the turn-order strip points at, or the ties being ordered.
  focus?: readonly string[];
  // The caster whose critical lands now: the field says `Crit!` beside it, and draws no die (ADR 0208).
  crit?: { id: string; key: string } | null;
  // `captions`: what each part of each creature's caption draws, in the field's own pixels, read by the page (#1375).
  // `names`: the box of each creature's name alone, which a crest standing on it hides.
  reveal?: { round: number; inset?: number; captions?: Record<string, CaptionBox[]>; names?: Record<string, CaptionBox>; markers: MutationRevealMarker[] };
  upkeep?: { markers: UpkeepMarker[]; recorded: boolean; round: number };
  stage: Stage; target: string | null; actor: string | null; targets: readonly string[]; selected?: readonly string[];
  cue?: { kind: string; struck: string[]; effects: { creature: string; text: string; tone: string; wound: boolean }[];
    visual: SpellVisual; recipients: string[]; contact: string[];
    changes: { creature: number; health?: number; energy?: number; defeated?: boolean }[];
    roll?: { critical: boolean } | null };
  // `evolution` is the illustration and capstone effects the creature's purchases resolve to (ADR 0151); a frame
  // without it (the lab's samples) draws the audited sprites as before.
  // `statuses` are the icon keys of its lasting conditions, as its badges show them (condition-icons.ts).
  creatures: { id: string; form: string; layers?: MutationLayer[]; isAlive: boolean; enemy: boolean; statuses?: string[];
    evolution?: { artworkId: string | null; capstoneEffectIds: string[] } }[];
}
export const labSceneFrame = (state: LabState, round = state.board.roundNumber): SceneFrame => ({
  round, stage: state.stage, target: state.target, actor: state.action.actor, targets: state.action.targets,
  creatures: creaturesOf(state).map(one => ({ ...one, enemy: isEnemy(state, one.id) })),
});
