import { Wordmark } from "./logo";

/** What the server sends before local data loads: the shell's shape, nothing pretending to be data. */
export function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh" aria-busy="true">
      <aside className="hidden w-60 shrink-0 px-4 pt-6 md:block">
        <div className="mb-8 px-2 py-1">
          <Wordmark />
        </div>
        <div className="h-10 rounded-control bg-stone-2" />
        <div className="mt-6 flex flex-col gap-2 px-3">
          {[64, 48, 56].map((w) => (
            <div key={w} className="h-3 rounded-pill bg-stone-2" style={{ width: w }} />
          ))}
        </div>
      </aside>
      <main className="flex-1 px-5 pt-20 md:px-14 md:pt-12">
        <div className="mx-auto max-w-[1080px]">
          <div className="h-3 w-32 rounded-pill bg-stone-2" />
          <div className="mt-5 h-14 w-80 rounded-control bg-stone-2" />
        </div>
      </main>
    </div>
  );
}
