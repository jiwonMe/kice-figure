import type {DiagramAnnotation} from "../graphics/diagram-types.js";
export type PairSide = "left" | "right" | "above" | "below";
export interface PairAtom {symbol:string;lonePairs?:PairSide[]}
export interface IonFrame {
  charge:number;
  brackets?:boolean;
  gap?:number;
  inset?:number;
  lip?:number;
  fontSize?:number;
  label?:{text:string;gap?:number;fontSize?:number};
}
/** Side branches are attached to a backbone atom. Offsets follow that atom. */
export type BondOrder = 1 | 2 | 3;
export type Substituent = string | (PairAtom & {order:BondOrder; dx?:number; distance?:number});
export type ChainAtom = string | (PairAtom & {above?:Substituent; below?:Substituent});
export interface StructuralFormula {caption?:{text:string;gap?:number;fontSize?:number};chain: ChainAtom[]; orders?: BondOrder[];ion?:IonFrame}
interface MoleculeLayout {
  type: "molecule";
  annotations?:DiagramAnnotation[];
  name?: string;
  x: number; y: number;
  /** Horizontal centre-to-centre pitch of the backbone. */
  spacing: number;
  rowSpacing?: number;

  fontSize?: number;
  font?: string;
  strokeWidth?: number;
  bondGap?: number;
  bondSpacing?: number;
  /** Replace bond strokes with paired electrons and show explicit lone pairs. */
  lewis?:{dotRadius?:number;pairGap?:number;distance?:number};
}

export type MoleculeMark = MoleculeLayout & (StructuralFormula | {structures: StructuralFormula[]; panelGap?: number;
  captions?: boolean | {gap?: number; fontSize?: number}});

export type ElectronRing = number | {count: number; phase: number} | {
  /** Equally spaced slots around the ring. Index zero is at the top. */
  slots: number; occupied: number[]; phase?: number;
};
export interface SharedPair {
  order:BondOrder;
  /** Distance between adjacent pairs, in print units. */
  gap?:number;
  /** Omit to place the two electrons at shell intersections. */
  separation?:number;
}
export interface ShellAtom {
  shells: ElectronRing[];
  charge?: number;
  label?: {text: string; gap?: number; fontSize?: number; charge?: boolean};
  gapBefore?: number;
  sharedBefore?:SharedPair;
}
interface ShellLayout {
  type: "electronShell";
  annotations?:DiagramAnnotation[];
  name?: string;
  x: number; y: number;
  /** Innermost ring radius. Later shells are spaced at pitch. */
  radius: number; pitch?: number;
  electronRadius?: number;
  nucleusRadius?: number;
  nucleus?: "sphere" | "disk";
  strokeWidth?: number;
  brackets?: boolean;
  bracketGap?: number; bracketWidth?: number; bracketInset?: number;
  fontSize?: number;
  labelGap?: number;
  labelSize?: number;
}

export type ElectronShellMark = ShellLayout & (ShellAtom | {atoms: (Omit<ShellAtom,"shells"> & {shells?: ElectronRing[]})[]; shells?: ElectronRing[]; atomGap?: number;enclosure?:IonFrame});

/** Ordered intervals are specified by their end coordinate and constant value. */
export interface PlateauSeriesMark {
  type: "plateauSeries";
  name?: string;
  from: {data: string};
  x: {scale: string; field: string}; y: {scale: string; field: string};
  start?: number;
  strokeWidth?: number;
  guides?: {
    levels?: boolean; boundaries?: boolean; last?: boolean;
    /** Additional coordinates whose active level is projected to the horizontal axis. */
    samples?: number[];
    stroke?: string; strokeWidth?: number; strokeDash?: number[];
  };
}
