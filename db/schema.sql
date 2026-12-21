-- The members database for borrowing (M3). Spec: M3-BORROWING.md §9.
--
-- Run it by pasting the whole file into Neon's SQL Editor: first on the
-- `dev` branch, then on `production` once A1 is checked. It only creates
-- what's missing, so running it twice is harmless; it never drops or
-- changes existing tables (a later change gets its own script).
--
-- Logins themselves live in Neon Auth's own `neon_auth` schema; a member
-- points at theirs through `login_id`. Books stay in Sanity: `book_id` is the
-- Sanity _id / call number (B123), with the title copied in so history
-- still reads well if a book is renamed or removed.

-- People: everyone who joined through the Tally form or was added at the desk.
create table if not exists members (
  id                  uuid primary key default gen_random_uuid(),
  -- The Neon Auth user, linked on their first sign-in with the same email.
  login_id            text unique,
  source              text not null check (source in ('tally', 'desk')),
  -- So a Tally submission replayed by Activepieces is never stored twice.
  tally_submission_id text unique,
  name                text not null,
  email               text not null,
  phone               text not null,
  -- Required on the Tally form; may be empty for members added by hand.
  location            text,
  instagram           text,
  life_stage          text check (life_stage in ('working', 'student', 'in_between')),
  college             text,
  linkedin            text,
  status              text not null default 'pending'
                      check (status in ('pending', 'approved', 'active', 'paused', 'declined', 'left')),
  librarian_note      text,          -- only the librarian sees it
  decline_note        text,          -- shown to them if declined
  consent_at          timestamptz,   -- when they accepted the privacy notice
  joined_at           timestamptz not null default now(),
  approved_at         timestamptz,
  left_at             timestamptz,
  -- When they were declined: declined people are archived, and deleted 30
  -- days later (lib/desk-members.ts purgeDeclined).
  declined_at         timestamptz,
  -- Set when the librarian re-opens change requests after three declines
  -- in a row; only declines after it count.
  change_requests_reset_at timestamptz,
  -- Their library card number ("No. 0042"): given on approval, in order,
  -- from member_card_no_seq, and never reused.
  card_no             integer unique,
  -- Books at once (requests, set-asides and books out together); 2 unless
  -- the librarian raises it.
  borrow_limit        integer not null default 2 check (borrow_limit between 1 and 10)
);

-- One member per email, however it's capitalised.
create unique index if not exists members_email_key on members (lower(email));

-- Added 2026-11-20, after `members` was first created on dev.
alter table members add column if not exists change_requests_reset_at timestamptz;

-- Added 2026-11-21. Anyone declined before it existed starts their 30 days
-- from the first run (later runs find nothing to fill in).
alter table members add column if not exists declined_at timestamptz;
update members set declined_at = now() where status = 'declined' and declined_at is null;

-- Added 2026-11-23 (account and desk rework, B1): card numbers and each
-- member's own book limit.
create sequence if not exists member_card_no_seq;
alter table members add column if not exists card_no integer unique;
alter table members add column if not exists borrow_limit integer not null default 2
  check (borrow_limit between 1 and 10);

-- Numbers everyone approved before card numbers existed, in the order they
-- were approved. Later runs find no one without a number.
do $$
declare
  r record;
begin
  for r in
    select id from members
    where card_no is null and approved_at is not null and status in ('approved', 'active', 'paused')
    order by approved_at, joined_at, id
  loop
    update members set card_no = nextval('member_card_no_seq') where id = r.id;
  end loop;
end $$;

-- A member asking to change their details. Members can't edit their record
-- themselves: the librarian approves (applies new_values) or declines at the
-- desk. Only the fields that differ are stored.
create table if not exists detail_changes (
  id             uuid primary key default gen_random_uuid(),
  member_id      uuid not null references members (id) on delete cascade,
  old_values     jsonb not null,   -- e.g. {"phone": "+91…"} as it was when asked
  new_values     jsonb not null,   -- the same keys, as they want it (null = remove)
  member_note    text,             -- their optional "why"
  status         text not null default 'pending'
                 check (status in ('pending', 'approved', 'declined')),
  librarian_note text,             -- shown to them if declined
  created_at     timestamptz not null default now(),
  decided_at     timestamptz
);

-- One waiting request per member: sending another replaces it.
create unique index if not exists detail_changes_pending_key on detail_changes (member_id)
  where status = 'pending';
