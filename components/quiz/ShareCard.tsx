'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Copy, Download, MessageCircle, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { trackEvent } from '@/lib/api/activity';
import { getAuthToken } from '@/lib/api/auth-storage';
import { cardLink, getInviteCode, inviteKeys, type CardKind } from '@/lib/share-card';

/** A picture of the learner's progress, and the ways to send it with their own sign-up link. */
export default function ShareCard({
  kind,
  title,
  description,
  alt,
  fileName,
  message,
  draw,
  linkFor,
  children,
}: {
  kind: CardKind;
  title: string;
  description: string;
  alt: string;
  fileName: string;
  message: (link: string) => string;
  // Keep it stable (useCallback): a new one draws the card again.
  draw: (link: string) => Promise<Blob>;
  // For a card whose link is not the sign-up page. Keep it stable too.
  linkFor?: (code?: string) => string;
  // The button that opens it.
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  // A visitor has no code of their own; the card still goes out.
  const signedIn = Boolean(getAuthToken());
  const codeQuery = useQuery({ queryKey: inviteKeys.code, queryFn: getInviteCode, enabled: open && signedIn, staleTime: Infinity, retry: 1 });
  // If the code cannot load, the card still goes out, with a plain sign-up link.
  const link = !signedIn || codeQuery.data || codeQuery.isError ? (linkFor ?? ((code) => cardLink(kind, code)))(codeQuery.data) : null;

  useEffect(() => {
    if (!open || !link) return;
    let url = '';
    let closed = false;
    setFailed(false);
    draw(link)
      .then((blob) => {
        if (closed) return;
        url = URL.createObjectURL(blob);
        setImage({ blob, url });
      })
      .catch(() => !closed && setFailed(true));
    return () => {
      closed = true;
      if (url) URL.revokeObjectURL(url);
      setImage(null);
    };
  }, [open, link, draw]);

  const text = link ? message(link) : '';
  const file = image ? new File([image.blob], fileName, { type: image.blob.type }) : null;
  const canShareFile =
    typeof navigator !== 'undefined' && !!file && !!navigator.canShare && navigator.canShare({ files: [file] });
  const sent = (channel: string) => trackEvent({ event: 'share_sent', what: kind, channel });

  async function shareNative() {
    if (!file) return;
    try {
      await navigator.share({ files: [file], text });
      sent('native');
    } catch {
      // Cancelled by the learner, or not supported: nothing to do.
    }
  }

  function download() {
    if (!image) return;
    const anchor = document.createElement('a');
    anchor.href = image.url;
    anchor.download = fileName;
    anchor.click();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      sent('copy_link');
    } catch {
      setCopied(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-sm overflow-y-auto rounded-3xl sm:rounded-3xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="mx-auto w-full max-w-[min(100%,44dvh)] overflow-hidden rounded-2xl bg-[#022a49]">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image.url} alt={alt} className="block w-full" />
          ) : (
            <div className="flex aspect-[4/5] items-center justify-center text-sm text-white/70" role="status">
              {failed ? 'Could not create the image.' : 'Creating your card…'}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {canShareFile && (
            <Button className="col-span-2 h-12 rounded-2xl text-[15px]" onClick={shareNative}>
              <Share2 className="mr-2 h-4 w-4 shrink-0" aria-hidden /> Share picture
            </Button>
          )}
          <Button asChild variant="outline" className="h-12 rounded-2xl px-3">
            <a
              href={link ? `https://wa.me/?text=${encodeURIComponent(text)}` : undefined}
              aria-disabled={!link}
              target="_blank"
              rel="noreferrer"
              onClick={() => link && sent('whatsapp')}
            >
              <MessageCircle className="mr-2 h-4 w-4 shrink-0" aria-hidden /> WhatsApp
            </a>
          </Button>
          <Button variant="outline" className="h-12 rounded-2xl px-3" onClick={download} disabled={!image}>
            <Download className="mr-2 h-4 w-4 shrink-0" aria-hidden /> Download
          </Button>
          <Button variant="ghost" className="col-span-2 h-12 rounded-2xl" onClick={copy} disabled={!link}>
            {copied ? <Check className="mr-2 h-4 w-4 shrink-0" aria-hidden /> : <Copy className="mr-2 h-4 w-4 shrink-0" aria-hidden />}
            {copied ? 'Copied' : 'Copy message and link'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
