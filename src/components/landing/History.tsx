import { HISTORY } from "@/lib/history";

/** Her yıl bir bayrak direği: sahnede dinozorun koştuğu bayrakların devamı. En yeni yıl en önde. */
export default function History() {
  return (
    <ol className="hist">
      {[...HISTORY].reverse().map((h) => (
        <li key={h.no}>
          <h3><span className="sr-only">Game Jam </span>{h.no}</h3>
          <p className="hist-year">{h.year}</p>
          <p className="text-muted">{h.detail}</p>
          {h.winners && <ol>{h.winners.map((t, i) => <li key={t}><span aria-hidden>{i + 1}</span>{t}</li>)}</ol>}
          {h.note && <p className="hist-note">{h.note}</p>}
          <a href={h.source} target="_blank" rel="noopener noreferrer">Haberi oku<span className="sr-only">: Game Jam {h.no}, yeni sekmede açılır</span></a>
        </li>
      ))}
    </ol>
  );
}
