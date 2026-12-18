'use client';

import { useRef, useState } from 'react';

/**
 * "Share the library" in the footer: opens a card with a big QR code for the
 * site, to hold up on a phone for someone to scan, and "Send the link" for
 * the phone's own share sheet (only where the browser has one).
 *
 * The QR arrives ready-drawn as an SVG string (app/layout.tsx makes it on
 * the server from SITE_URL with the `qrcode` package), so no QR code ships
 * to the browser. It's always dark on white, in both themes: inverted codes
 * don't scan on some phones.
 *
 * A native <dialog>: Esc and the phone's Back gesture close it, focus stays
 * inside while it's open, and a tap outside the card closes it too.
 */
export default function ShareQr({ url, svg }: { url: string; svg: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // Whether this browser has a share sheet: checked when the card opens,
  // so the server and first client render agree.
  const [canShare, setCanShare] = useState(false);
  const host = url.replace(/^https?:\/\//, '').replace(/\/$/, '');

  const open = () => {
    setCanShare(typeof navigator.share === 'function');
    dialogRef.current?.showModal();
  };
  const close = () => dialogRef.current?.close();

  const share = async () => {
    try {
      await navigator.share({ title: 'Home of a Bibliophagist', url });
    } catch {
      // Cancelled, or the share sheet failed: the QR is still on screen.
    }
  };

  return (
    <>
      <button type="button" className="footer-share" onClick={open}>
        Share the library
      </button>
      <dialog
        ref={dialogRef}
        className="share-qr"
        aria-labelledby="share-qr-title"
        // A tap on the backdrop lands on the dialog itself, not the card.
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className="share-qr-card">
          <h2 id="share-qr-title" className="share-qr-title">
            Scan to visit the library
          </h2>
          <div className="share-qr-code" role="img" aria-label={`QR code for ${host}`}>
            <span dangerouslySetInnerHTML={{ __html: svg }} />
          </div>
          <p className="share-qr-url">{host}</p>
          <div className="share-qr-actions">
            {canShare && (
              <button type="button" className="btn btn-primary" onClick={share}>
                Send the link
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={close}>
              Close
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
