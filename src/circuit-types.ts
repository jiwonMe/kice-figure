export interface CircuitPoint {
  x: number;
  y: number;
}
export interface CircuitNode extends CircuitPoint {
  id: string;
  dot?: number;
  contact?: number;
}

/** A via point determines geometry only. Split a wire at a shared node to connect it. */
export type CircuitRoute =
  | {mode: "horizontalFirst" | "verticalFirst"}
  | {viaX: number}
  | {viaY: number}
  | {via: string[]};

export interface CircuitWire {
  id: string;
  from: string;
  to: string;
  route?: CircuitRoute;
  strokeWidth?: number;
}

export interface CircuitText {
  text: string;
  fontSize?: number;
  font?: string;
  italic?: boolean;
  align?: "left" | "center" | "right";
  fill?: string;
  haloWidth?: number;
  stroke?: string;
  strokeWidth?: number;
}
export type CircuitLabel = string | (CircuitText & {dx?: number; dy?: number});
export type CircuitAnnotation =
  | (CircuitPoint & CircuitText)
  | (CircuitPoint & {kind: "line"; x2: number; y2: number; dash?: number[]; strokeWidth?: number})
  | (CircuitPoint & {
      kind: "arrow";
      x2: number;
      y2: number;
      headLength?: number;
      headWidth?: number;
      double?: boolean;
      strokeWidth?: number;
    });

interface CircuitElement {
  id: string;
  strokeWidth?: number;
  placement?: {segment?: number; at?: number};
  label?: CircuitLabel;
  labels?: (CircuitText & {dx: number; dy: number})[];
}

type CircuitDevice = CircuitElement &
  (
    | {
        kind: "resistor" | "variableResistor" | "inductor";
        length?: number;
        amplitude?: number;
        turns?: number;
        flip?: boolean;
        lineWidth?: number;
      }
    | {
        kind: "battery";
        gap?: number;
        plateLength?: number;
        shortLength?: number;
        longWidth?: number;
        positive?: "from" | "to";
        cells?: number;
        lineWidth?: number;
      }
    | {
        kind: "capacitor";
        gap?: number;
        plateLength?: number;
        lineWidth?: number;
        fill?: string;
        dielectric?: {fill: string; coverage: number; anchor?: "top" | "bottom" | "left" | "right"};
        dimension?: {
          text: string;
          side?: "top" | "bottom";
          offset?: number;
          fontSize?: number;
          inset?: number;
          extension?: number;
          labelGap?: number;
          labelPosition?: "inside" | "outside";
          strokeWidth?: number;
        };
      }
    | {kind: "acSource"; radius?: number; amplitude?: number; lineWidth?: number}
    | {kind: "ammeter" | "voltmeter" | "galvanometer"; radius?: number; fontSize?: number; mode?: "ac" | "dc" | "plain"}
    | {
        kind: "switch";
        state?: "open" | "closed";
        length?: number;
        radius?: number;
        angle?: number;
        bladeLength?: number;
        lineWidth?: number;
        rest?: "center" | "near" | "far";
      }
    | {
        kind: "box" | "pnJunction";
        length?: number;
        thickness?: number;
        fill?: string;
        sections?: number;
        regions?: string[];
        fontSize?: number;
        lineWidth?: number;
      }
  );

/** A standalone device owns the route between its two terminals. */
export type CircuitTwoTerminal = CircuitDevice & CircuitWire;

/** A device inserted into a wire inherits the route and orientation of that wire. */
export type CircuitInline = CircuitDevice & {wire: string};

export interface CircuitSelector {
  id: string;
  kind: "selector";
  ports: {common: string; a: string; b: string; c?: string};
  selected: "a" | "b" | "c" | null;
  radius?: number;
  lineWidth?: number;
  angle?: number;
  bladeLength?: number;
  strokeWidth?: number;
}

export interface CircuitSupply {
  id: string;
  kind: "powerSupply";
  from: string;
  to: string;
  width: number;
  height: number;
  offset: number;
  textOffset?: number;
  text?: string;
  fontSize?: number;
  strokeWidth?: number;
  radius?: number;
  polarity?: "from" | "to";
}

export type CircuitComponent =
  | CircuitTwoTerminal
  | CircuitInline
  | CircuitSelector
  | CircuitSupply
  | import("./circuit-apparatus.js").ExtraComponent
  | import("./circuit-photo.js").ExtraComponent
  | import("./circuit-semiconductor.js").ExtraComponent;
export interface CircuitMark {
  type: "circuit";
  name?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  strokeWidth?: number;
  nodes: CircuitNode[];
  wires?: CircuitWire[];
  components: CircuitComponent[];
  annotations?: CircuitAnnotation[];
}
