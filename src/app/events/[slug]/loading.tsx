export default function EventDetailLoading() {
  return (
    <main
      className="min-h-full"
      aria-busy="true"
      aria-label="Cargando información del evento"
    >
      {/* Event introduction skeleton */}
      <section className="bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          {/* Back navigation */}
          <div className="mb-8 h-5 w-36 animate-pulse rounded bg-border/60 motion-reduce:animate-none" />

          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-14">
            {/* Event information */}
            <div className="space-y-6">
              {/* Status */}
              <div className="h-7 w-32 animate-pulse rounded-md bg-border/60 motion-reduce:animate-none" />

              {/* Title and description */}
              <div className="space-y-4">
                <div className="h-12 w-4/5 animate-pulse rounded bg-border/60 motion-reduce:animate-none sm:h-14" />

                <div className="h-4 w-full animate-pulse rounded bg-border/60 motion-reduce:animate-none" />
                <div className="h-4 w-5/6 animate-pulse rounded bg-border/60 motion-reduce:animate-none" />
                <div className="h-4 w-3/5 animate-pulse rounded bg-border/60 motion-reduce:animate-none" />
              </div>

              {/* Date, time and location */}
              <div className="space-y-4 border-t border-border pt-6">
                <div className="h-5 w-48 animate-pulse rounded bg-border/60 motion-reduce:animate-none" />
                <div className="h-5 w-40 animate-pulse rounded bg-border/60 motion-reduce:animate-none" />
                <div className="h-5 w-56 animate-pulse rounded bg-border/60 motion-reduce:animate-none" />
              </div>
            </div>

            {/* Cover image */}
            <div className="aspect-[16/10] w-full animate-pulse rounded-xl bg-border/40 motion-reduce:animate-none" />
          </div>
        </div>
      </section>

      {/* Media gallery skeleton */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mb-10 max-w-3xl space-y-4">
          <div className="h-3 w-40 animate-pulse rounded bg-border/60 motion-reduce:animate-none" />

          <div className="h-9 w-64 max-w-full animate-pulse rounded bg-border/60 motion-reduce:animate-none" />

          <div className="h-4 w-full max-w-xl animate-pulse rounded bg-border/60 motion-reduce:animate-none" />
        </div>

        {/* Image placeholders */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="overflow-hidden rounded-xl border border-border bg-background"
            >
              <div className="aspect-[4/3] animate-pulse bg-border/40 motion-reduce:animate-none" />

              <div className="space-y-2 p-4">
                <div className="h-3 w-full animate-pulse rounded bg-border/60 motion-reduce:animate-none" />
                <div className="h-3 w-2/3 animate-pulse rounded bg-border/60 motion-reduce:animate-none" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
