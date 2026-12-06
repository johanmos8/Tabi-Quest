import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TOUCH_TARGET } from '../cn';
import {
  Button,
  Card,
  EmptyState,
  Hanko,
  Input,
  Select,
  Sheet,
  ToastProvider,
  useToast,
} from './index';

/**
 * T-009: componentes base de la skin Tradicional.
 * jsdom no aplica el CSS de Tailwind, así que el tamaño táctil (≥ 48 px, NFR-08) se verifica
 * por la clase compartida TOUCH_TARGET en cada control interactivo; index.css lo refuerza en el navegador.
 */
function expectTouchTarget(el: HTMLElement) {
  for (const cls of TOUCH_TARGET.split(' ')) expect(el).toHaveClass(cls);
}

const ciudades = [
  { value: 'tokio', label: 'Tokio' },
  { value: 'kioto', label: 'Kioto' },
  { value: 'osaka', label: 'Osaka' },
];

describe('Button', () => {
  it('es type="button" por defecto y cumple el tamaño táctil', () => {
    render(<Button>Votar</Button>);
    const button = screen.getByRole('button', { name: 'Votar' });
    expect(button).toHaveAttribute('type', 'button');
    expectTouchTarget(button);
    expect(button).toHaveClass('bg-primary', 'text-on-primary');
  });

  it('aplica la variante, el ancho completo y respeta type="submit"', () => {
    render(
      <Button variant="danger" block type="submit">
        Eliminar
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Eliminar' });
    expect(button).toHaveAttribute('type', 'submit');
    expect(button).toHaveClass('text-danger', 'w-full');
  });

  it('llama a onClick', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Quiero</Button>);
    fireEvent.click(screen.getByRole('button', { name: 'Quiero' }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe('Card', () => {
  it('renderiza la etiqueta pedida y el tono de acento', () => {
    render(
      <ul>
        <Card as="li" tone="accent">
          Kiyomizu-dera
        </Card>
      </ul>,
    );
    const item = screen.getByRole('listitem');
    expect(item).toHaveTextContent('Kiyomizu-dera');
    expect(item).toHaveClass('border-accent');
  });

  it('usa div y borde normal por defecto', () => {
    const { container } = render(<Card>Nota</Card>);
    expect(container.firstElementChild?.tagName).toBe('DIV');
    expect(container.firstElementChild).toHaveClass('border-border');
  });
});

describe('Hanko', () => {
  it('con label es una imagen accesible', () => {
    render(<Hanko label="Misión cumplida" />);
    expect(screen.getByRole('img', { name: 'Misión cumplida' })).toHaveTextContent('済');
  });

  it('sin label es decorativo', () => {
    const { container } = render(<Hanko char="空" tone="muted" size="sm" />);
    const stamp = container.firstElementChild!;
    expect(stamp).toHaveAttribute('aria-hidden', 'true');
    expect(stamp).toHaveClass('border-dashed', 'size-8');
  });
});

describe('Input', () => {
  it('asocia la etiqueta y la ayuda', () => {
    render(<Input label="Título de la propuesta" hint="Basta con el nombre del lugar." />);
    const input = screen.getByLabelText('Título de la propuesta');
    expectTouchTarget(input);
    expect(input).toHaveAccessibleDescription('Basta con el nombre del lugar.');
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('marca el error y lo anuncia', () => {
    render(<Input label="Costo" id="costo" error="Escribe un número. Ejemplo: 1500." />);
    const input = screen.getByLabelText('Costo');
    expect(input).toHaveAttribute('id', 'costo');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Escribe un número. Ejemplo: 1500.');
    expect(input).toHaveClass('border-danger');
  });
});

describe('Select', () => {
  it('nombra el control con la etiqueta y muestra el placeholder', () => {
    render(<Select label="Ciudad" options={ciudades} hint="Puedes cambiarla después." />);
    const trigger = screen.getByRole('combobox', { name: 'Ciudad' });
    expectTouchTarget(trigger);
    expect(trigger).toHaveTextContent('Elige una opción');
    expect(trigger).toHaveAccessibleDescription('Puedes cambiarla después.');
  });

  it('abre con teclado y elige una opción', () => {
    const onValueChange = vi.fn();
    render(<Select label="Ciudad" options={ciudades} onValueChange={onValueChange} />);
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Ciudad' }), { key: 'Enter' });

    const listbox = screen.getByRole('listbox');
    const kioto = within(listbox).getByRole('option', { name: 'Kioto' });
    expectTouchTarget(kioto);
    fireEvent.click(kioto);
    expect(onValueChange).toHaveBeenCalledWith('kioto');
  });

  it('muestra el valor elegido', () => {
    render(<Select label="Ciudad" options={ciudades} defaultValue="osaka" />);
    expect(screen.getByRole('combobox', { name: 'Ciudad' })).toHaveTextContent('Osaka');
  });
});

describe('Sheet', () => {
  it('abre desde el disparador como diálogo con nombre y se cierra', () => {
    render(
      <Sheet
        title="¿Qué pasó?"
        description="Afecta a Kiyomizu-dera."
        trigger={<Button>Imprevisto</Button>}
      >
        <Button variant="secondary">Saltar esta actividad</Button>
      </Sheet>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Imprevisto' }));

    const dialog = screen.getByRole('dialog', { name: '¿Qué pasó?' });
    expect(dialog).toHaveAccessibleDescription('Afecta a Kiyomizu-dera.');
    const close = within(dialog).getByRole('button', { name: 'Cerrar' });
    expectTouchTarget(close);

    fireEvent.click(close);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('se puede controlar desde afuera y no exige descripción', () => {
    const onOpenChange = vi.fn();
    render(
      <Sheet title="Frases útiles" open onOpenChange={onOpenChange}>
        <p>すみません</p>
      </Sheet>,
    );
    expect(screen.getByRole('dialog', { name: 'Frases útiles' })).toHaveTextContent('すみません');
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe('Toast', () => {
  function Demo() {
    const toast = useToast();
    return (
      <Button
        onClick={() =>
          toast({ title: 'Voto guardado', description: 'Faltan 2 por votar.', tone: 'success' })
        }
      >
        Guardar
      </Button>
    );
  }

  it('muestra el aviso con título, descripción y botón de cierre', () => {
    render(
      <ToastProvider>
        <Demo />
      </ToastProvider>,
    );
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    });
    expect(screen.getByText('Voto guardado')).toBeInTheDocument();
    expect(screen.getByText('Faltan 2 por votar.')).toBeInTheDocument();

    const close = screen.getByRole('button', { name: 'Cerrar aviso' });
    expectTouchTarget(close);
    act(() => {
      fireEvent.click(close);
    });
    expect(screen.queryByText('Voto guardado')).not.toBeInTheDocument();
  });

  it('useToast falla con un mensaje claro sin proveedor', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Demo />)).toThrow('useToast necesita <ToastProvider>');
    vi.restoreAllMocks();
  });
});

describe('EmptyState', () => {
  it('invita a actuar con título, descripción y acción', () => {
    render(
      <EmptyState
        title="Propón el primer lugar"
        description="Lo que propongas aparece aquí para que el grupo vote."
        action={<Button>Nueva propuesta</Button>}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Propón el primer lugar' })).toBeInTheDocument();
    expect(screen.getByText(/aparece aquí/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nueva propuesta' })).toBeInTheDocument();
  });

  it('usa una ilustración propia si se pasa', () => {
    render(<EmptyState title="Estás al día" illustration={<span>🎌</span>} />);
    expect(screen.getByText('🎌')).toBeInTheDocument();
  });
});
