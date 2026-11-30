'use client';

import { useState, type ReactNode } from 'react';
import DeskForm, { type DeskResult } from '../DeskForm';

/**
 * Something on a member's file shown as plain text, with a button that
 * turns it into its form in place (Cancel turns it back; saving does too):
 * their details ("Edit details") and their book limit ("Change limit").
 * The view and the fields are rendered on the server.
 */
export default function EditableDetails({
  view,
  action,
  children,
  edit = 'Edit details',
  submit = 'Save details',
}: {
  view: ReactNode;
  action: (previous: DeskResult, form: FormData) => Promise<DeskResult>;
  /** The form's fields. */
  children: ReactNode;
  /** The button that opens the form. */
  edit?: string;
  /** The form's save button. */
  submit?: string;
}) {
  const [editing, setEditing] = useState(false);

  if (!editing) {
    return (
      <>
        {view}
        <p className="desk-add">
          <button type="button" className="btn btn-secondary" onClick={() => setEditing(true)}>
            {edit}
          </button>
        </p>
      </>
    );
  }

  return (
    <div className="member-edit">
      <DeskForm action={action} submit={submit} className="desk-form" onSuccess={() => setEditing(false)}>
        {children}
      </DeskForm>
      <button type="button" className="text-button member-edit-cancel" onClick={() => setEditing(false)}>
        Cancel
      </button>
    </div>
  );
}
