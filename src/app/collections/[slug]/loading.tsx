export default function Loading() {
  return (
    <main className="min-h-full animate-pulse">
      {/* Collection introduction */}
      <section className="bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          {/* Back navigation */}
          <div className="mb-8 h-5 w-44 rounded bg-foreground/10" />

          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.3fr_1fr] lg:gap-14">
            {/* Collection information */}
            <div className="space-y-5">
              <div className="h-3 w-28 rounded bg-foreground/10" />

              <div className="space-y-3">
                <div className="h-10 w-4/5 rounded bg-foreground/10 sm:h-12" />
                <div className="h-10 w-3/5 rounded bg-foreground/10 sm:h-12" />
              </div>

              <div className="space-y-2">
                <div className="h-4 w-full rounded bg-foreground/10" />
                <div className="h-4 w-5/6 rounded bg-foreground/10" />
              </div>

              <div className="h-4 w-36 rounded bg-foreground/10" />
            </div>

            {/* Collection cover */}
            <div className="aspect-[16/10] rounded-xl bg-foreground/10" />
          </div>
        </div>
      </section>

      {/* Collection items */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        {/* Section title */}
        <div className="mb-10 space-y-3">
          <div className="h-3 w-36 rounded bg-foreground/10" />
          <div className="h-9 w-72 max-w-full rounded bg-foreground/10" />
          <div className="h-4 w-full max-w-2xl rounded bg-foreground/10" />
        </div>

        {/* Search and filters */}
        <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="space-y-2">
              <div className="h-4 w-28 rounded bg-foreground/10" />
              <div className="h-12 w-full rounded-md border border-border bg-foreground/5" />
            </div>
          ))}
        </div>

        {/* Results information */}
        <div className="mb-6 h-4 w-48 rounded bg-foreground/10" />

        {/* Collection item cards */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <article
              key={index}
              className="overflow-hidden rounded-xl border border-border bg-background"
            >
              <div className="aspect-[4/3] bg-foreground/10" />

              <div className="space-y-4 p-5">
                <div className="h-3 w-28 rounded bg-foreground/10" />
                <div className="h-6 w-4/5 rounded bg-foreground/10" />

                <div className="space-y-2">
                  <div className="h-3 w-full rounded bg-foreground/10" />
                  <div className="h-3 w-5/6 rounded bg-foreground/10" />
                  <div className="h-3 w-2/3 rounded bg-foreground/10" />
                </div>

                <div className="h-4 w-32 rounded bg-foreground/10" />
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
