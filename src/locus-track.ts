import type {GroupMark, Mark} from "vega";
import type {LocusTrackMark} from "./living-types.js";

export function locusTrack(mark: LocusTrackMark): GroupMark {
  const {x, y, width, rowHeight, rowGap = rowHeight * .26, fontSize = rowHeight*.72,
    strokeWidth = 1.25, promoter, siteFill = "#e4e4e4", promoterFill = "#bebebe"} = mark;
  const {start, pitch, width: siteWidth} = mark.siteLayout;
  const sites = new Map(mark.sites.map((name, i) => [name, start+i*pitch]));
  if (sites.size !== mark.sites.length) throw new TypeError("locusTrack site names must be distinct");
  if (siteWidth <= 0 || (sites.size > 1 && pitch < siteWidth) ||
      start + (sites.size-1)*pitch + siteWidth > promoter.start || promoter.end <= promoter.start)
    throw new RangeError("locusTrack sites must be disjoint and precede the promoter");
  if (promoter.end >= 1) throw new RangeError("locusTrack needs room for the gene after the promoter");
  const boxes: {x: number; y: number; width:number; fill:string}[] = [];
  const text: {x:number; y:number; label:string}[] = [];
  for (const [i,row] of mark.rows.entries()) {
    const top = y + i*(rowHeight+rowGap);
    boxes.push({x,y:top,width,fill:"white"});
    function segment(start: number, end: number, fill: string, label: string) {
      boxes.push({x:x+start*width, y:top, width:(end-start)*width, fill});
      text.push({x:x+(start+end)*width/2, y:top+rowHeight/2, label});
    }
    for (const key of row.sites) {
      const site = sites.get(key);
      if (site === undefined) throw new TypeError("locusTrack references an unknown site: " + key);
      segment(site, site+siteWidth, siteFill, key);
    }
    segment(promoter.start,promoter.end,promoterFill,"프로모터");
    text.push({x:x+(1+promoter.end)*width/2, y:top+rowHeight/2,
      label:"유전자 " + (/^[a-z]$/u.test(row.gene) ? "*" + row.gene + "*" : row.gene)});
  }
  const marks: Mark[] = [
    {type:"rect",from:{data:"regions"},encode:{update:{x:{field:"x"},y:{field:"y"},
      width:{field:"width"},height:{value:rowHeight},fill:{field:"fill"},stroke:{value:"black"},strokeWidth:{value:strokeWidth}}}},
    {type:"text",from:{data:"labels"},encode:{update:{x:{field:"x"},y:{field:"y"},text:{field:"label"},
      align:{value:"center"},baseline:{value:"middle"},fontSize:{value:fontSize}}}}
  ];
  return {type:"group",...(mark.name && {name:mark.name}),data:[{name:"regions",values:boxes},{name:"labels",values:text}],marks};
}
