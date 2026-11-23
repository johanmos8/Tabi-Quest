import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAppContainer } from '@app/appContainerContext';
import { groupPath } from '@app/paths';
import { DataError } from '@data/index';
import { useSessionUser } from '@features/auth';
import { useGroup } from '@features/groups';
import { CITIES, CITY_TBD, CITY_TBD_LABEL } from '@domain/groups';
import {
  formatCop,
  formatJpy,
  fromJpy,
  parseAmountInput,
  toJpy,
  type Currency,
  type EffectiveRates,
} from '@domain/money';
import {
  normalizeProposalDraft,
  PROPOSAL_CATEGORIES,
  PROPOSAL_CATEGORY_LABEL,
  NOTE_MAX,
  TITLE_MAX,
  type DraftField,
} from '@domain/proposalDraft';
import { Button, ChipGroup, Input, PageHeader, Textarea, useToast } from '@ui/components';
import { cn, TOUCH_TARGET } from '@ui/cn';
import { useEffectiveRates } from './useWishlistData';

export const COST_FORMAT_MESSAGE = 'Escribe el costo en números, por ejemplo 1.500.';
export const NO_RATE_HINT = 'Aún no hay tasa de cambio: por ahora escribe el costo en yenes.';

const CATEGORY_OPTIONS = PROPOSAL_CATEGORIES.map((c) => ({
  value: c,
  label: PROPOSAL_CATEGORY_LABEL[c],
}));
const CITY_OPTIONS = [
  { value: CITY_TBD, label: CITY_TBD_LABEL },
  ...CITIES.map((c) => ({ value: c.id, label: c.label })),
];
const CURRENCIES: readonly Currency[] = ['JPY', 'COP', 'USD'];

type Errors = Partial<Record<DraftField, string>>;

/**
 * Nueva propuesta (T-020 · PLAN-01.1–01.3, 01.5, 01.6). Lo mínimo es título y categoría: escribir,
 * tocar una categoría y guardar. Lo demás es opcional. El costo se puede escribir en yenes, pesos o
 * dólares y se guarda en yenes enteros. Funciona sin red: queda en la caché y sube al reconectar.
 */
export function NewProposalPage() {
  const { gid = '' } = useParams();
  const user = useSessionUser();
  const group = useGroup(gid);
  const planningRate = group.status === 'ready' ? group.group?.trip.planningRate : null;
  const rates = useEffectiveRates(planningRate);
  const { proposals } = useAppContainer();
  const navigate = useNavigate();
  const toast = useToast();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [cityId, setCityId] = useState<string>(CITY_TBD);
  const [cost, setCost] = useState('');
  const [currency, setCurrency] = useState<Currency>('JPY');
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const costJpy = costInJpy(cost, currency, rates);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: Errors = {};
    const costInvalid = costJpy !== null && Number.isNaN(costJpy);
    if (costInvalid) found.costJpy = COST_FORMAT_MESSAGE;
    const result = normalizeProposalDraft({
      title,
      category: category ?? '',
      cityId,
      costJpy: costInvalid ? null : costJpy,
      link,
      note,
    });
    if (!result.ok) Object.assign(found, result.errors, found);
    if (Object.keys(found).length > 0 || !result.ok) {
      setErrors(found);
      return;
    }
    setErrors({});
    setSaveError(null);
    setBusy(true);
    try {
      await proposals.create(gid, user.uid, result.value);
      toast({
        title: 'Propuesta creada',
        description: 'Ya cuenta con tu Quiero. El grupo la ve al instante.',
        tone: 'success',
      });
      void navigate(groupPath(gid, 'wishlist'), { replace: true });
    } catch (e) {
      setSaveError(
        e instanceof DataError && e.code === 'invalid-argument'
          ? e.message
          : 'No se pudo guardar la propuesta. Vuelve a intentarlo.',
      );
      setBusy(false);
    }
  }

  const hasErrors = Object.keys(errors).length > 0;
  const hint = costHint(costJpy, currency, rates);

  return (
    <>
      <PageHeader title="Nueva propuesta" />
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
          label="¿Qué propones?"
          name="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Fushimi Inari al amanecer"
          maxLength={TITLE_MAX * 2}
          autoComplete="off"
          {...(errors.title ? { error: errors.title } : {})}
        />

        <ChipGroup
          legend="Categoría"
          name="category"
          options={CATEGORY_OPTIONS}
          value={category}
          onChange={setCategory}
          {...(errors.category ? { error: errors.category } : {})}
        />

        <Button type="submit" block disabled={busy}>
          {busy ? 'Guardando…' : 'Proponer'}
        </Button>

        <section
          aria-labelledby="opcional"
          className="flex flex-col gap-6 border-t border-border pt-6"
        >
          <h2 id="opcional" className="font-bold">
            Si quieres, más detalles
          </h2>

          <ChipGroup
            legend="Ciudad"
            name="city"
            options={CITY_OPTIONS}
            value={cityId}
            onChange={setCityId}
            {...(errors.cityId ? { error: errors.cityId } : {})}
          />

          <div className="flex flex-col gap-3">
            <Input
              label="Costo estimado por persona"
              name="cost"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              inputMode="decimal"
              autoComplete="off"
              placeholder={currency === 'USD' ? '12,50' : '1.500'}
              {...(hint ? { hint } : {})}
              {...(errors.costJpy ? { error: errors.costJpy } : {})}
            />
            <ChipGroup
              legend="Moneda"
              name="currency"
              options={CURRENCIES.map((c) => ({
                value: c,
                label: c,
                disabled: c !== 'JPY' && !rates,
              }))}
              value={currency}
              onChange={(c) => setCurrency(c as Currency)}
              {...(rates ? {} : { hint: NO_RATE_HINT })}
            />
          </div>

          <Input
            label="Link"
            name="link"
            type="url"
            inputMode="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://"
            autoComplete="off"
            hint="Google Maps, Instagram, TikTok o la página del lugar."
            {...(errors.link ? { error: errors.link } : {})}
          />

          <Textarea
            label="Nota"
            name="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={NOTE_MAX * 2}
            placeholder="Por qué vale la pena, horarios, si hay que reservar…"
            {...(errors.note ? { error: errors.note } : {})}
          />

          <Button type="submit" block disabled={busy}>
            {busy ? 'Guardando…' : 'Proponer'}
          </Button>
        </section>

        <Link
          to={groupPath(gid, 'wishlist')}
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

/** Costo escrito → yenes enteros; null si está vacío y NaN si no se entiende o falta la tasa. */
function costInJpy(raw: string, currency: Currency, rates: EffectiveRates | null): number | null {
  const amount = parseAmountInput(raw, currency);
  if (amount === null || Number.isNaN(amount)) return amount;
  if (currency !== 'JPY' && !rates) return Number.NaN;
  return toJpy(amount, currency, rates ?? { jpyToCop: 1, jpyToUsd: 1 });
}

/** La conversión a la vista mientras se escribe (PLAN-01.5: se guarda en yenes). */
function costHint(costJpy: number | null, currency: Currency, rates: EffectiveRates | null) {
  if (costJpy === null || Number.isNaN(costJpy)) return undefined;
  if (currency !== 'JPY') return `Se guarda como ${formatJpy(costJpy)}.`;
  if (rates) return `≈ ${formatCop(fromJpy(costJpy, 'COP', rates))}.`;
  return undefined;
}