create index if not exists detail_changes_member_idx on detail_changes (member_id, decided_at desc);

-- The ₹500 deposit and ₹300 subscription, marked by hand at the desk.
-- A refunded deposit stays as history; paying again is a new row.
create table if not exists payments (
  id            uuid primary key default gen_random_uuid(),
  member_id     uuid not null references members (id) on delete cascade,
  kind          text not null check (kind in ('deposit', 'subscription')),
  amount        integer not null check (amount >= 0),   -- rupees
  status        text not null check (status in ('paid', 'waived', 'refunded')),
  method        text check (method in ('upi', 'cash', 'other')),
  reference     text,                                   -- optional UPI reference
  paid_at       timestamptz,
  refunded_at   timestamptz,
  refund_amount integer check (refund_amount >= 0),
  note          text,
  created_at    timestamptz not null default now()
);

-- One current (paid or waived) payment of each kind per member; any number
-- of refunded ones before it.
create unique index if not exists payments_current_key on payments (member_id, kind)
  where status <> 'refunded';
create index if not exists payments_member_idx on payments (member_id);

-- Added 2026-11-20, after `payments` was first created on dev with
-- `unique (member_id, kind)`, which allowed only one deposit ever: drops it
-- (the index above replaces it). A fresh run has no such constraint.
alter table payments drop constraint if exists payments_member_id_kind_key;

-- "Request this book", from the site's own form.
create table if not exists requests (
  id              uuid primary key default gen_random_uuid(),
  member_id       uuid not null references members (id) on delete cascade,
  book_id         text not null,
  book_title      text not null,
  -- accepted = set aside, waiting for pickup (until set_aside_until);
  -- released = set aside but not collected, and let go.
  status          text not null default 'requested'
                  check (status in ('requested', 'accepted', 'declined', 'cancelled', 'lent', 'released')),
  handover        text not null check (handover in ('in_person', 'courier')),
  courier_address text,          -- cleared on return, decline or release
  member_note     text,          -- their note to the librarian
  note            text,          -- the librarian's decline note
  created_at      timestamptz not null default now(),
  decided_at      timestamptz,
  -- The pickup window: 14 days from accepting, to the end of that day in
  -- India. The desk flags day 1 and the last day; nothing happens on its own.
  set_aside_until timestamptz
);

create index if not exists requests_member_idx on requests (member_id);
create index if not exists requests_open_book_idx on requests (book_id)
  where status in ('requested', 'accepted');

-- Added 2026-11-23 (B1): the pickup window and the "released" ending.
-- Requests already accepted get 14 days from when they were accepted.
alter table requests add column if not exists set_aside_until timestamptz;
update requests
set set_aside_until =
  ((((coalesce(decided_at, created_at) at time zone 'Asia/Kolkata')::date + 14) + time '23:59:59')
   at time zone 'Asia/Kolkata')
where status = 'accepted' and set_aside_until is null;
alter table requests drop constraint if exists requests_status_check;
alter table requests add constraint requests_status_check
  check (status in ('requested', 'accepted', 'declined', 'cancelled', 'lent', 'released'));

-- The waitlist: a line per book that's out (B1, used from B2). First come,
-- first served; the librarian can reorder. Active members only, up to 5
-- books each (checked by the site, like the book limit).
create table if not exists waitlist (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references members (id) on delete cascade,
  book_id    text not null,
  book_title text not null,
  place      integer not null,   -- lower goes first; gaps are fine
  created_at timestamptz not null default now(),
  unique (member_id, book_id)
);

create index if not exists waitlist_book_idx on waitlist (book_id, place);
create index if not exists waitlist_member_idx on waitlist (member_id);

-- Wishlists (added 2026-12-21): books a member has saved for later, on the
-- shelf or not, from the book's page; up to 50 each (checked by the site).
-- Private: the librarian sees only how many wishlists a book is on.
-- Requesting a book or joining its waitlist takes it off the list.
create table if not exists wishlist (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references members (id) on delete cascade,
  book_id    text not null,
  book_title text not null,
  created_at timestamptz not null default now(),
  unique (member_id, book_id)
);

-- "On 3 wishlists" on a book's page, for the librarian.
create index if not exists wishlist_book_idx on wishlist (book_id);

