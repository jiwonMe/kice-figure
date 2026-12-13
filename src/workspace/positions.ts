import type {NumericValueRef} from "vega";
import type {BandSlot} from "../types.js";

export function positioned(ref: NumericValueRef, offset?: number | NumericValueRef): NumericValueRef {
  if (offset === undefined || offset === 0) return ref;
  if (ref.offset === undefined) return {...ref, offset};
  const previous = typeof ref.offset === "number" ? {value: ref.offset} : ref.offset;
  return {...ref, offset: positioned(previous, offset)};
}

// Offsets of nested category bands are measured from their parent. The fraction
// is relative to the innermost band used for this position.
export function bandPosition(bands: BandSlot[], fraction = 0): NumericValueRef {
  return bands.reduceRight<NumericValueRef | undefined>((inner, slot) => {
    const ref = {scale: slot.scale, field: slot.field};
    if (inner) return {...ref, offset: inner};
    return fraction ? {...ref, band: fraction} : ref;
  }, undefined)!;
}
