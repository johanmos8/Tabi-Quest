import { useId, type ReactNode } from 'react';
import { avatarLabel, type AvatarId } from '@domain/profile';
import { cn } from '../cn';

/**
 * Los 12 avatares originales de la app (T-013 · SKIN-04, registrados en docs/licenses.md). Figuras
 * geométricas y motivos tradicionales japoneses de dominio público, dibujados aquí mismo con los tokens
 * de color (cambian con el tema y, en M5, con la skin). Ninguno representa un personaje.
 */
const C = 24;

/** Punto a `r` del centro con ángulo en grados (0° = arriba, sentido horario). */
function polar(r: number, deg: number): [number, number] {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [C + r * Math.cos(rad), C + r * Math.sin(rad)];
}

function points(list: [number, number][]): string {
  return list.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
}

function polygon(sides: number, r: number, offset = 0): string {
  return points(Array.from({ length: sides }, (_, i) => polar(r, offset + (360 / sides) * i)));
}

function Seigaiha({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={12} className="fill-surface" />
      <circle cx={cx} cy={cy} r={9} className="fill-primary" />
      <circle cx={cx} cy={cy} r={6} className="fill-surface" />
      <circle cx={cx} cy={cy} r={3} className="fill-primary" />
    </g>
  );
}

const DRAWINGS: Record<AvatarId, { bg: string; art: ReactNode }> = {
  sol: { bg: 'fill-surface-2', art: <circle cx={C} cy={C} r={13} className="fill-accent" /> },
  luna: {
    bg: 'fill-primary',
    art: (
      <>
        <circle cx={C} cy={C} r={14} className="fill-surface" />
        <circle cx={30} cy={19} r={12} className="fill-primary" />
      </>
    ),
  },
  nami: {
    bg: 'fill-primary',
    art: (
      <>
        {[18, 30, 42, 54].flatMap((cy, row) =>
          (row % 2 === 0 ? [12, 36] : [0, 24, 48]).map((cx) => (
            <Seigaiha key={`${cx}-${cy}`} cx={cx} cy={cy} />
          )),
        )}
      </>
    ),
  },
  yama: {
    bg: 'fill-accent-soft',
    art: (
      <>
        <polygon points="2,42 24,12 46,42" className="fill-primary" />
        <polygon
          points="16.7,22 24,12 31.3,22 27.5,19.5 24,23 20.5,19.5"
          className="fill-surface"
        />
      </>
    ),
  },
  sakura: {
    bg: 'fill-accent-soft',
    art: (
      <>
        {[0, 72, 144, 216, 288].map((deg) => (
          <ellipse
            key={deg}
            cx={C}
            cy={14}
            rx={5.5}
            ry={9}
            transform={`rotate(${deg} ${C} ${C})`}
            className="fill-accent"
          />
        ))}
        <circle cx={C} cy={C} r={3.5} className="fill-surface" />
      </>
    ),
  },
  asanoha: {
    bg: 'fill-primary',
    art: (
      <g className="fill-none stroke-surface" strokeWidth={1.8} strokeLinejoin="round">
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <polyline
            key={deg}
            points={points([polar(8, deg - 30), polar(17, deg), polar(8, deg + 30)])}
          />
        ))}
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <line key={`l${deg}`} x1={C} y1={C} x2={polar(17, deg)[0]} y2={polar(17, deg)[1]} />
        ))}
      </g>
    ),
  },
  kikko: {
    bg: 'fill-success',
    art: (
      <g className="fill-none stroke-surface" strokeWidth={2.5} strokeLinejoin="round">
        <polygon points={polygon(6, 16, 30)} />
        <polygon points={polygon(6, 9, 30)} />
      </g>
    ),
  },
  shippo: {
    bg: 'fill-surface-2',
    art: (
      <g className="fill-none stroke-primary" strokeWidth={2.5}>
        {[
          [12, 24],
          [36, 24],
          [24, 12],
          [24, 36],
          [24, 24],
        ].map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={12} />
        ))}
      </g>
    ),
  },
  uroko: {
    bg: 'fill-warning',
    art: (
      <>
        {[20, 32, 44, 56].flatMap((base, row) =>
          [-12, 0, 12, 24, 36, 48].map((x) => {
            const left = x + (row % 2 === 0 ? 0 : 6);
            return (
              <polygon
                key={`${row}-${x}`}
                points={`${left},${base} ${left + 6},${base - 12} ${left + 12},${base}`}
                className="fill-surface"
              />
            );
          }),
        )}
      </>
    ),
  },
  ichimatsu: {
    bg: 'fill-surface',
    art: (
      <>
        {Array.from({ length: 36 }, (_, i) => {
          const col = i % 6;
          const row = Math.floor(i / 6);
          return (col + row) % 2 === 0 ? (
            <rect key={i} x={col * 8} y={row * 8} width={8} height={8} className="fill-success" />
          ) : null;
        })}
      </>
    ),
  },
  inazuma: {
    bg: 'fill-accent',
    art: <polygon points="29,5 14,27 23,27 18,43 35,20 26,20 32,5" className="fill-surface" />,
  },
  hoshi: {
    bg: 'fill-primary',
    art: (
      <polygon
        points={points(Array.from({ length: 10 }, (_, i) => polar(i % 2 === 0 ? 17 : 7, i * 36)))}
        className="fill-surface"
      />
    ),
  },
};

const sizes = { sm: 'size-8', md: 'size-12', lg: 'size-20' } as const;

export interface AvatarProps {
  id: AvatarId;
  size?: keyof typeof sizes;
  /** Decorativo cuando el nombre ya está al lado (p. ej. en el selector o junto al apodo). */
  decorative?: boolean;
  className?: string;
}

export function Avatar({ id, size = 'md', decorative = false, className }: AvatarProps) {
  const clipId = useId();
  const drawing = DRAWINGS[id];
  return (
    <svg
      viewBox="0 0 48 48"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : avatarLabel(id)}
      aria-hidden={decorative ? true : undefined}
      className={cn('shrink-0 rounded-full', sizes[size], className)}
      data-avatar={id}
    >
      <clipPath id={clipId}>
        <circle cx={C} cy={C} r={24} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <rect width={48} height={48} className={drawing.bg} />
        {drawing.art}
      </g>
    </svg>
  );
}
