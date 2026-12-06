import { useId, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAppContainer } from '@app/appContainerContext';
import { groupPath } from '@app/paths';
import { DataError } from '@data/index';
import {
  DESCRIPTION_MAX,
  MAX_OPTIONS,
  MIN_OPTIONS,
  normalizeDecisionDraft,
  OPTION_LABEL_MAX,
  QUESTION_MAX,
  type DecisionDraftField,
} from '@domain/decisions';
import { useSessionUser } from '@features/auth';
import { Button, ChipGroup, Input, PageHeader, Textarea, useToast } from '@ui/components';
import { cn, TOUCH_TARGET } from '@ui/cn';
import { defaultClosing, fromLocalInput, toLocalInput } from './closingTime';

type Errors = Partial<Record<DecisionDraftField, string>>;

/** Nueva decisión (T-030 · PLAN-08.1): pregunta, 2–10 opciones, tipo de voto y fecha de cierre. */
export function NewDecisionPage() {
  const { gid = '' } = useParams();
  const user = useSessionUser();
  const { decisions } = useAppContainer();
  const navigate = useNavigate();
  const toast = useToast();

  const [question, setQuestion] = useState('');
  const [description, setDescription] = useState('');
  const [options, setOptions] = useState([
    { key: 0, label: '' },
    { key: 1, label: '' },
  ]);
  const [multi, setMulti] = useState(false);
  const [closesAt, setClosesAt] = useState(() => toLocalInput(defaultClosing(Date.now())));
  const [errors, setErrors] = useState<Errors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nextKey = useRef(2);
  const focusKey = useRef<number | null>(null);
  const firstOption = useRef<HTMLInputElement>(null);
  const secondOption = useRef<HTMLInputElement>(null);
  const optionsErrorId = useId();

  function addOption() {
    const key = nextKey.current++;
    focusKey.current = key;
    setOptions((list) => [...list, { key, label: '' }]);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft = {
      question,
      description,
      options: options.map((o) => o.label),
      multi,
      closesAt: fromLocalInput(closesAt),
    };
    const result = normalizeDecisionDraft(draft, Date.now());
    setSaveError(null);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const { committed } = await decisions.create(gid, user.uid, draft);
      committed.catch(() =>
        toast({
          title: 'El servidor no aceptó la decisión. Revisa la fecha de cierre y créala de nuevo.',
          tone: 'danger',
        }),
      );
      toast({
        title: 'Decisión creada',
        description: 'El grupo ya puede votar.',
        tone: 'success',
      });
      void navigate(groupPath(gid, 'decisions'), { replace: true });
    } catch (e) {
      setSaveError(
        e instanceof DataError && e.code === 'invalid-argument'
          ? e.message
          : 'No se pudo guardar la decisión. Vuelve a intentarlo.',
      );
      setBusy(false);
    }
  }

  const hasErrors = Object.keys(errors).length > 0;

  return (
    <>
      <PageHeader title="Nueva decisión" />
      <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-6 pb-8">
        {(hasErrors || saveError) && (
          <p
            role="alert"
            className="rounded-control border border-danger p-3 text-sm font-bold text-danger"
          >
            {saveError ?? 'Revisa los campos marcados.'}
          </p>
        )}

        <Input
          label="¿Qué hay que decidir?"
          name="question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="¿Pase de tren o tiquetes sueltos?"
          maxLength={QUESTION_MAX * 2}
          autoComplete="off"
          {...(errors.question ? { error: errors.question } : {})}
        />

        <fieldset
          className="flex flex-col gap-3"
          {...(errors.options ? { 'aria-describedby': optionsErrorId } : {})}
        >
          <legend className="mb-2 font-bold">Opciones</legend>
          {options.map((option, i) => (
            <div key={option.key} className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  label={`Opción ${i + 1}`}
                  name={`option-${i + 1}`}
                  value={option.label}
                  onChange={(e) => {
                    const label = e.target.value;
                    setOptions((list) =>
                      list.map((o) => (o.key === option.key ? { ...o, label } : o)),
                    );
                  }}
                  maxLength={OPTION_LABEL_MAX * 2}
                  autoComplete="off"
                  className="w-full"
                  ref={(node) => {
                    if (i === 0) firstOption.current = node;
                    if (i === 1) secondOption.current = node;
                    if (node && focusKey.current === option.key) {
                      focusKey.current = null;
                      node.focus();
                    }
                  }}
                />
              </div>
              {options.length > MIN_OPTIONS && (
                <Button
                  variant="secondary"
                  aria-label={`Quitar la opción ${i + 1}`}
                  onClick={() => {
                    setOptions((list) => list.filter((o) => o.key !== option.key));
                    // El botón desaparece: el foco pasa a la primera opción que queda.
                    (i === 0 ? secondOption : firstOption).current?.focus();
                  }}
                >
                  Quitar
                </Button>
              )}
            </div>
          ))}
          {errors.options && (
            <p id={optionsErrorId} className="text-sm font-bold text-danger">
              {errors.options}
            </p>
          )}
          {options.length < MAX_OPTIONS && (
            <Button variant="secondary" onClick={addOption}>
              Agregar otra opción
            </Button>
          )}
        </fieldset>

        <ChipGroup
          legend="¿Cuántas puede elegir cada quien?"
          name="multi"
          options={[
            { value: 'one', label: 'Una opción' },
            { value: 'many', label: 'Varias opciones' },
          ]}
          value={multi ? 'many' : 'one'}
          onChange={(v) => setMulti(v === 'many')}
        />

        <Input
          label="Cierra el"
          name="closesAt"
          type="datetime-local"
          value={closesAt}
          onChange={(e) => setClosesAt(e.target.value)}
          hint="En la hora de tu teléfono. Después de cerrar ya no se puede votar."
          {...(errors.closesAt ? { error: errors.closesAt } : {})}
        />

        <Textarea
          label="Descripción (opcional)"
          name="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={DESCRIPTION_MAX * 2}
          placeholder="Datos que ayuden a decidir: precios, links, ventajas…"
          {...(errors.description ? { error: errors.description } : {})}
        />

        <Button type="submit" block disabled={busy}>
          {busy ? 'Guardando…' : 'Crear decisión'}
        </Button>
        <Link
          to={groupPath(gid, 'decisions')}
          className={cn(
            TOUCH_TARGET,
            'inline-flex items-center justify-center text-sm font-bold text-muted underline',
          )}
        >
          Cancelar
        </Link>
      </form>
    </>
  );
}
