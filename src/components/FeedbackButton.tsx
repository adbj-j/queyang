import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { GITHUB_ISSUES_URL, GITHUB_REPO_URL } from '../externalLinks';
import { GitHubIcon } from './GitHubIcon';

const BILIBILI_FEEDBACK_URL = 'https://www.bilibili.com/opus/1281564747323408422';

const FeedbackIcon = ({ size = 18 }: { size?: number }) => (
  <svg viewBox="0 0 20 20" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
    <path d="M4.25 3.5h11.5A1.75 1.75 0 0 1 17.5 5.25v7A1.75 1.75 0 0 1 15.75 14H9l-4.25 3v-3.18a1.75 1.75 0 0 1-2-1.73V5.25A1.75 1.75 0 0 1 4.25 3.5Z" strokeLinejoin="round" />
    <path d="M6.25 7.25h7.5M6.25 10.25h5" strokeLinecap="round" />
  </svg>
);

function CloseIcon() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="m5 5 10 10M15 5 5 15" strokeLinecap="round" />
    </svg>
  );
}

function BilibiliIcon() {
  return (
    <svg viewBox="0 0 44 44" width="44" height="44" fill="none" aria-hidden>
      {[4.5, 22.5].map((x) => (
        <g key={x} transform={`translate(${x}, 0)`}>
          <path
            d="M1.2 15.8V27.6"
            stroke="currentColor"
            strokeWidth="2.15"
            strokeLinecap="round"
          />
          <ellipse
            cx="3.7"
            cy="24.4"
            rx="2.5"
            ry="3.15"
            stroke="currentColor"
            strokeWidth="2.15"
          />
          <path
            d="M9.4 21.4V27.6M12.6 15.8V27.6M15.8 21.4V27.6"
            stroke="currentColor"
            strokeWidth="2.15"
            strokeLinecap="round"
          />
          <circle cx="9.4" cy="17.2" r="1.25" fill="currentColor" />
          <circle cx="15.8" cy="17.2" r="1.25" fill="currentColor" />
        </g>
      ))}
    </svg>
  );
}

function ExternalLinkIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M9.5 2.5h4v4M13.25 2.75 7.5 8.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 8.5v3A1.5 1.5 0 0 1 10.5 13h-7A1.5 1.5 0 0 1 2 11.5v-7A1.5 1.5 0 0 1 3.5 3h3" strokeLinecap="round" />
    </svg>
  );
}

export function FeedbackButton({ open, onOpenChange }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation('feedback');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      onOpenChange(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onOpenChange, open]);

  return (
    <>
      <div
        className="oni-project-actions absolute right-4 top-[76px] z-40 flex items-center gap-4 text-[12px] font-semibold text-ink-soft"
        style={{ textShadow: '0 1px 2px var(--color-paper), 0 0 3px var(--color-paper)' }}
      >
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          aria-haspopup="dialog"
          className="oni-feedback-entry flex items-center gap-1.5 transition hover:text-codex-maroon hover:underline hover:underline-offset-4"
          title={t('entry.feedbackTitle')}
        >
          <FeedbackIcon size={14} />
          {t('entry.feedback')}
        </button>
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('entry.githubStarTitle')}
          className="inline-flex items-center justify-center gap-1.5 transition hover:text-codex-maroon hover:underline hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          title={t('entry.githubStarTitle')}
        >
          <GitHubIcon size={14} />
          <span>{t('entry.githubStar')}</span>
        </a>
      </div>

      {open && (
        <div
          className="oni-feedback-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-overlay p-4 backdrop-blur-[1px]"
          onMouseDown={(event) => { if (event.target === event.currentTarget) onOpenChange(false); }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="feedback-title"
            data-escape-layer="feedback-modal"
            className="oni-feedback-dialog oni-floating-window oni-mobile-fullscreen w-full max-w-[480px] border border-border bg-surface px-6 py-5 shadow-[var(--shadow-dialog)]"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header className="flex items-start">
              <span className="mr-3 mt-0.5 text-accent"><FeedbackIcon size={20} /></span>
              <div>
                <h2 id="feedback-title" className="text-[15px] font-bold text-ink">{t('dialog.title')}</h2>
                <p className="mt-0.5 text-[11px] text-ink-soft">{t('dialog.subtitle')}</p>
              </div>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label={t('dialog.close')}
                className="oni-floating-close -mr-2 -mt-1 ml-auto grid h-8 w-8 place-items-center text-ink-soft transition-colors hover:text-ink"
              >
                <CloseIcon />
              </button>
            </header>

            <div className="mt-5">
              <p className="text-[13px] leading-6 text-ink">{t('discussion.description')}</p>

              <div className="mt-5 space-y-2.5">
                <a
                  href={GITHUB_ISSUES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onOpenChange(false)}
                  className="group flex items-center gap-3 rounded-[8px] bg-surface-subtle px-4 py-3 transition hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[8px] border border-border/60 bg-[#24292f] text-white transition group-hover:bg-[#1b1f23]">
                    <GitHubIcon size={24} />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-[13px] font-bold text-ink transition group-hover:text-accent">
                      {t('discussion.githubTitle')}
                      <ExternalLinkIcon />
                    </span>
                    <span className="mt-0.5 block text-[11px] text-ink-soft">{t('discussion.githubDescription')}</span>
                  </span>
                </a>

                <a
                  href={BILIBILI_FEEDBACK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onOpenChange(false)}
                  className="group flex items-center gap-3 rounded-[8px] bg-surface-subtle px-4 py-3 transition hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[8px] bg-[#fb7299] text-white transition group-hover:bg-[#f25d8e]">
                    <BilibiliIcon />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-[13px] font-bold text-ink transition group-hover:text-accent">
                      {t('discussion.linkTitle')}
                      <ExternalLinkIcon />
                    </span>
                    <span className="mt-0.5 block text-[11px] text-ink-soft">{t('discussion.linkDescription')}</span>
                  </span>
                </a>
              </div>

              <p className="mt-4 text-[11px] leading-5 text-ink-soft">{t('discussion.hint')}</p>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
