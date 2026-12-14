import { apiFetch } from '@/lib/api/client';

/*
 * The pictures learners share: a branded card (deep navy and mint, the logo)
 * drawn in the browser. Nothing is uploaded. Each card has its own short link,
 * which next.config.js turns into the sign-up page with the card as the source
 * and the learner's code, so a sign-up can be traced to the share.
 */
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.dolearnn.com').replace(/\/+$/, '');
const W = 1080;
const H = 1350;
const NAVY = '#022a49';
const MINT = '#54cd98';
export const SANS = '"Segoe UI", Roboto, Arial, sans-serif';

export type CardKind = 'improvement_card' | 'streak_card' | 'mock_result';
/** Everything a learner can share. Each has its own short link in next.config.js. */
export type ShareKind = CardKind | 'invite' | 'daily_result' | 'arena_invite';

const LINK_PATHS: Record<ShareKind, string> = {
  improvement_card: 'i',
  streak_card: 's',
  invite: 'join',
  daily_result: 'd',
  arena_invite: 'a',
  mock_result: 'e',
};

export const inviteKeys = { code: ['student', 'invite-code'] as const };

export async function getInviteCode() {
  return (await apiFetch<{ code: string }>('/student/invite-code')).code;
}

/** The link to share: sign-up, or the Daily for a Daily result. Without a code it still records what was shared. */
export function cardLink(kind: ShareKind, code?: string) {
  const page = kind === 'daily_result' ? 'daily' : 'register';
  return code ? `${SITE_URL}/${LINK_PATHS[kind]}/${code}` : `${SITE_URL}/${page}?utm_source=${kind}&utm_medium=student_share`;
}

/** A mini-mock result brings friends to the same event, not to sign-up. */
export function mockLink(event: string, code?: string) {
  return code && /^[A-Za-z0-9]{4,12}$/.test(code)
    ? `${SITE_URL}/${LINK_PATHS.mock_result}/${event}/${code}`
    : `${SITE_URL}/${LINK_PATHS.mock_result}/${event}`;
}

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The site's heading font, whose real name is made up at build time. */
export async function displayFont() {
  const name = getComputedStyle(document.body).getPropertyValue('--font-display').trim();
  if (!name) return SANS;
  await Promise.all([document.fonts.load(`700 56px ${name}`), document.fonts.load(`800 200px ${name}`)]).catch(() => undefined);
  return `${name}, ${SANS}`;
}

/** Centred text, made smaller until it fits inside the card. */
function centred(
  ctx: CanvasRenderingContext2D,
  text: string,
  y: number,
  style: { weight: number; size: number; min: number; family: string; colour: string },
) {
  let { size } = style;
  const measure = () => {
    ctx.font = `${style.weight} ${size}px ${style.family}`;
    return ctx.measureText(text).width;
  };
  while (measure() > W - 140 && size > style.min) size -= 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = style.colour;
  ctx.fillText(text, W / 2, y, W - 100);
}

function pill(ctx: CanvasRenderingContext2D, text: string, y: number, style: { size: number; family: string; fill: string; colour: string }) {
  ctx.font = `700 ${style.size}px ${style.family}`;
  const width = ctx.measureText(text).width + style.size * 2;
  const height = style.size * 2;
  ctx.fillStyle = style.fill;
  roundRect(ctx, (W - width) / 2, y - height / 2, width, height, height / 2);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = style.colour;
  ctx.fillText(text, W / 2, y + 2);
}

/** The background, logo and link every card shares, with `content` drawn between them. */
async function drawCard(link: string, content: (ctx: CanvasRenderingContext2D, display: string) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  const [mark, display] = await Promise.all([loadImage('/logo-mark.png'), displayFont()]);

  const background = ctx.createLinearGradient(0, 0, W, H);
  background.addColorStop(0, NAVY);
  background.addColorStop(1, '#044272');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W - 120, 140, 10, W - 120, 140, 520);
  glow.addColorStop(0, 'rgba(84, 205, 152, 0.35)');
  glow.addColorStop(1, 'rgba(84, 205, 152, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, 90, 90, 96, 96, 20);
  ctx.fill();
  ctx.drawImage(mark, 102, 103, 72, 68);
  ctx.font = `700 56px ${display}`;
  ctx.fillText('DoLearnn', 214, 140);

  content(ctx, display);

  centred(ctx, 'Find your weak topics and fix them. Free to start.', 1200, { weight: 500, size: 36, min: 26, family: SANS, colour: 'rgba(255, 255, 255, 0.75)' });
  // Typed by hand by anyone who only gets the picture, so without the www.
  const address = link.split('?')[0].replace(/^https?:\/\/(www\.)?/, '');
  centred(ctx, address, 1262, { weight: 700, size: 44, min: 26, family: SANS, colour: '#ffffff' });

  // JPEG: about a tenth of the size of a PNG, to spare mobile data.
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create image'))), 'image/jpeg', 0.92),
  );
}

