interface SectionTitleProps {
  title: string;
  description?: string;
  eyebrow?: string;
  align?: "left" | "center";
  className?: string;
}

export default function SectionTitle({
  title,
  description,
  eyebrow,
  align = "left",
  className = "",
}: SectionTitleProps) {
  return (
    <div
      className={`mb-8 max-w-3xl ${
        align === "center" ? "mx-auto text-center" : "text-left"
      } ${className}`}
    >
      {eyebrow && (
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-secondary">
          {eyebrow}
        </p>
      )}

      <h2 className="text-2xl font-bold tracking-tight text-tertiary sm:text-3xl lg:text-4xl">
        {title}
      </h2>

      {description && (
        <p className="mt-3 text-base leading-relaxed text-foreground/75 sm:text-lg">
          {description}
        </p>
      )}
    </div>
  );
}
