import { t } from "../../i18n/index.js";
import type {InkPattern} from "../../drawing/pattern-motifs.js";
import type {MapRegion} from "../map-regions.js";
import {withTextOrigin} from "../../print/text-source.js";

export interface MapCategory {
  id: string;
  text: string;
  fill: string;
  pattern?: InkPattern;
}

export interface CategoryLegend {
  /** Upper left of the whole key, including the optional title. */
  x: number;
  y: number;
  title?: string;
  fontSize?: number;
  spacing?: number;
  swatchWidth?: number;
  swatchHeight?: number;
  horizontal?: boolean;
  frame?: boolean;
  includeEmpty?: boolean;
  other?: {text: string};
}
export interface MapCategories {
  groups: MapCategory[];
  legend?: CategoryLegend;
}

/** A category is a layer above explicit fills and numeric classes. Removing
 * membership restores the original source data, including any pattern. */
export function resolveCategory(row: MapRegion, categories?: MapCategories): MapRegion {
  if (!row.category) return row;
  const group = categories?.groups.find((g) => g.id === row.category);
  if (!group) throw new Error(t('지도에 정의되지 않은 분류입니다. {0}', row.category));
  return withTextOrigin(row, {...row, fill: group.fill, pattern: group.pattern});
}
export function checkCategoryIds(categories: MapCategories) {
  const seen = new Set<string>();
  for (const g of categories.groups) {
    if (seen.has(g.id)) throw new Error(t('지도 분류 ID가 중복됩니다. {0}', g.id));
    seen.add(g.id);
  }
}
