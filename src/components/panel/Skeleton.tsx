/** Sayfa gelene kadar yerini tutan gri kalıp. `lead`: etkinliğin sahneli ana ekranı; öbür sayfalar başlık ve listedir. */
export default function Skeleton({ kind }: { kind: "lead" | "list" }) {
  const rows = (n: number) => Array.from({ length: n }, (_, i) => (
    <div key={i} className="flex items-center justify-between gap-6 border-b border-line py-4"><span className="sk h-5 w-2/5" /><span className="sk h-5 w-1/5" /></div>
  ));
  return (
    <div role="status" data-skeleton className="contents">
      <span className="sr-only">Yükleniyor…</span>
      {kind === "lead" ? (
        <>
          <div aria-hidden className="lead"><header><div className="w-full max-w-md space-y-3"><span className="sk block h-9 w-4/5" /><span className="sk block h-5 w-3/5" /></div></header><div className="strip sk" /></div>
          <div aria-hidden className="split"><div>{rows(4)}</div><div>{rows(3)}</div></div>
        </>
      ) : (
        <>
          <div aria-hidden className="space-y-3"><span className="sk block h-9 w-56 max-w-full" /><span className="sk block h-5 w-96 max-w-full" /></div>
          <div aria-hidden>{rows(7)}</div>
        </>
      )}
    </div>
  );
}
