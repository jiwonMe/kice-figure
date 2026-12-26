import {annotations} from "../diagram-schema.js";
type Properties = Record<string, unknown>;
const number = {type:"number"}, positive = {type:"number",exclusiveMinimum:0};
const string = {type:"string",minLength:1}, boolean = {type:"boolean"};
const order = {enum:[1,2,3]};
const object = (properties: Properties, required: string[] = []) => ({type:"object",properties,required,additionalProperties:false});
const list = (items: unknown) => ({type:"array",minItems:1,items});
const ion=object({charge:{type:"integer"},brackets:boolean,gap:number,inset:number,lip:positive,fontSize:positive,
  label:object({text:string,gap:number,fontSize:positive},["text"])},["charge"]);
const pairAtom={symbol:string,lonePairs:{type:"array",items:{enum:["left","right","above","below"]},uniqueItems:true}};
const branch = {oneOf:[string,object({...pairAtom,order,dx:number,distance:positive},["symbol","order"])]};
const formula = {
  caption:object({text:string,gap:number,fontSize:positive},["text"]),
  chain:list({oneOf:[string,object({...pairAtom,above:branch,below:branch},["symbol"])]}),
  orders:{type:"array",items:order},ion
};
const count = {type:"integer",minimum:0,maximum:256};
const shell = {oneOf:[count,object({count,phase:number},["count","phase"]),object({
  slots:{type:"integer",minimum:1,maximum:256},occupied:{type:"array",uniqueItems:true,items:{type:"integer",minimum:0}},phase:number
},["slots","occupied"])]};
const atom = {shells:list(shell),charge:{type:"integer"},label:object({text:string,gap:number,fontSize:positive,charge:boolean},["text"])};

export function chemistryDefinitions() {
  const mol = {type:{const:"molecule"},annotations,name:string,x:number,y:number,spacing:positive,rowSpacing:positive,
    fontSize:positive,font:string,strokeWidth:positive,bondGap:number,bondSpacing:positive,
    lewis:object({dotRadius:positive,pairGap:positive,distance:positive})};
  const atomLayout = {type:{const:"electronShell"},annotations,name:string,x:number,y:number,radius:positive,pitch:positive,
    electronRadius:positive,nucleusRadius:positive,nucleus:{enum:["sphere","disk"]},strokeWidth:positive,
    brackets:boolean,bracketGap:number,bracketWidth:positive,bracketInset:number,fontSize:positive,labelGap:number,labelSize:positive};
  return {
    plateauSeries:object({
      type:{const:"plateauSeries"},name:string,from:object({data:string},["data"]),
      x:object({scale:string,field:string},["scale","field"]), y:object({scale:string,field:string},["scale","field"]),
      start:number,strokeWidth:positive,guides:object({levels:boolean,boundaries:boolean,last:boolean,
        samples:{type:"array",uniqueItems:true,items:number},
        stroke:string,strokeWidth:positive,strokeDash:{type:"array",items:{type:"number",minimum:0}}})
    },["type","from","x","y"]),
    haworth:object({
      type:{const:"haworth"},annotations,name:string,x:number,y:number,radius:positive,
      sugar:{enum:["glucose","galactose","mannose","fructose","nAcetylglucosamine","nAcetylmuramicAcid","ribose","deoxyribose"]},
      anomer:{enum:["alpha","beta"]},inverted:boolean,carbons:boolean,hydrogens:boolean,
      numbers:{enum:["none","all","ends","prime"]},fontSize:positive,strokeWidth:positive,accent:string,
      openSites:{type:"array",uniqueItems:true,items:{type:"integer",minimum:1,maximum:6}},
      emphasize:{type:"array",uniqueItems:true,items:{type:"integer",minimum:1,maximum:6}}
    },["type","x","y","radius","sugar","anomer"]),
    molecule:{oneOf:[
      object({...mol,...formula},["type","x","y","spacing","chain"]),
      object({...mol,structures:list(object(formula,["chain"])),panelGap:number,
        captions:{oneOf:[boolean,object({gap:number,fontSize:positive})]}},["type","x","y","spacing","structures"])
    ]},
    electronShell:{oneOf:[
      object({...atomLayout,...atom},["type","x","y","radius","shells"]),
      object({...atomLayout,shells:list(shell),atoms:list(object({...atom,gapBefore:number,sharedBefore:object({order,gap:positive,separation:positive},["order"])})),atomGap:number,enclosure:ion},["type","x","y","radius","atoms"])
    ]}
  };
}
