import { useState } from 'react';
import { Link } from 'react-router-dom';
import { readConsent, setConsent } from '../lib/analytics';
import { useT } from '../lib/i18n';

/** Small bottom banner; analytics cookies load only after "Accept". The choice is remembered on this device. */
export default function CookieConsent() {
  const { t } = useT();
  const [open, setOpen] = useState(() => readConsent() === null);
  if (!open) return null;
  const choose = (c: 'granted' | 'denied') => {
    setConsent(c);
    setOpen(false);
  };
  return (
    <div role="dialog" aria-label={t('Cookie settings')} className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-2xl rounded-2xl border border-ink/10 bg-card p-4 shadow-2xl sm:inset-x-6">
      <p className="text-sm text-ink-soft">
        {t('We use cookies to understand how the site is used (Google Analytics) and to show ads. You can accept or decline analytics cookies.')}{' '}
        <Link to="/privacy" className="font-semibold text-accent underline">
          {t('Privacy policy')}
        </Link>
      </p>
      <div className="mt-3 flex justify-end gap-2">
        <button className="btn-ghost" onClick={() => choose('denied')}>
          {t('Decline')}
        </button>
        <button className="btn-primary" onClick={() => choose('granted')}>
          {t('Accept')}
        </button>
      </div>
    </div>
  );
}
