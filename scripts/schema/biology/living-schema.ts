import {annotations} from "../diagram-schema.js";
const number = {type: "number"};
const positive = {type: "number", exclusiveMinimum: 0};
const fraction = {type: "number", minimum: 0, maximum: 1};
const text = {type: "string", minLength: 1};
const record = (properties: Record<string, unknown>, required: string[] = []) =>
  ({type: "object", properties, required, additionalProperties: false});
const list = (items: unknown, minItems = 1) => ({type: "array", items, minItems});
const labels = (count: number) => ({...list(text, count), maxItems: count});
const body = {name: text, annotations, x: number, y: number, width: positive};
const base = ["type", "x", "y", "width"];
const clades = list({$ref: "#/definitions/clade"}, 2);

export const livingDefinitions = {
  lipidMembrane: record({type:{const:"lipidMembrane"}, ...body, height:positive,
    count:{type:"integer",minimum:1,maximum:500}, form:{enum:["patch","vesicle"]},
    leaflets:{enum:["both","outer","inner"]}, angle:number, headRadius:positive,
    outerFill:text, innerFill:text, stroke:text, strokeWidth:positive, tailWidth:positive,
    kink:{type:"number",minimum:-1,maximum:1}, gaps:list(record({start:fraction,end:fraction},["start","end"]),0)
  }, [...base,"height","count"]),
  sarcomere: record({type: {const: "sarcomere"}, ...body, height: positive,
    thin: {type: "number", exclusiveMinimum: 0, maximum: 0.5}, thick: fraction,
    rows: {type: "integer", minimum: 2, maximum: 100}, fontSize: positive, thinWidth: positive,
    thickWidth: positive, midlineWidth: positive, zWidth: positive,
    endLabels: labels(2), regionLabels: labels(3), spanLabel: text,
    measure: {enum: ["regions","filament","bands"]}, thickStroke: text, dimensionGap: positive, labelGap: number, endLabelGap: number, regionGap: number
  }, [...base,"height","thin","thick"]),
  locusTrack: record({type: {const: "locusTrack"}, ...body, rowHeight: positive,
    rowGap: {type:"number",minimum:0}, fontSize: positive, strokeWidth: positive, siteFill: text, promoterFill: text,
    sites: {...list(text), uniqueItems:true},
    siteLayout: record({start:fraction,pitch:fraction,width:fraction}, ["start","pitch","width"]),
    rows: list(record({sites: {...list(text,0), uniqueItems:true}, gene:text}, ["sites","gene"])),
    promoter: record({start:fraction, end:fraction}, ["start","end"])
  }, [...base,"rowHeight","sites","siteLayout","rows","promoter"]),
  cladogram: record({type:{const:"cladogram"}, ...body, height:positive, tree:clades, layout:{enum:["diagonal","horizontal"]},
    stem:{type:"number",minimum:0}, fontSize:positive, labelGap:number, strokeWidth:positive
  }, [...base,"height","tree"]),
  clade: {anyOf: [text, clades]}
};