-- Books out, and the history of every loan.
create table if not exists loans (
  id              uuid primary key default gen_random_uuid(),
  -- Emptied when a member deletes their account: the loan stays as
  -- history with only their name (member_name below).
  member_id       uuid references members (id) on delete set null,
  -- The borrower's name, copied in when they delete their account, so
  -- history still says who had the book. Empty while the member exists
  -- (their record has the name).
  member_name     text,
  request_id      uuid references requests (id) on delete set null,   -- empty when lent straight from the desk
  book_id         text not null,
  book_title      text not null,
  lent_at         timestamptz not null default now(),
  due_at          timestamptz not null,
  extended_count  integer not null default 0 check (extended_count >= 0),
  returned_at     timestamptz,
  handover        text not null check (handover in ('in_person', 'courier')),
  courier_address text,          -- cleared on return
  note            text           -- the librarian's own note ("not read, issues"); only the desk shows it
);

create index if not exists loans_member_idx on loans (member_id);
create index if not exists loans_open_book_idx on loans (book_id) where returned_at is null;
create index if not exists loans_open_due_idx on loans (due_at) where returned_at is null;

-- Added 2026-11-20, after `loans` was first created on dev: brings an
-- existing table up to date (a fresh run already has the column above).
alter table loans add column if not exists note text;
alter table loans add column if not exists member_name text;

-- "Ask for more time" on a book out (B1, used from B2). The librarian
-- approves (the due date moves by `extra`) or declines with a note. One open
-- ask per loan; at most 3 per loan (checked by the site).
create table if not exists more_time_asks (
  id             uuid primary key default gen_random_uuid(),
  loan_id        uuid not null references loans (id) on delete cascade,
  -- A Postgres interval. Asked as 15, 30 or 45 days (since 2026-11-24);
  -- the first values were weeks and a month, kept so older asks stay valid.
  extra          text not null check (extra in ('15 days', '30 days', '45 days', '1 week', '2 weeks', '1 month')),
  status         text not null default 'pending'
                 check (status in ('pending', 'approved', 'declined')),
  member_note    text,             -- their optional "why"
  librarian_note text,             -- shown to them if declined
  created_at     timestamptz not null default now(),
  decided_at     timestamptz
);

create unique index if not exists more_time_asks_pending_key on more_time_asks (loan_id)
  where status = 'pending';
create index if not exists more_time_asks_loan_idx on more_time_asks (loan_id);

-- Added 2026-11-24: asks are 15, 30 or 45 days, like the desk's extensions.
alter table more_time_asks drop constraint if exists more_time_asks_extra_check;
alter table more_time_asks add constraint more_time_asks_extra_check
  check (extra in ('15 days', '30 days', '45 days', '1 week', '2 weeks', '1 month'));

