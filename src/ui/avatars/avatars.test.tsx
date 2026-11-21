import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AVATARS } from '@domain/profile';
import { Avatar } from './Avatar';

/** T-013 · SKIN-04: los 12 avatares se dibujan, cada uno distinto, solo con tokens de color. */
describe('Avatar', () => {
  it('dibuja cada avatar con su nombre accesible', () => {
    for (const { id, label } of AVATARS) {
      const { unmount } = render(<Avatar id={id} />);
      expect(screen.getByRole('img', { name: label })).toHaveAttribute('data-avatar', id);
      unmount();
    }
  });

  it('los 12 dibujos son distintos entre sí', () => {
    const drawings = AVATARS.map(({ id }) => {
      const { container, unmount } = render(<Avatar id={id} decorative />);
      // Sin el id del clipPath, que cambia en cada render.
      const markup = container.innerHTML.replace(/«[^»]*»|:r[0-9a-z]+:|_r_[0-9a-z]+_/g, '');
      unmount();
      return markup;
    });
    expect(new Set(drawings).size).toBe(12);
  });

  it('usa solo clases de tokens: ningún color literal', () => {
    for (const { id } of AVATARS) {
      const { container, unmount } = render(<Avatar id={id} />);
      expect(container.innerHTML).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
      expect(container.querySelectorAll('[fill], [stroke]')).toHaveLength(0);
      unmount();
    }
  });

  it('decorativo: oculto para lectores de pantalla', () => {
    const { container } = render(<Avatar id="sol" decorative />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('cada instancia tiene su propio recorte (dos avatares en la misma pantalla)', () => {
    const { container } = render(
      <>
        <Avatar id="sol" />
        <Avatar id="sol" />
      </>,
    );
    const ids = [...container.querySelectorAll('clipPath')].map((c) => c.id);
    expect(new Set(ids).size).toBe(2);
  });
});
