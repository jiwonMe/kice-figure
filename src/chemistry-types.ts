/** A branch is one drawn atom above or below its attachment point. */
export type BondOrder = 1 | 2 | 3;
export type Substituent = string | {symbol: string; order: BondOrder};
export type ChainAtom = string | {symbol: string; above?: Substituent; below?: Substituent};
export interface StructuralFormula {chain: ChainAtom[]; orders?: BondOrder[]}
interface MoleculeLayout {
  type: "molecule";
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
  caption?: {text: string; gap?: number; fontSize?: number};
}

export type MoleculeMark = MoleculeLayout & (StructuralFormula | {structures: StructuralFormula[]; panelGap?: number;
  captions?: boolean | {gap?: number; fontSize?: number}});

export type ElectronRing = number | {count: number; phase: number} | {
  /** Equally spaced slots around the ring. Index zero is at the top. */
  slots: number; occupied: number[]; phase?: number;
};
export interface ShellAtom {
  shells: ElectronRing[];
  charge?: number;
  label?: {text: string; gap?: number; fontSize?: number; charge?: boolean};
  gapBefore?: number;
}
interface ShellLayout {
  type: "electronShell";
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

export type ElectronShellMark = ShellLayout & (ShellAtom | {atoms: (Omit<ShellAtom,"shells"> & {shells?: ElectronRing[]})[]; shells?: ElectronRing[]; atomGap?: number});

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
