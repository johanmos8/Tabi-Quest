import { useId, useState, type ComponentType, type ReactNode, type SVGProps } from 'react';
import { Button, Card } from '@ui/components';
import { IconAddSquare, IconDotsVertical, IconShare } from '@ui/icons';
import type { InstallPlatform } from './platform';
import { useInstallState } from './useInstallState';

interface Step {
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  text: ReactNode;
}

const IOS_STEPS: Step[] = [
  {
    Icon: IconShare,
    text: (
      <>
        Toca <b>Compartir</b> en la barra de Safari.
      </>
    ),
  },
  {
    Icon: IconAddSquare,
    text: (
      <>
        Elige <b>Añadir a pantalla de inicio</b>. Si no aparece, desliza la lista hacia abajo.
      </>
    ),
  },
  {
    Icon: IconAddSquare,
    text: (
      <>
        Toca <b>Añadir</b> y abre Tabi Quest desde su ícono.
      </>
    ),
  },
];

const IOS_OTHER_STEPS: Step[] = [
  {
    Icon: IconShare,
    text: (
      <>
        Toca <b>Compartir</b>: en Chrome está arriba a la derecha, junto a la barra de direcciones.
      </>
    ),
  },
  IOS_STEPS[1]!,
  IOS_STEPS[2]!,
];

const ANDROID_STEPS: Step[] = [
  {
    Icon: IconDotsVertical,
    text: (
      <>
        Toca el menú <b>⋮</b> de Chrome, arriba a la derecha.
      </>
    ),
  },
  {
    Icon: IconAddSquare,
    text: (
      <>
        Elige <b>Instalar app</b> (o <b>Añadir a pantalla de inicio</b>).
      </>
    ),
  },
];

const STEPS: Record<Exclude<InstallPlatform, 'other'>, Step[]> = {
  'ios-safari': IOS_STEPS,
  'ios-other': IOS_OTHER_STEPS,
  android: ANDROID_STEPS,
};

const IOS_WHY =
  'Así abre a pantalla completa, funciona sin conexión y puede avisarte cuando te toque votar. En iPhone los avisos solo llegan con la app instalada.';

const WHY: Record<Exclude<InstallPlatform, 'other'>, string> = {
  'ios-safari': IOS_WHY,
  'ios-other': IOS_WHY,
  android: 'Así abre a pantalla completa, funciona sin conexión y te avisa cuando te toque votar.',
};

/**
 * Guía para añadir la PWA a la pantalla de inicio (T-034 · NFR-01). No aparece si ya está instalada,
 * en escritorio, ni durante 14 días después de "Ahora no".
 */
export function InstallGuide() {
  const { platform, standalone, canPrompt, promptInstall, dismissed, dismiss } = useInstallState();
  const [declined, setDeclined] = useState(false);
  const headingId = useId();

  if (standalone || dismissed || platform === 'other') return null;

  const steps = STEPS[platform];
  const showNativeButton = platform === 'android' && canPrompt && !declined;

  return (
    <Card as="section" aria-labelledby={headingId} className="flex flex-col gap-3">
      <div>
        <h2 id={headingId} className="font-display text-lg font-bold">
          Instala Tabi Quest en tu teléfono
        </h2>
        <p className="mt-1 text-sm text-muted">{WHY[platform]}</p>
      </div>

      {showNativeButton ? (
        <p className="text-sm">Chrome puede instalarla con un toque.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {steps.map(({ Icon, text }, index) => (
            <li key={index} className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-control border border-border bg-surface-2 text-primary">
                <Icon width={20} height={20} />
              </span>
              <span className="pt-1.5 text-sm">
                <span className="sr-only">Paso {index + 1}: </span>
                {text}
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="flex gap-2">
        {showNativeButton && (
          <Button
            className="flex-1"
            onClick={() =>
              void promptInstall().then((outcome) => {
                if (outcome === 'dismissed') setDeclined(true);
              })
            }
          >
            Instalar
          </Button>
        )}
        <Button variant="ghost" className={showNativeButton ? '' : 'self-start'} onClick={dismiss}>
          Ahora no
        </Button>
      </div>
    </Card>
  );
}
