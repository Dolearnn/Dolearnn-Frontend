const LAGOS = 'Africa/Lagos';

const day = (value: Date) => value.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: LAGOS });

/** "today at 7:00 pm" or "on Sat, 20 Dec at 7:00 pm", in Nigerian time. */
export function lagosTime(value: string) {
  const date = new Date(value);
  const time = date.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: LAGOS });
  return day(date) === day(new Date()) ? `today at ${time}` : `on ${day(date)} at ${time}`;
}

const HOUR_MS = 60 * 60 * 1000;

/** For a date and time box: an admin anywhere types Nigerian time. */
export const toLagosInput = (value: string | number) => new Date(new Date(value).getTime() + HOUR_MS).toISOString().slice(0, 16);
export const fromLagosInput = (value: string) => new Date(`${value}:00+01:00`).toISOString();
