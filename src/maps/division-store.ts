import {divisionZones, type DivisionAtlas, type Zone, type DivisionPack} from "./division-index.js";
import themes from "./data/divisions/themes.json" with {type: "json"};
import north from "./data/divisions/north-america.json" with {type: "json"};
import south from "./data/divisions/south-america.json" with {type: "json"};
import africa from "./data/divisions/africa.json" with {type: "json"};
import asia from "./data/divisions/asia.json" with {type: "json"};
import europe from "./data/divisions/europe.json" with {type: "json"};
import oceania from "./data/divisions/oceania.json" with {type: "json"};
import islands from "./data/divisions/islands.json" with {type: "json"};

// Node / CLI. The editor uses its browser store to fetch one chunk on demand.
const zones = {
  "north-america": north,
  "south-america": south,
  africa,
  asia,
  europe,
  oceania,
  islands,
  themes,
} as unknown as Record<Zone, DivisionPack>;
export function divisionData(country: string): DivisionAtlas | undefined {
  return zones[divisionZones(country)][country];
}
