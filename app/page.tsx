// Временная главная: список эндпоинтов для проверки бэкенда. Интерфейс делает Арлан.
const LINKS = [
  ["/api/plants", "база растений"],
  ["/api/zones?month=7", "зоны за июль"],
  ["/api/zones?month=9&problem=1", "проблемные зоны за сентябрь"],
  ["/api/photos?bbox=76.935,43.25,76.967,43.267", "фото в районе"],
  ["/data/greenness.geojson", "слой NDVI (Sentinel-2)"],
];

export default function Home() {
  return (
    <main style={{ maxWidth: 720, margin: "40px auto", padding: "0 16px", lineHeight: 1.6 }}>
      <h1>Pollinator City · API</h1>
      <p>Бэкенд работает. Контракт — в <code>docs/API.md</code>, прототип интерфейса — в <code>prototype/</code>.</p>
      <ul>
        {LINKS.map(([href, label]) => (
          <li key={href}><a href={href}>{href}</a> — {label}</li>
        ))}
      </ul>
    </main>
  );
}
