import { howLong, INCIDENT_WORDS, lagosTime, type SiteHistory } from '@/lib/site-health';

const DAY_MS = 24 * 60 * 60 * 1000;

/** How much of the time the site was up, and what went wrong. */
export function Incidents({ history }: { history: SiteHistory }) {
  const young = history.since !== null && Date.now() - Date.parse(history.since) < 29 * DAY_MS;

  return (
    <>
      <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-gray-950 dark:text-foreground">{history.uptimePercent}%</p>
      <p className="text-sm text-gray-600 dark:text-muted-foreground">
        of the time DoLearnn was up{young && history.since ? `, counted from ${lagosTime(history.since, { day: 'numeric', month: 'long' })}` : ''}
      </p>
      {history.incidents.length === 0 ? (
        <p className="mt-4 border-t border-gray-100 pt-4 text-sm text-gray-600 dark:border-border dark:text-muted-foreground">No trouble recorded.</p>
      ) : (
        <ul className="mt-4 divide-y divide-gray-100 border-t border-gray-100 dark:divide-border dark:border-border">
          {history.incidents.map((incident) => (
            <li key={incident.id} className="flex items-start justify-between gap-3 py-3 text-sm">
              <span>
                <span className="block font-medium text-gray-900 dark:text-foreground">{INCIDENT_WORDS[incident.kind]}</span>
                <span className="text-gray-600 dark:text-muted-foreground">{lagosTime(incident.startedAt)}</span>
              </span>
              <span className="shrink-0 tabular-nums text-gray-700 dark:text-foreground/90">{howLong(incident)}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
