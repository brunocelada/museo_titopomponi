import type { Metadata } from "next";
import MediaSubmissionForm from "@/components/contact/MediaSubmissionForm";

export const metadata: Metadata = {
  title: "Compartí tus historias y recuerdos",
  description:
    "Compartí fotografías, documentos, testimonios y recuerdos con el Museo Tito Pomponi.",
};

export default function MediaFormPage() {
  return (
    <main className="min-h-full">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-semibold text-tertiary">
          Compartí tus historias y recuerdos
        </h1>

        <div className="mt-10">
          <MediaSubmissionForm />
        </div>
      </div>
    </main>
  );
}
