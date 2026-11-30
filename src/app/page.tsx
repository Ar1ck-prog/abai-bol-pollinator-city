import { getSummary } from "@/lib/data.server";
import { ButtonLink } from "@/components/ui";

export default function Home() {
  const s = getSummary();
  return (
    <div className="wrap-page py-16">
      <h1 className="text-4xl font-bold">Город зелёный, но голодный для пчёл</h1>
      <p className="mt-4 text-muted">{s.trees} деревьев, полезных {s.usefulShare}%.</p>
      <ButtonLink href="/map" variant="pollen" size="lg" className="mt-6">Открыть карту</ButtonLink>
    </div>
  );
}
