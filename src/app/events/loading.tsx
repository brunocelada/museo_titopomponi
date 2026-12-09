export default function EventsLoading() {
  return (
    <main className="flex min-h-[55svh] items-center justify-center px-4 py-16">
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center gap-4 text-center"
      >
        {/* Loading spinner */}
        <span
          aria-hidden="true"
          className="h-10 w-10 animate-spin rounded-full border-4 border-primary/20 border-t-secondary"
        />

        <div className="space-y-2">
          <p className="font-semibold text-tertiary">Museo Tito Pomponi</p>

          <p className="text-sm text-foreground/65">
            Cargando eventos y actividades...
          </p>
        </div>
      </div>
    </main>
  );
}
