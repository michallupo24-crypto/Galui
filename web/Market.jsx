import { MARKET } from './market-data.js';

/** The labour market right now, in a few official numbers. */
export default function Market() {
  if (!MARKET.length) return null;
  return (
    <section className="market" aria-label="שוק העבודה עכשיו">
      <h2>שוק העבודה עכשיו</h2>
      <dl>{MARKET.map((m) => <div key={m.name}><dt>{m.name}</dt><dd dir="ltr">{m.value}</dd><dd className="when">{m.when} · <a href={m.url} target="_blank" rel="noreferrer">{m.source}</a></dd></div>)}</dl>
    </section>
  );
}
