// Район прототипа: центр Алматы (тот же, что в prototype/almaty.json).
export const AREA = {
  name: "Алматы, центр",
  minLng: 76.935,
  minLat: 43.25,
  maxLng: 76.967,
  maxLat: 43.267,
};

/** Разрешение H3: 10 — ячейка ~0.015 км², ребро ~66 м. */
export const H3_RES = 10;

/** Город целиком: фото вне этой рамки не принимаем. */
export const CITY = { minLng: 76.7, minLat: 43.1, maxLng: 77.2, maxLat: 43.45 };

export function inBox(lat: number, lng: number, b: { minLng: number; minLat: number; maxLng: number; maxLat: number }) {
  return lat >= b.minLat && lat <= b.maxLat && lng >= b.minLng && lng <= b.maxLng;
}

/** Расстояние в метрах (equirectangular, на масштабах города точности хватает). */
export function distM(lat1: number, lng1: number, lat2: number, lng2: number) {
  const k = Math.PI / 180;
  const x = (lng2 - lng1) * k * Math.cos(((lat1 + lat2) / 2) * k);
  const y = (lat2 - lat1) * k;
  return Math.sqrt(x * x + y * y) * 6371000;
}
