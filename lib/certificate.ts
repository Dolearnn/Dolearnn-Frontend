import { displayFont, loadImage, SANS } from '@/lib/share-card';

const W = 1600;
const H = 1131; // A4 on its side, so it prints without a border
const NAVY = '#022a49';
const MINT = '#2f9e6c';

/** An ambassador's certificate, drawn in the browser. Nothing is uploaded. */
export async function drawCertificate(input: { name: string; school: string; friends: number; date: string }) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  const [mark, display] = await Promise.all([loadImage('/logo-mark.png'), displayFont()]);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 14;
  ctx.strokeRect(50, 50, W - 100, H - 100);
  ctx.strokeStyle = MINT;
  ctx.lineWidth = 4;
  ctx.strokeRect(76, 76, W - 152, H - 152);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  const line = (text: string, y: number, weight: number, size: number, family: string, colour: string) => {
    let fitted = size;
    do {
      ctx.font = `${weight} ${fitted}px ${family}`;
      fitted -= 2;
    } while (ctx.measureText(text).width > W - 320 && fitted > 24);
    ctx.fillStyle = colour;
    ctx.fillText(text, W / 2, y, W - 280);
  };

  ctx.drawImage(mark, W / 2 - 51, 140, 102, 96);
  line('Certificate of Achievement', 320, 800, 78, display, NAVY);
  line('This certificate is presented to', 430, 400, 34, SANS, '#4b5563');
  line(input.name, 530, 800, 92, display, MINT);
  line(`DoLearnn Ambassador, ${input.school}`, 630, 600, 38, SANS, NAVY);
  line(`for helping ${input.friends} fellow students prepare for their exams with DoLearnn`, 720, 400, 34, SANS, '#4b5563');
  line(input.date, 880, 600, 34, SANS, NAVY);
  line('dolearnn.com', 960, 700, 34, SANS, MINT);

  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create the certificate'))), 'image/png'),
  );
}
