"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, X } from "lucide-react";

interface PrivacyNoticeDialogProps {
  open: boolean;
  accepted: boolean;
  onClose: () => void;
  onAccept: () => void;
  onRevoke: () => void;
}

export default function PrivacyNoticeDialog({
  open,
  accepted,
  onClose,
  onAccept,
  onRevoke,
}: PrivacyNoticeDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const [materialRightsConfirmed, setMaterialRightsConfirmed] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  const allConfirmed =
    adultConfirmed && materialRightsConfirmed && privacyAccepted;

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleConsentChange(
    setter: (value: boolean) => void,
    checked: boolean,
  ) {
    setter(checked);

    // Modificar una declaración después de haber aceptado
    // revoca la aceptación anterior hasta que se confirme nuevamente.
    if (accepted) onRevoke();
  }

  function handleAccept() {
    if (!allConfirmed) return;

    onAccept();
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="privacy-notice-title"
      aria-describedby="privacy-notice-description"
      className="m-auto max-h-[88dvh] w-[calc(100%-2rem)] max-w-3xl overflow-hidden rounded-2xl border border-border bg-background p-0 text-foreground shadow-2xl backdrop:bg-black/60"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88dvh] flex-col">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-border p-5 sm:p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
              Museo Tito Pomponi
            </p>

            <h2
              id="privacy-notice-title"
              className="mt-2 text-xl font-semibold text-tertiary sm:text-2xl"
            >
              Aviso de privacidad y condiciones de recepción
            </h2>

            <p
              id="privacy-notice-description"
              className="mt-2 text-sm text-foreground/65"
            >
              Información sobre el tratamiento de tus datos y las condiciones
              para compartir materiales con el museo.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar aviso de privacidad"
            className="shrink-0 rounded-md p-2 text-foreground/60 transition-colors hover:bg-surface-secondary hover:text-foreground"
          >
            <X size={20} />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4">
            <p className="text-sm font-semibold text-foreground">
              Aviso provisional
            </p>

            <p className="mt-1 text-sm leading-relaxed text-foreground/70">
              Este texto es una versión preliminar para el desarrollo del
              formulario. Antes de habilitar la recepción pública de
              contribuciones deberán completarse la identidad y los datos de
              contacto del responsable del tratamiento de datos personales, así
              como revisarse las condiciones con el museo.
            </p>
          </div>

          <section className="space-y-2">
            <h3 className="font-semibold text-tertiary">
              1. Responsable y finalidad del tratamiento
            </h3>

            <p className="text-sm leading-relaxed text-foreground/75">
              Los datos proporcionados a través de este formulario serán
              tratados por{" "}
              <strong>
                [NOMBRE LEGAL DE LA PERSONA O ENTIDAD RESPONSABLE]
              </strong>
              , con domicilio en <strong>[DOMICILIO LEGAL A COMPLETAR]</strong>,
              en el marco de las actividades del Museo Tito Pomponi.
            </p>

            <p className="text-sm leading-relaxed text-foreground/75">
              La información se utilizará para recibir, identificar, administrar
              y evaluar las contribuciones enviadas al museo; responder
              consultas; y contactar a la persona remitente cuando esta lo haya
              solicitado.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-semibold text-tertiary">
              2. Datos recopilados
            </h3>

            <p className="text-sm leading-relaxed text-foreground/75">
              El formulario puede recopilar nombre completo, correo electrónico,
              número de teléfono cuando se proporcione, información descriptiva
              del material, comentarios y archivos adjuntos. Se solicitarán
              únicamente los datos necesarios para gestionar la contribución.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-semibold text-tertiary">
              3. Conservación y acceso a la información
            </h3>

            <p className="text-sm leading-relaxed text-foreground/75">
              La información será accesible únicamente para las personas
              autorizadas que intervengan en la recepción, evaluación y gestión
              de las contribuciones, y para los proveedores técnicos que
              resulten necesarios para prestar esos servicios.
            </p>

            <p className="text-sm leading-relaxed text-foreground/75">
              Los datos se conservarán durante el tiempo necesario para
              gestionar la contribución y cumplir las finalidades informadas,
              sin perjuicio de las obligaciones legales que pudieran
              corresponder.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-semibold text-tertiary">
              4. Derechos de la persona titular de los datos
            </h3>

            <p className="text-sm leading-relaxed text-foreground/75">
              De acuerdo con la Ley 25.326 de Protección de los Datos
              Personales, la persona titular podrá solicitar información sobre
              sus datos personales y ejercer los derechos de acceso,
              rectificación, actualización y supresión, conforme a las
              condiciones previstas por la normativa aplicable.
            </p>

            <p className="text-sm leading-relaxed text-foreground/75">
              Para ejercer estos derechos deberá utilizarse el siguiente canal:
              <strong> [CORREO O MEDIO DE CONTACTO A COMPLETAR]</strong>.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-semibold text-tertiary">
              5. Derechos sobre el material compartido
            </h3>

            <p className="text-sm leading-relaxed text-foreground/75">
              La persona remitente declara que es titular de los derechos sobre
              el material que comparte o que cuenta con autorización suficiente
              para enviarlo al museo.
            </p>

            <p className="text-sm leading-relaxed text-foreground/75">
              El envío autoriza su recepción, almacenamiento temporal y
              evaluación interna con fines de documentación, investigación y
              preservación patrimonial. No implica la transferencia de la
              titularidad de los derechos de propiedad intelectual ni concede,
              por sí mismo, autorización para publicar, reproducir o difundir
              públicamente el material.
            </p>

            <p className="text-sm leading-relaxed text-foreground/75">
              Cuando el material incluya imágenes, voces, datos personales u
              obras de terceros, la persona remitente deberá contar con las
              autorizaciones que correspondan. La eventual publicación requerirá
              las autorizaciones específicas que resulten necesarias.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-semibold text-tertiary">6. Marco normativo</h3>

            <p className="text-sm leading-relaxed text-foreground/75">
              Este aviso se formula teniendo en consideración la Ley 25.326 de
              Protección de los Datos Personales, la Ley 11.723 de Propiedad
              Intelectual y las disposiciones pertinentes del Código Civil y
              Comercial de la Nación, sin perjuicio de otras normas que resulten
              aplicables.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-semibold text-tertiary">
              7. Alcance de la contribución
            </h3>

            <p className="text-sm leading-relaxed text-foreground/75">
              El envío de información o archivos no garantiza su aceptación,
              incorporación a las colecciones ni publicación por parte del
              museo. Cada contribución podrá ser evaluada según su relevancia,
              estado, procedencia y posibilidades de documentación y
              preservación.
            </p>
          </section>

          <div className="border-t border-border pt-5">
            <h3 className="font-semibold text-tertiary">
              Declaraciones y aceptación
            </h3>

            <p className="mt-2 text-sm leading-relaxed text-foreground/65">
              Para continuar, debés confirmar las tres declaraciones. La
              aceptación de este aviso no reemplaza las autorizaciones
              específicas que puedan requerirse para publicar el material.
            </p>

            <div className="mt-5 space-y-4">
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-4">
                <input
                  type="checkbox"
                  checked={adultConfirmed}
                  onChange={(event) =>
                    handleConsentChange(setAdultConfirmed, event.target.checked)
                  }
                  className="mt-1 size-4 shrink-0 accent-primary"
                />

                <span className="text-sm leading-relaxed">
                  <strong>Mayoría de edad.</strong> Declaro que soy mayor de 18
                  años y que puedo realizar esta contribución por cuenta propia.
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-4">
                <input
                  type="checkbox"
                  checked={materialRightsConfirmed}
                  onChange={(event) =>
                    handleConsentChange(
                      setMaterialRightsConfirmed,
                      event.target.checked,
                    )
                  }
                  className="mt-1 size-4 shrink-0 accent-primary"
                />

                <span className="text-sm leading-relaxed">
                  <strong>Derechos y autorización sobre el material.</strong>{" "}
                  Declaro que soy titular de los derechos sobre el material
                  compartido o que cuento con autorización suficiente para
                  enviarlo. Autorizo su recepción, almacenamiento temporal y
                  evaluación interna por parte del museo, sin que ello implique
                  la cesión de derechos ni autorice su publicación.
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-4">
                <input
                  type="checkbox"
                  checked={privacyAccepted}
                  onChange={(event) =>
                    handleConsentChange(
                      setPrivacyAccepted,
                      event.target.checked,
                    )
                  }
                  className="mt-1 size-4 shrink-0 accent-primary"
                />

                <span className="text-sm leading-relaxed">
                  <strong>Protección de datos personales.</strong> Declaro haber
                  leído este aviso y presto mi consentimiento para el
                  tratamiento de los datos personales que proporciono, con las
                  finalidades y condiciones aquí informadas.
                </span>
              </label>
            </div>

            {accepted && (
              <p className="mt-4 flex items-center gap-2 text-sm font-medium text-green-700">
                <CheckCircle2 size={18} />
                Este aviso ya fue aceptado para el formulario actual.
              </p>
            )}
          </div>
        </div>

        <footer className="flex shrink-0 flex-col-reverse gap-3 border-t border-border bg-surface p-5 sm:flex-row sm:justify-end sm:p-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-border px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface-secondary"
          >
            Cerrar sin aceptar
          </button>

          <button
            type="button"
            onClick={handleAccept}
            disabled={!allConfirmed}
            className="inline-flex items-center justify-center rounded-md bg-primary px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-tertiary disabled:cursor-not-allowed disabled:opacity-40"
          >
            Aceptar y continuar
          </button>
        </footer>
      </div>
    </dialog>
  );
}