export function drawStreakCard(input: { days: number; firstName: string; level: string; xp: number; exams: string[]; link: string }) {
  return drawCard(input.link, (ctx, display) => {
    ctx.textAlign = 'center';
    ctx.font = '220px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.fillText('🔥', W / 2, 450);
    centred(ctx, String(input.days), 700, { weight: 800, size: 260, min: 160, family: display, colour: '#ffffff' });
    centred(ctx, 'day streak', 850, { weight: 700, size: 64, min: 64, family: display, colour: MINT });
    // Which exam(s) the learner is preparing for, from their study plan.
    const line =
      input.exams.length > 0
        ? `${input.firstName} is preparing for ${input.exams.join(' & ')}`
        : `${input.firstName} is practising every day`;
    centred(ctx, line, 955, { weight: 500, size: 44, min: 26, family: SANS, colour: 'rgba(255, 255, 255, 0.85)' });
    pill(ctx, `${input.level} · ${input.xp.toLocaleString()} XP`, 1055, {
      size: 38,
      family: SANS,
      fill: 'rgba(84, 205, 152, 0.18)',
      colour: '#9fe3c4',
    });
  });
}

export function drawMockCard(input: {
  event: string;
  score: number;
  total: number;
  minutes: number;
  subjects: Array<{ name: string; correct: number; total: number }>;
  firstName: string;
  link: string;
}) {
  return drawCard(input.link, (ctx, display) => {
    centred(ctx, 'JAMB mini-mock', 330, { weight: 700, size: 72, min: 48, family: display, colour: MINT });
    centred(ctx, `${input.score}/${input.total}`, 530, { weight: 800, size: 240, min: 160, family: display, colour: '#ffffff' });
    const who = input.firstName === 'I' ? '' : `${input.firstName} · `;
    centred(ctx, `${who}${input.total} questions in ${input.minutes} minutes`, 690, {
      weight: 500,
      size: 42,
      min: 28,
      family: SANS,
      colour: 'rgba(255, 255, 255, 0.85)',
    });

    // One bar for each subject.
    const left = 140;
    const width = W - left * 2;
    input.subjects.slice(0, 4).forEach((subject, row) => {
      const y = 800 + row * 90;
      ctx.font = `600 36px ${SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.fillText(subject.name, left, y, width - 120);
      ctx.textAlign = 'right';
      ctx.fillText(`${subject.correct}/${subject.total}`, left + width, y);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      roundRect(ctx, left, y + 28, width, 14, 7);
      ctx.fill();
      const filled = (subject.correct / Math.max(1, subject.total)) * width;
      if (filled > 0) {
        ctx.fillStyle = MINT;
        roundRect(ctx, left, y + 28, Math.max(14, filled), 14, 7);
        ctx.fill();
      }
    });
  });
}

export function drawImprovementCard(input: { topic: string; before: number; after: number; firstName: string; link: string }) {
  return drawCard(input.link, (ctx, display) => {
    centred(ctx, input.topic, 390, { weight: 700, size: 76, min: 40, family: display, colour: MINT });

    // "31% → 74%": the old score quieter than the new one, centred as one line.
    const before = { text: `${input.before}%`, font: `700 136px ${display}` };
    const after = { text: `${input.after}%`, font: `800 248px ${display}` };
    const ARROW = 96;
    const GAP = 44;
    const widthOf = ({ text, font }: { text: string; font: string }) => {
      ctx.font = font;
      return ctx.measureText(text).width;
    };
    const widths = [widthOf(before), widthOf(after)];
    const total = widths[0] + ARROW + widths[1] + GAP * 2;
    const scale = Math.min(1, (W - 120) / total);
    ctx.save();
    ctx.translate(W / 2, 620);
    ctx.scale(scale, scale);
    ctx.textAlign = 'left';
    let x = -total / 2;
    ctx.font = before.font;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.fillText(before.text, x, 24);
    x += widths[0] + GAP;
    ctx.strokeStyle = MINT;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, 24);
    ctx.lineTo(x + ARROW, 24);
    ctx.moveTo(x + ARROW - 36, -12);
    ctx.lineTo(x + ARROW, 24);
    ctx.lineTo(x + ARROW - 36, 60);
    ctx.stroke();
    x += ARROW + GAP;
    ctx.font = after.font;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(after.text, x, 0);
    ctx.restore();

    pill(ctx, `+${input.after - input.before} points`, 845, { size: 52, family: display, fill: MINT, colour: NAVY });
    centred(ctx, `${input.firstName} took a second test on new questions`, 985, {
      weight: 500,
      size: 42,
      min: 28,
      family: SANS,
      colour: 'rgba(255, 255, 255, 0.85)',
    });
  });
}
