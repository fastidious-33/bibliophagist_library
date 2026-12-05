import { redirect } from 'next/navigation';

/** /keep: the keepers' Map tab on /account (Map keepers K3). Easy to remember and share. */
export default function KeepPage() {
  redirect('/account?tab=map');
}
