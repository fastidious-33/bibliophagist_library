'use client';

import Image, { type ImageProps } from 'next/image';
import { useState } from 'react';

/**
 * next/image for this site's own files (public/). If the resizer refuses
 * (e.g. Vercel's 402 once the free plan's monthly allowance is used up),
 * load the original file as it is instead, so nothing shows blank.
 */
export default function SiteImage({ alt, ...props }: ImageProps) {
  const [original, setOriginal] = useState(false);
  return <Image alt={alt} {...props} unoptimized={original || props.unoptimized} onError={() => setOriginal(true)} />;
}
