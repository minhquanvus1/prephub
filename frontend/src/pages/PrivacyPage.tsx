import { SITE } from '../lib/site';
import { usePageMeta } from '../lib/usePageMeta';

/** Privacy policy. Required by Google AdSense (third-party advertising cookies must be disclosed). */
export default function PrivacyPage() {
  usePageMeta('Privacy policy', 'How GoIELTS collects, uses and protects your information, including cookies and advertising.');
  return (
    <article className="mx-auto max-w-3xl space-y-6 leading-relaxed">
      <h1 className="text-3xl font-bold">Privacy policy</h1>
      <p className="text-sm text-ink-soft">Last updated: November 2026</p>

      <Section title="What we collect">
        <ul className="list-disc space-y-1 pl-5">
          <li>Account details you give us: email address, display name and a securely hashed password.</li>
          <li>Your practice activity: test answers, scores, and the Writing and Speaking answers you submit for feedback.</li>
          <li>Technical data needed to run the site, such as your IP address (used for security and rate limiting).</li>
        </ul>
        <p>Speaking recordings stay in your browser and are never uploaded; only the text transcript you submit is stored.</p>
      </Section>

      <Section title="How we use it">
        <p>To run your account, score your practice, show your progress, keep the service secure, and improve GoIELTS. We do not sell your personal information.</p>
      </Section>

      <Section title="AI feedback">
        <p>
          When AI feedback or the study assistant is switched on, the text you submit (your essay, transcript or chat message) is sent to our AI provider
          to generate a reply. Don't include personal or sensitive information in your answers or messages.
        </p>
      </Section>

      <Section title="Cookies and local storage">
        <p>
          We use a secure cookie to keep you logged in, and your browser's local storage for preferences such as dark mode, text size and unsent drafts.
        </p>
      </Section>

      <Section title="Advertising">
        <p>
          We use Google AdSense to show ads. Third-party vendors, including Google, use cookies to serve ads based on your previous visits to this and
          other websites. Google's use of advertising cookies enables it and its partners to serve ads based on your visits to this site and/or other
          sites on the Internet.
        </p>
        <p>
          You can opt out of personalised advertising in{' '}
          <a className="font-semibold text-accent underline" href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">
            Google Ads Settings
          </a>
          , or opt out of some third-party vendors' cookies at{' '}
          <a className="font-semibold text-accent underline" href="https://www.aboutads.info/choices" target="_blank" rel="noopener noreferrer">
            aboutads.info
          </a>
          . Learn more in{' '}
          <a className="font-semibold text-accent underline" href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">
            how Google uses information from sites that use its services
          </a>
          .
        </p>
      </Section>

      <Section title="Emails and notifications">
        <p>
          We send account emails (confirm your address, reset your password) through an email delivery provider, and show in-app notifications such
          as tutor feedback, forum replies and payment confirmations. We don't send marketing emails without asking you first.
        </p>
      </Section>

      <Section title="How long we keep data">
        <p>
          Account and practice data are kept while your account is open. Email links expire within 3 days and are deleted after a week; read
          notifications are deleted after 90 days; payment records are kept as long as accounting law requires.
        </p>
      </Section>

      <Section title="Your rights">
        <p>
          Under Vietnam's Decree 13/2023/ND-CP on personal data protection you can ask to see, correct or delete your data, withdraw your consent, or
          object to processing. Email {SITE.email}; we answer within 72 hours where the law requires. Withdrawing consent may mean we can no
          longer provide parts of the service. You can also clear local storage in your browser settings.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          {SITE.operator} · {SITE.email}
        </p>
      </Section>
    </article>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
