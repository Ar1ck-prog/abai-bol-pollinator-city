// Данные, которые /map получает сразу в HTML (считаются при сборке),
// чтобы панель, KPI и шкала сезона появлялись до загрузки MapLibre.
import type { Meta } from "./model";
import type { Month } from "./species";

export interface BootRec {
  index: number;
  x: number;
  y: number;
  lngLat: [number, number];
  plants: string[];
  gaps: Month[];
  closed: Month[];
  place: string;
  short: string;
  hungry: boolean;
  replace: boolean;
  green: number;
  useful: number;
  cell: number;
}

export interface MapBoot {
  meta: Meta;
  trees: number;
  /** у скольких деревьев вид подтверждён */
  identified: number;
  usefulShare: number;
  hungryShare: number;
  bloomByMonth: number[];
  gapMonths: Month[];
  hungryMonth: Month;
  /** доля ячеек с кормом по месяцам, % */
  monthShare: number[];
  coverage: number;
  reach: number[];
  networks: number[];
  recs: BootRec[];
}
