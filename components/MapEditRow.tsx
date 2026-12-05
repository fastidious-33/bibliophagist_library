'use client';

import { useState } from 'react';
import DeskForm from '@/app/desk/DeskForm';
import { deletePlaceAction } from '@/app/map/edit-actions';
import PlaceEditor from '@/components/PlaceEditor';
import { PLACE_KINDS, type EditablePlace } from '@/lib/places-shared';

/**
 * One place in the Map tab's search results (Map keepers K5): a single
 * quiet line, with the name, kind · area, any Closed / Moved stamp and
 * "Checked recently", then small text actions at the right: Edit (the
 * editor opens underneath) and, for the librarian, Delete. On a phone it
 * wraps to two lines.
 */
export default function MapEditRow({
  place,
  regionName,
  regions,
  canCurate,
  canDelete,
}: {
  place: EditablePlace;
  regionName: string | null;
  regions: { slug: string; name: string }[];
  canCurate: boolean;
  canDelete: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const kind = PLACE_KINDS.find((k) => k.value === place.kind)?.label ?? place.kind;
  const where = place.online ? 'Online' : [place.area, regionName ?? `${place.region} (gone)`].filter(Boolean).join(', ');

  return (
    <li className={`map-edit-row${place.status !== 'active' ? ' is-closed' : ''}`}>
      <div className="map-edit-line">
        <span className="map-edit-name">{place.name}</span>
        {place.status !== 'active' && (
          <span className="status-stamp status-stamp--muted place-stamp">
            {place.status === 'moved' ? 'Moved' : 'Closed'}
          </span>
        )}
        <span className="map-edit-meta">
          {kind} · {where}
        </span>
        {place.recentlyChecked && <span className="map-edit-checked">Checked recently</span>}
        <span className="map-edit-actions">
          <button
            type="button"
            className="text-button"
            onClick={() => setEditing((e) => !e)}
            aria-expanded={editing}
          >
            {editing ? 'Close' : 'Edit'}
          </button>
          {canDelete && (
            <DeskForm
              action={deletePlaceAction}
              submit="Delete"
              busy="Deleting…"
              variant="text"
              className="map-edit-delete"
              confirm={`Delete “${place.name}” from the map? You can undo it from the map log.`}
            >
              <input type="hidden" name="placeId" value={place.id} />
              <input type="hidden" name="updatedAt" value={place.updatedAt} />
            </DeskForm>
          )}
        </span>
      </div>
      {editing && (
        <PlaceEditor place={place} regions={regions} canCurate={canCurate} onCancel={() => setEditing(false)} />
      )}
    </li>
  );
}
