export default function Loading() {
  return (
    <main className="flex min-h-[50svh] items-center justify-center px-4 py-16">
      <div
        role="status"
        className="flex items-center gap-3 text-sm text-foreground/70"
      >
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-primary/30 border-t-secondary" />
        Cargando elemento de la colección...
      </div>
    </main>
  );
}