-- Added 2026-11-30 (Q1): settings the librarian changes at the desk.
-- `signups_open`: whether the site shows the Join form link (true) or
-- "Sign-ups are by invite" (false). Starts closed; the desk opens it.
create table if not exists settings (
  name       text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
insert into settings (name, value) values ('signups_open', 'false'::jsonb)
on conflict (name) do nothing;

-- So the daily run never sends the same reminder twice in a day.
create table if not exists reminders_sent (
  loan_id uuid not null references loans (id) on delete cascade,
  kind    text not null check (kind in ('due_soon', 'due_today', 'overdue')),
  sent_on date not null,
  primary key (loan_id, kind, sent_on)
);

-- Added 2026-12-01 (The Book Map, C3): suggestions from visitors, no
-- sign-in needed. A new place (`kind = 'new'`) or a problem with one on
-- the map (`kind = 'fix'`, `place_id` = its Sanity id). They wait in the
-- desk inbox until the librarian marks them done or dismissed; the place
-- itself is only ever changed by hand in Studio.
-- `sender_hash`: a salted hash of the sender's connection, only for the
-- daily limit. Cleared after two days (lib/place-suggestions.ts).
create table if not exists place_suggestions (
  id           uuid primary key default gen_random_uuid(),
  kind         text not null check (kind in ('new', 'fix')),
  place_id     text,
  place_name   text not null,
  region       text,
  area         text,
  place_kind   text,
  link         text,
  about        text,
  problem      text check (problem in ('closed', 'moved', 'wrong_link', 'other')),
  from_name    text,
  sender_hash  text,
  status       text not null default 'new' check (status in ('new', 'done', 'dismissed')),
  created_at   timestamptz not null default now(),
  handled_at   timestamptz,
  check (kind = 'new' or place_id is not null)
);

create index if not exists place_suggestions_new_idx on place_suggestions (created_at)
  where status = 'new';
create index if not exists place_suggestions_sender_idx on place_suggestions (sender_hash, created_at)
  where sender_hash is not null;

-- Added 2026-12-04 (Map keepers, K1; PLAN.md "Map keepers"): The Book
-- Map's places move here from Sanity (regions stay in Sanity). Same ids as
-- in Sanity, so "Something wrong?" links and old suggestions still match.
-- `region` is the region's slug in Sanity ("pune"). Edited at the desk
-- and by keepers (K3); every change is logged in `place_changes`.
create table if not exists places (
  id            text primary key,
  name          text not null,
  kind          text not null check (kind in ('bookstore', 'second-hand', 'library', 'raddiwala', 'club')),
  region        text not null,
  area          text,
  online        boolean not null default false,
  maps_url      text,
  link          text,
  instagram     text,
  note          text,
  status        text not null default 'active' check (status in ('active', 'closed', 'moved')),
  moved_to      text,
  languages     text[] not null default '{}',
  stock         text check (stock in ('new', 'used', 'both')),
  good_for      text[] not null default '{}',
  club_style    text,
  pick          boolean not null default false,
  my_club       boolean not null default false,
  last_checked  date,
  lat           double precision,
  lng           double precision,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  updated_by    text
);

create index if not exists places_region_idx on places (region);

-- The map log: who changed which place, from what to what. `before` is
-- null for an added place, `after` null for a deleted one (which keeps the
-- whole place in `before`, so Undo can bring it back). `reviewed_at`: the
-- librarian looked at it ("Fine"). `undo_of`: the change this one undid.
create table if not exists place_changes (
  id           uuid primary key default gen_random_uuid(),
  place_id     text not null,
  action       text not null check (action in ('add', 'edit', 'status', 'checked', 'delete', 'undo')),
  changed_by   text not null,
  before       jsonb,
  after        jsonb,
  reviewed_at  timestamptz,
  undo_of      uuid references place_changes (id),
  created_at   timestamptz not null default now()
);

create index if not exists place_changes_place_idx on place_changes (place_id, created_at);
create index if not exists place_changes_unreviewed_idx on place_changes (created_at)
  where reviewed_at is null;

-- Map keepers (K2): members trusted to keep the map; and the librarian's
-- own member record, marked so it's left out of counts and nudges. The
-- librarian's powers still come only from LIBRARIAN_EMAILS.
alter table members add column if not exists keeper boolean not null default false;
alter table members add column if not exists keeper_since timestamptz;
alter table members add column if not exists keeper_applied_at timestamptz;
alter table members add column if not exists librarian boolean not null default false;

-- Who closed a "Something wrong?" report (K4): the librarian or a keeper.
alter table place_suggestions add column if not exists closed_by text;

-- Added 2026-12-11 (December review): lookups that read whole tables, and
-- two rules against double clicks. If a unique index below fails to
-- build, there are already duplicates: find them with the checks in the
-- comment above it, sort them out at the desk, and run it again.

-- "When was this book last returned?" (the waitlist, inbox and digest).
create index if not exists loans_book_returned_idx on loans (book_id, returned_at);

-- A member can have only one open request per book, so a double click on
-- "Request this book" can't make two (lib/requests.ts answers "already
-- asked"). Check: select member_id, book_id, count(*) from requests
--   where status in ('requested', 'accepted') group by 1, 2 having count(*) > 1;
create unique index if not exists requests_open_per_book_idx on requests (member_id, book_id)
  where status in ('requested', 'accepted');

-- The map log: "was this undone?" for every line, and a change can be
-- undone only once (lib/place-edits.ts answers "already undone"). Check:
--   select undo_of, count(*) from place_changes where undo_of is not null
--   group by 1 having count(*) > 1;
create unique index if not exists place_changes_undo_of_idx on place_changes (undo_of)
  where undo_of is not null;
-- The keepers' log filters by who changed things and sorts by date.
create index if not exists place_changes_created_idx on place_changes (created_at desc);
create index if not exists place_changes_by_idx on place_changes (lower(changed_by), created_at desc);
