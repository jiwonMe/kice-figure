import {captionFonts} from "../../../src/maps/caption-style.js";
import {routeStroke} from "./route-stroke.js";
import {pinScale} from "./pin-scale.js";
import {windRose, windStyle} from "./pin-wind.js";
import {pinPie, pieStyle} from "./pin-pie.js";
import {cardStyle} from "../diagrams/card-schema.js";
import {
  atlasAreas,
  borderModes,
  divisionSchemes,
  worldProjections,
  maxWaypoints,
  mapGlyphs,
  areaEdges,
} from "../../../src/maps/world-types.js";
import {id as nonempty, inkPattern, positive, number, flag, object, fraction} from "../diagram-schema.js";
const ref = (name: string) => ({$ref: "#/definitions/" + name});
const nonnegative = {type: "number", minimum: 0};

export function mapDefinitions() {
  const defs: Record<string, {description?: string; properties: Record<string, unknown>}> = {};
  const longitude = {type: "number", minimum: -180, maximum: 180};
  const waypoint = object({lon: longitude, lat: {type: "number", minimum: -90, maximum: 90}, corner: flag}, [
    "lon",
    "lat",
  ]);
  const pin = object(
    {
      lon: longitude,
      lat: {type: "number", minimum: -90, maximum: 90},
      label: {type: "string"},
      anchorId: nonempty,
      routeAnchor: flag,
      windRose,
      pie: pinPie,
      value: nonnegative,
      readout: object({
        above: flag,
        text: {type: "string"},
        fontSize: positive,
        width: positive,
        height: positive,
        dx: number,
        dy: number,
        fill: nonempty,
        stroke: nonempty,
        strokeWidth: nonnegative,
      }),
      band: {type: "integer", minimum: 1, maximum: 9},
      card: object(
        {
          ...cardStyle.properties,
          coordinates: object(
            {
              axis: {enum: ["lon", "lat", "both"]},
              format: {enum: ["dms", "dm", "decimal"]},
              digits: {type: "integer", minimum: 0, maximum: 6},
              fontSize: positive,
            },
            ["axis"],
          ),
        },
        ["width"],
      ),
      dx: number,
      dy: number,
      leader: flag,
      leaderWidth: positive,
      leaderGap: nonnegative,
      labelFill: nonempty,
      labelFont: {enum: captionFonts},
      labelLeading: {type: "number", minimum: 0.5, maximum: 4},
      haloWidth: nonnegative,
      fontSize: positive,
      labelAngle: number,
      placeLabel: object({
        text: nonempty,
        dx: number,
        dy: number,
        fontSize: positive,
        labelFill: nonempty,
        labelFont: {enum: captionFonts},
        labelLeading: {type: "number", minimum: 0.5, maximum: 4},
        haloWidth: nonnegative,
        labelAngle: number,
      }, ["text"]),
      symbol: {enum: mapGlyphs},
      coreRatio: fraction,
      radius: positive,
      fill: nonempty,
      strokeWidth: nonnegative,
      area: object({rx: positive, ry: positive, angle: number, edge: {enum: areaEdges}, underlay: flag}, ["rx", "ry"]),
    },
    ["lon", "lat", "label"],
  );
  defs.mapCategories = object({
    groups: {type:"array",minItems:1,maxItems:64,items:object(
      {id:nonempty,text:{type:"string"},fill:nonempty,pattern:inkPattern},["id","text","fill"])},
    legend: object({
      x:number, y:number, title:{type:"string"}, fontSize:positive, spacing:nonnegative, swatchWidth:positive,
      swatchHeight:positive,horizontal:flag,frame:flag,includeEmpty:flag,other:object({text:{type:"string"}},["text"]),
    },["x","y"]),
  },["groups"]);
  defs.mapClasses = object(
    {
      breaks: {type: "array", items: number, minItems: 1},
      colors: {type: "array", items: nonempty, minItems: 2},
      legend: object({x: number, y: number, fontSize: positive, labels: {type: "array", items: nonempty}}, ["x", "y"]),
    },
    ["breaks", "colors"],
  );
  const regions = (pattern: string) => ({
    type: "array",
    items: object(
      {
        id: {type: "string", pattern},
        category: nonempty,
        fill: nonempty,
        pattern: inkPattern,
        value: number,
        label: {type: "string"},
        card: cardStyle,
        dx: number,
        dy: number,
        fontSize: positive,
        labelFill: nonempty,
        labelFont: {enum: captionFonts},
        labelLeading: {type: "number", minimum: 0.5, maximum: 4},
        haloWidth: nonnegative,
        leader: {type: "boolean"},
        leaderWidth: positive,
        leaderStyle: {enum: ["straight", "elbow", "fork"]},
        leaderOnly: flag,
        leaderHub: object({x: number, y: number, label: {type: "string"}, dx: number, dy: number}, ["x", "y"]),
        leaderTips: {
          type: "array",
          maxItems: 6,
          items: {anyOf: [{type: "null"}, object({x: fraction, y: fraction}, ["x", "y"])]},
        },
        leaderCount: {type: "integer", minimum: 1, maximum: 6},
        leaderRun: nonnegative,
        leaderLine: {type: "integer", minimum: 1},
        radius: nonnegative,
        symbolFill: nonempty,
      },
      ["id"],
    ),
  });
  const line = {
    stroke: nonempty,
    strokeWidth: nonnegative,
    dash: {type: "array", items: positive, minItems: 1, maxItems: 16},
  };
  const boundary={
    ...line,
    dash:{...line.dash,minItems:0},
    dashOffset:number,opacity:{type:"number",minimum:0,maximum:1},
    cap:{enum:["butt","round","square"]},join:{enum:["round","bevel","miter"]},
    casing:object({stroke:nonempty,width:nonnegative,solid:flag},["stroke","width"]),
  };
  const overrideList = (pattern: string) => ({
    type: "array",
    items: object({
      ...boundary,
      ids: {type: "array", items: {type: "string", pattern}, minItems: 2, maxItems: 2, uniqueItems: true},
      hidden: flag,
    }, ["ids"]),
  });
  const divisionCode = "^[A-Z]{2,3}-[0-9A-Z]{1,6}$";
  const graticules = {
    type: "array",
    maxItems: 72,
    items: {
      ...object(
        {
          ...line,
          axis: {enum: ["lat", "lon"]},
          degrees: {...number, minimum: -180, maximum: 180},
          labelAngle: {anyOf: [number, {const: "auto"}]},
          range: {type:"array",items:longitude,minItems:2,maxItems:2,uniqueItems:true},
          mode: {enum: ["line", "ticks", "both"]},
          edge: {enum: ["start", "end"]},
          twin: flag,
          tickLength: positive,
          label: {type: "string"},
          fontSize: positive,
          haloWidth: nonnegative,
          outside: flag,
          along: fraction,
          dx: number,
          dy: number,
        },
        ["axis", "degrees"],
      ),
      if: {properties: {axis: {const: "lat"}}},
      then: {properties: {degrees: {minimum: -90, maximum: 90, type: "number"}}},
      else: {properties: {range:{type:"array",items:{minimum:-90,maximum:90,type:"number"}}}},
    },
  };
  const pointLayers = {
    pinScale,
    windStyle,
    pieStyle,
    pins: {type: "array", items: pin},
    zones: {
      type: "array",
      items: object(
        {
          ...line,
          name: nonempty,
          vertices: {type: "array", minItems: 3, maxItems: maxWaypoints, items: waypoint},
          mode: {enum: ["curve", "straight"]},
          clip: {enum: ["land", "none"]},
          feather: nonnegative,
          fillOpacity: fraction,
          fill: nonempty,
          pattern: inkPattern,
        },
        ["vertices"],
      ),
    },
    routes: {
      type: "array",
      items: object(
        {
          ...routeStroke,
          via: {
            type: "array",
            maxItems: maxWaypoints,
            items: waypoint,
          },
          from: {type: "integer", minimum: 0},
          to: {type: "integer", minimum: 0},
          ...boundary,
          boundary: {enum:["land","free"]},
          strokeWidth: positive,
          mode: {enum: ["greatCircle", "straight", "curve"]},
          bend: number,
          arrow: {enum: ["start", "end", "both"]},
          headSize: positive,
        },
        ["from", "to"],
      ),
    },
  };
  const koreaRivers = object(
    {
      ids: {
        type: "array",
        items: {type: "string", pattern: "^[0-9]{7}$"},
        uniqueItems: true,
        minItems: 1,
        maxItems: 500,
      },
      stroke: nonempty,
      strokeWidth: nonnegative,
      fill: nonempty,
      dash: {type: "array", items: positive, minItems: 1, maxItems: 16},
    },
    ["ids"],
  );
  defs.koreaMap = object(
    {
      type: {const: "koreaMap"},
      ...pointLayers,
      name: nonempty,
      x: number,
      y: number,
      width: positive,
      height: positive,
      level: {enum: ["province", "city", "district"]},
      province: {type: "string", pattern: "^[0-9]{2}$"},
      provinces: {
        type: "array",
        items: {type: "string", pattern: "^[0-9]{2}$"},
        minItems: 1,
        maxItems: 17,
        uniqueItems: true,
      },
      include: {
        type: "array",
        items: {type: "string", pattern: "^[0-9]{2}([0-9]{3})?$"},
        minItems: 1,
        uniqueItems: true,
      },
      view: object({east: number, north: number, km: positive, rotation: number}, ["east", "north", "km"]),
      frameWidth: nonnegative,
      boundaries: flag,
      symbolDescriptions: flag,
      peninsula: object(
        {
          border: {enum: ["none", "solid", "dashed"]},
          neighbors: {enum: ["none", "adjacent", "all"]},
          fill: nonempty,
          strokeWidth: positive,
        },
        [],
      ),
      rivers: koreaRivers,
      lenses: {
        type: "array", maxItems: 8,
        items: object({
          lon: {type:"number",minimum:82.5,maximum:172.5},
          lat: {type:"number",exclusiveMinimum:-90,exclusiveMaximum:90},
          x: number, y: number, radius: positive, zoom: {...number,minimum:1,maximum:40},
          frameWidth: positive, linkWidth: positive,
          dash: {type:"array",items:positive,minItems:1,maxItems:16},
          links: {enum:["tangent","center","none"]},
          sourceFrame:flag, labels:flag,
        },["lon","lat","x","y","radius","zoom"]),
      },
      districtView: object(
        {
          province: {type: "string", pattern: "^[0-9]{2}$"},
          x: number,
          y: number,
          width: positive,
          height: positive,
          padding: nonnegative,
          cornerRadius: nonnegative,
          strokeWidth: nonnegative,
          frameWidth: nonnegative,
          fontSize: positive,
          sourceFrame: flag,
          sourceBoundaries: flag,
          dock: object({side: {enum: ["top", "right", "bottom", "left"]}, at: fraction}, ["side", "at"]),
          arrowWidth: nonnegative,
          bend: {type: "number", minimum: -1, maximum: 1},
          regions: regions("^[0-9]{5}$"),
          rivers: koreaRivers,
        },
        ["province", "x", "y", "width", "height"],
      ),
      insets: {
        type: "array",
        maxItems: 3,
        items: object(
          {
            area: {enum: ["ulleung", "dokdo", "jeju"]},
            mainIsland: {type: "boolean"},
            x: number,
            y: number,
            width: positive,
            height: positive,
            padding: nonnegative,
          },
          ["area", "x", "y", "width", "height"],
        ),
      },
      detail: {type: "number", minimum: 0, maximum: 5},
      islandMinKm2: nonnegative,
      outline: object(
        {
          mainland: {type: "boolean"},
          stroke: nonempty,
          strokeWidth: positive,
          dash: {type: "array", items: positive, minItems: 1},
        },
        [],
      ),
      provinceLines: object(
        {stroke: nonempty, strokeWidth: positive, dash: {type: "array", items: positive, minItems: 1}},
        [],
      ),
      scaleBar: object(
        {x: number, y: number, km: positive, fontSize: positive, strokeWidth: positive, framed: flag, compact: flag},
        ["x", "y", "km"],
      ),
      landFill: nonempty,
      stroke: nonempty,
      strokeWidth: nonnegative,
      fontSize: positive,
      regions: regions("^[0-9]{2}([0-9]{3})?$"),
      classes: ref("mapClasses"),
      categories: ref("mapCategories"),
    },
    ["type", "x", "y", "width", "height", "level"],
  );
  defs.koreaMap.description =
    "대한민국 행정구역(2025-01-01). 시도 2자리, 시군구 5자리 코드로 표시한다. pins는 경도·위도, routes의 from·to는 두 지점의 순번(0부터), via는 순서대로 지나는 경위도다.";
  const water = object({
    ...line,
    rank: {type: "integer", minimum: 0, maximum: 10},
    names: {type: "array", items: nonempty, uniqueItems: true, maxItems: 1000},
    fill: nonempty,
  });
  const interval = {type: "number", minimum: 0, maximum: 180, anyOf: [{const: 0}, {minimum: 1}]};
  const worldScaleBar = object(
    {x: number, y: number, km: positive, fontSize: positive, strokeWidth: positive, framed: flag, compact: flag},
    ["x", "y"],
  );
  defs.worldMap = object(
    {
      type: {const: "worldMap"},
      name: nonempty,
      x: number,
      y: number,
      width: positive,
      height: positive,
      projection: {enum: worldProjections},
      seam: {const: "atlantic"},
      millerFactor: {...positive, maximum: 0.99},
      centerLatitude: {type: "number", minimum: -90, maximum: 90},
      offsetX: number,
      clipAngle: {type: "number", minimum: 1, maximum: 180},
      frame: flag,
      detail: {type: "number", minimum: 0, maximum: 5},
      islandMinArea: nonnegative,
      graticules,
      scaleBar: worldScaleBar,
      enlargements: {
        type: "array",
        maxItems: 8,
        items: object(
          {
            x: number,
            y: number,
            width: positive,
            height: positive,
            lon: longitude,
            lat: {type: "number", minimum: -90, maximum: 90},
            zoom: {type: "number", minimum: 1, maximum: 512},
            links: {enum: ["dash", "line", "none"]},
            labels: {enum: ["detail", "both", "overview"]},
            cornerRadius: nonnegative,
            margin: nonnegative,
            sourceDot: positive,
            linkWidth: positive,
            sourceFrame: flag,
            overviewPins: flag,
            scaleBar: worldScaleBar,
            overviewRadius: positive,
            strokeWidth: positive,
            dash: {type: "array", items: nonnegative, maxItems: 16},
          },
          ["x", "y", "width", "height", "lon", "lat", "zoom"],
        ),
      },
      coordinateGrid: object({
        ...line,
        hidden: flag,
        labels: flag,
        fill: nonempty,
        fontSize: positive,
        zoom: {type: "number", minimum: 1, maximum: 32},
        centerLon: longitude,
        centerLat: {type: "number", minimum: -90, maximum: 90},
        latitude: {type: "number", minimum: 5, maximum: 90},
        longitude: {type: "number", minimum: 5, maximum: 180},
        lines: {...graticules, maxItems: 112},
      }),
      grid: object({...line, longitude: interval, latitude: interval, labels: flag, fontSize: positive}),
      rivers: water,
      lakes: water,
      parallel: {type: "number", minimum: 1, maximum: 85},
      centralMeridian: longitude,
      equator: number,
      scale: positive,
      stretchY: positive,
      waterFill: nonempty,
      landFill: nonempty,
      stroke: nonempty,
      strokeWidth: nonnegative,
      borders: {type: "boolean"},
      hideLakeBorders: flag,
      fillOnly: flag,
      joins: {
        type: "array",
        uniqueItems: true,
        maxItems: Object.keys(atlasAreas).length,
        items: object({id: {type: "string", pattern: "^[0-9]{3}$"}, area: {enum: Object.keys(atlasAreas)}}, [
          "id",
          "area",
        ]),
      },
      include: {type: "array", minItems: 1, uniqueItems: true, items: {type: "string", pattern: "^[0-9]{3}$"}},
      exclude: {type: "array", minItems: 1, uniqueItems: true, items: {type: "string", pattern: "^[0-9]{3}$"}},
      borderScope: object(
        {
          mode: {enum: borderModes},
          ids: {type: "array", uniqueItems: true, minItems: 1, items: {type: "string", pattern: "^[0-9]{3}$"}},
        },
        ["mode", "ids"],
      ),
      borderStyle: object(boundary),
      coastStyle: object(boundary),
      frameStyle: object(boundary),
      borderOverridesOnly: flag,
      borderOverrides: overrideList("^[0-9]{3}$"),
      equatorLabel: {type: "boolean"},
      equatorSide: {enum: ["left", "right"]},
      fontSize: positive,
      ...pointLayers,
      countries: regions("^[0-9]{3}$"),
      divisions: object(
        {
          ...boundary,
          country: {type: "string", pattern: "^([0-9]{3}|world)$"},
          countries: {type:"array", items:{ type:"string", pattern:"^[0-9]{3}$" },minItems:1,uniqueItems:true},
          scheme: {enum: divisionSchemes},
          boundaries: {enum: ["all", "contrast", "none"]},
          isolate: flag,
          borderOverridesOnly: flag,
          borderOverrides: overrideList(divisionCode),
          regions: regions(divisionCode),
        },
        ["country"],
      ),
      classes: ref("mapClasses"),
      categories: ref("mapCategories"),
    },
    ["type", "x", "y", "width", "height", "centralMeridian", "equator", "scale"],
  );
  defs.worldMap.description =
    "세계지도. scale은 투영 중심에서 1도당 px, equator는 도곽 위에서 투영 원점까지의 px. 지점은 경위도, 라벨은 지점 기준 px.";
  return defs;
}
