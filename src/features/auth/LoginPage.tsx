import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAppContainer } from '@app/appContainerContext';
import { OfflineBanner } from '@app/OfflineBanner';
import {
  extractLink,
  INVALID_EMAIL_MESSAGE,
  INVALID_LINK_MESSAGE,
  isValidEmail,
  normalizeEmail,
} from '@domain/auth';
import { loginErrorMessage, type LoginAction as Action } from './loginErrors';
import { Button, Card, Hanko, Input } from '@ui/components';
import { clearPendingEmail, readPendingEmail, savePendingEmail } from './pendingEmail';
import type { LoginState } from './RequireSession';
import { SessionSplash } from './RequireSession';
import { useSession } from './sessionContext';

type Step =
  | { kind: 'choose' }
  | { kind: 'sent'; email: string }
  /** Se abrió el enlace en un navegador que no recuerda el correo (p. ej. Safari en vez de la PWA). */
  | { kind: 'confirm-email'; link: string }
  | { kind: 'completing' };

/** Adónde vuelve la persona al abrir el enlace del correo. */
function continueUrl(): string {
  return `${window.location.origin}/login`;
}

/**
 * Login (T-012 · ACC-03.1, ADR-003): Google por redirección y enlace mágico por correo. Como en iPhone
 * la PWA instalada no comparte almacenamiento con Safari, después de enviar el enlace se ofrece
 * "pega aquí el enlace que te llegó".
 */
export function LoginPage() {
  const { auth } = useAppContainer();
  const { state } = useSession();
  const location = useLocation();
  const from = (location.state as LoginState | null)?.from ?? '/';
  const currentUrl = `${window.location.origin}${location.pathname}${location.search}`;

  const [step, setStep] = useState<Step>(() => {
    const pending = readPendingEmail();
    return pending ? { kind: 'sent', email: pending } : { kind: 'choose' };
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<Action | null>(null);
  const started = useRef(false);

  async function complete(email: string, link: string) {
    setStep({ kind: 'completing' });
    setError(null);
    try {
      await auth.completeEmailLink(email, link);
      clearPendingEmail();
      // El cambio de sesión hace el resto: con sesión, esta pantalla redirige.
    } catch (e) {
      setError(loginErrorMessage('complete', e));
      setStep({ kind: 'sent', email });
    }
  }

  // ¿Se abrió esta página desde el enlace del correo? Una sola vez (StrictMode monta dos veces y el
  // enlace es de un solo uso: el segundo intento fallaría).
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void auth.isEmailLink(currentUrl).then((isLink) => {
      if (!isLink) return;
      const pending = readPendingEmail();
      if (pending) void complete(pending, currentUrl);
      else setStep({ kind: 'confirm-email', link: currentUrl });
    });
    // Solo al montar: la URL de llegada es la que trae el enlace.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (state.status === 'loading') return <SessionSplash />;
  if (state.status === 'signed-in') return <Navigate to={from} replace />;

  const sessionError =
    state.status === 'signed-out' && state.error ? loginErrorMessage('google', state.error) : null;

  async function google() {
    setBusy('google');
    setError(null);
    try {
      await auth.signInWithGoogle();
    } catch (e) {
      setError(loginErrorMessage('google', e));
      setBusy(null);
    }
  }

  async function sendLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const raw = String(new FormData(event.currentTarget).get('email') ?? '');
    if (!isValidEmail(raw)) {
      setError(INVALID_EMAIL_MESSAGE);
      return;
    }
    const email = normalizeEmail(raw);
    setBusy('send');
    setError(null);
    try {
      await auth.sendEmailLink(email, continueUrl());
      savePendingEmail(email);
      setStep({ kind: 'sent', email });
    } catch (e) {
      setError(loginErrorMessage('send', e));
    } finally {
      setBusy(null);
    }
  }

  async function pasteLink(event: FormEvent<HTMLFormElement>, email: string) {
    event.preventDefault();
    const link = extractLink(String(new FormData(event.currentTarget).get('link') ?? ''));
    if (!link || !(await auth.isEmailLink(link))) {
      setError(INVALID_LINK_MESSAGE);
      return;
    }
    await complete(email, link);
  }

  function confirmEmail(event: FormEvent<HTMLFormElement>, link: string) {
    event.preventDefault();
    const raw = String(new FormData(event.currentTarget).get('email') ?? '');
    if (!isValidEmail(raw)) {
      setError(INVALID_EMAIL_MESSAGE);
      return;
    }
    void complete(normalizeEmail(raw), link);
  }

  function restart() {
    clearPendingEmail();
    setError(null);
    setStep({ kind: 'choose' });
  }

  const shownError = error ?? sessionError;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <OfflineBanner />
      <main className="flex flex-1 flex-col justify-center gap-6 px-4 py-10">
        <div className="flex items-center gap-3">
          <Hanko char="旅" size="lg" label="旅, tabi: viaje" />
          <div>
            <p className="text-sm tracking-wide text-muted">Tabi Quest</p>
            <h1 className="font-display text-2xl font-bold">Entrar</h1>
          </div>
        </div>

        {shownError && (
          <p
            role="alert"
            className="rounded-control border border-danger p-3 text-sm font-bold text-danger"
          >
            {shownError}
          </p>
        )}

        {step.kind === 'completing' && (
          <p role="status" className="text-muted">
            Entrando…
          </p>
        )}

        {step.kind === 'choose' && (
          <>
            <Button block onClick={google} disabled={busy !== null}>
              {busy === 'google' ? 'Abriendo Google…' : 'Entrar con Google'}
            </Button>
            <p className="text-center text-sm text-muted">
              o con un enlace a tu correo, sin contraseña
            </p>
            <form noValidate onSubmit={sendLink} className="flex flex-col gap-3">
              <Input
                label="Correo"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                hint="Sirve cualquier correo, también iCloud."
                required
              />
              <Button type="submit" variant="secondary" block disabled={busy !== null}>
                {busy === 'send' ? 'Enviando…' : 'Enviarme el enlace'}
              </Button>
            </form>
          </>
        )}

        {step.kind === 'sent' && (
          <>
            <Card as="section">
              <h2 className="font-display text-lg font-bold">Revisa tu correo</h2>
              <p className="mt-1 text-sm text-muted">
                Te enviamos un enlace a <strong className="text-text">{step.email}</strong>. Si no
                llega en un par de minutos, mira en spam.
              </p>
            </Card>
            <form
              noValidate
              onSubmit={(e) => void pasteLink(e, step.email)}
              className="flex flex-col gap-3"
            >
              <Input
                label="Pega aquí el enlace que te llegó"
                name="link"
                type="url"
                inputMode="url"
                autoCapitalize="none"
                spellCheck={false}
                hint="Si instalaste la app en el iPhone, el correo abre Safari: copia el enlace y pégalo aquí."
              />
              <Button type="submit" block>
                Entrar con el enlace
              </Button>
            </form>
            <Button variant="ghost" block onClick={restart}>
              Usar otro correo o Google
            </Button>
          </>
        )}

        {step.kind === 'confirm-email' && (
          <form
            noValidate
            onSubmit={(e) => confirmEmail(e, step.link)}
            className="flex flex-col gap-3"
          >
            <p className="text-muted">
              Para terminar, escribe el correo al que te llegó el enlace.
            </p>
            <Input
              label="Correo"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
            />
            <Button type="submit" block>
              Entrar
            </Button>
          </form>
        )}
      </main>
    </div>
  );
}
