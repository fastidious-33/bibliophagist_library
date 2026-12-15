'use client';

import { useRouter } from 'next/navigation';
import DeskForm from '../DeskForm';
import { addQuote } from './actions';

/** Add a quote of your own to the clock (it starts verified). */
export default function AddQuote({ defaultTime }: { defaultTime: string }) {
  const router = useRouter();
  return (
    <details className="quote-add">
      <summary>Add a quote</summary>
      <DeskForm
        action={addQuote}
        submit="Add the quote"
        busy="Adding…"
        className="desk-form"
        onSuccess={() => router.refresh()}
      >
        <div className="desk-fields">
          <label>
            <span>Time (HH:MM)</span>
            <input
              name="time"
              defaultValue={defaultTime}
              required
              pattern="([01]\d|2[0-3]):[0-5]\d"
              inputMode="numeric"
            />
          </label>
          <label>
            <span>Time phrase, as it appears in the quote</span>
            <input name="phrase" required placeholder="half past two" />
          </label>
          <label className="desk-field-wide">
            <span>Quote</span>
            <textarea name="text" required rows={4} />
          </label>
          <label>
            <span>Title</span>
            <input name="title" required />
          </label>
          <label>
            <span>Author</span>
            <input name="author" required />
          </label>
          <label>
            <span>Book on the shelves (its catalog slug, optional)</span>
            <input name="book" placeholder="the-remains-of-the-day" />
          </label>
        </div>
      </DeskForm>
    </details>
  );
}
