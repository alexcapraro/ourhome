-- =====================================================================
-- House Projects: Supabase schema v0.2
-- Paste into Supabase > SQL Editor on a fresh project and run once.
-- Every household table carries household_id; access is limited to
-- members of that household by row-level security (RLS).
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Households and membership
-- ---------------------------------------------------------------------

create table public.households (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  suburb      text,
  year_built  int,
  created_by  uuid default auth.uid() references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create table public.household_members (
  household_id  uuid not null references public.households(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  display_name  text not null,
  colour        text,                         -- avatar / marker colour token
  role          text not null default 'member' check (role in ('owner','member')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table public.household_invites (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  email         text not null,
  display_name  text,
  invited_by    uuid default auth.uid() references auth.users(id) on delete set null,
  accepted_at   timestamptz,
  created_at    timestamptz not null default now(),
  unique (household_id, email)
);

-- Membership check used by every policy. SECURITY DEFINER so it can read
-- household_members without tripping that table's own RLS.
create or replace function public.is_member(hid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = hid and m.user_id = auth.uid()
  );
$$;

-- updated_at is always set by the server, so device clocks never matter for sync.
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger households_touch before update on public.households
  for each row execute function public.touch_updated_at();
create trigger household_members_touch before update on public.household_members
  for each row execute function public.touch_updated_at();


-- ---------------------------------------------------------------------
-- 2. Domain tables
-- Standard columns (created_by, created_at, updated_at, deleted_at),
-- triggers, indexes, RLS and realtime are added in section 3.
-- IDs default server-side but the client may supply its own UUID so
-- records can be created offline.
-- ---------------------------------------------------------------------

create table public.spaces (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  name          text not null,
  level         text,                         -- Ground, Upstairs, Outside
  length_m      numeric(6,2),
  width_m       numeric(6,2),
  height_m      numeric(6,2),
  cover_asset_id uuid,                        -- FK added after assets
  notes         text,
  sort          int not null default 0
);

create table public.space_openings (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  space_id      uuid not null references public.spaces(id) on delete cascade,
  kind          text not null check (kind in ('door','window','other')),
  width_m       numeric(5,2) not null,
  height_m      numeric(5,2) not null,
  qty           int not null default 1 check (qty > 0)
);

create table public.categories (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  name          text not null,
  icon          text,
  colour_token  text,
  sort          int not null default 0,
  unique (household_id, name)
);

create table public.tags (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  name          text not null,
  unique (household_id, name)
);

-- Files in Storage bucket 'house' at {household_id}/{asset_id}.{ext}
create table public.assets (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  storage_path  text not null,
  thumb_path    text,
  mime          text not null,
  width         int,
  height        int,
  bytes         int,
  dominant_hex  text                          -- for the palette strip
);

alter table public.spaces
  add constraint spaces_cover_fk foreign key (cover_asset_id)
  references public.assets(id) on delete set null;

create table public.contacts (
  id                  uuid primary key default gen_random_uuid(),
  household_id        uuid not null references public.households(id) on delete cascade,
  name                text not null,
  business            text,
  trade               text,                   -- Electrician, Plumber, Painter...
  phone               text,
  email               text,
  website             text,
  licence_no          text,
  licence_checked_on  date,
  licence_status      text check (licence_status in ('current','expired','not_found','not_required')),
  insurance_notes     text,
  rating              smallint check (rating between 1 and 5),
  notes               text
);

create table public.projects (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  title           text not null,
  category_id     uuid references public.categories(id) on delete set null,
  status          text not null default 'idea'
                  check (status in ('idea','planning','ready','in_progress','waiting','on_hold','done','archived')),
  priority        text not null default 'should' check (priority in ('must','should','nice')),
  impact          smallint check (impact between 1 and 3),
  effort          smallint check (effort between 1 and 3),
  lead_user_id    uuid references auth.users(id) on delete set null,
  start_date      date,                       -- planned start (timeline / Gantt)
  end_date        date,                       -- planned finish
  target_date     date,                       -- hard deadline, if any
  target_label    text,                       -- soft dates: "Before Christmas"
  started_at      timestamptz,                -- actual start
  budget_estimate numeric(12,2),
  contingency_pct numeric(5,2) not null default 15,
  description     text,
  cover_asset_id  uuid references public.assets(id) on delete set null,
  waiting_on      text,
  is_template     boolean not null default false,
  sort            int not null default 0,
  completed_at    timestamptz,
  check (end_date is null or start_date is null or end_date >= start_date)
);

create table public.project_spaces (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  project_id    uuid not null references public.projects(id) on delete cascade,
  space_id      uuid not null references public.spaces(id) on delete cascade,
  unique (project_id, space_id)
);

create table public.project_tags (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  project_id    uuid not null references public.projects(id) on delete cascade,
  tag_id        uuid not null references public.tags(id) on delete cascade,
  unique (project_id, tag_id)
);

create table public.tasks (
  id                uuid primary key default gen_random_uuid(),
  household_id      uuid not null references public.households(id) on delete cascade,
  project_id        uuid references public.projects(id) on delete cascade,  -- null = loose job / inbox
  space_id          uuid references public.spaces(id) on delete set null,
  contact_id        uuid references public.contacts(id) on delete set null, -- trade tasks
  title             text not null,
  type              text not null default 'diy' check (type in ('buy','diy','trade','admin')),
  status            text not null default 'todo' check (status in ('todo','doing','waiting','done')),
  in_inbox          boolean not null default false,
  assignee_user_id  uuid references auth.users(id) on delete set null,
  assignee_both     boolean not null default false,
  start_date        date,                     -- scheduled start (calendar, Gantt, weekend planner)
  end_date          date,                     -- scheduled finish; equals start_date for one-day jobs
  start_time        time,                     -- trade bookings, deliveries
  end_time          time,
  due_date          date,                     -- deadline, separate from when it's scheduled
  is_milestone      boolean not null default false,
  time_estimate     text check (time_estimate in ('15m','1h','half_day','full_day','multi_day')),
  cost_estimate     numeric(12,2),
  cost_actual       numeric(12,2),
  booking_date      date,                     -- trade tasks
  reference_no      text,                     -- admin tasks
  tools             text[],                   -- DIY tasks
  waiting_on        text,
  notes             text,
  sort              int not null default 0,
  completed_at      timestamptz,
  check (end_date is null or start_date is null or end_date >= start_date)
);

create table public.task_dependencies (
  id                  uuid primary key default gen_random_uuid(),
  household_id        uuid not null references public.households(id) on delete cascade,
  task_id             uuid not null references public.tasks(id) on delete cascade,
  depends_on_task_id  uuid not null references public.tasks(id) on delete cascade,
  unique (task_id, depends_on_task_id),
  lag_days            int not null default 0, -- e.g. wait 1 day for filler to dry
  check (task_id <> depends_on_task_id)
);

create table public.checklist_items (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  task_id       uuid not null references public.tasks(id) on delete cascade,
  body          text not null,
  done          boolean not null default false,
  sort          int not null default 0
);

create table public.finishes (
  id                   uuid primary key default gen_random_uuid(),
  household_id         uuid not null references public.households(id) on delete cascade,
  kind                 text not null check (kind in ('paint','tile','flooring','benchtop','hardware','light_fitting','fabric','other')),
  brand                text,
  product_range        text,
  name                 text not null,
  code                 text,
  sheen                text check (sheen in ('flat','matt','low_sheen','satin','semi_gloss','gloss','other')),
  product_type         text,                  -- paint: interior wall, ceiling, enamel trim, primer, exterior...
  base                 text check (base in ('water','oil','other')),
  tint_formula         text,                  -- from the tin label, for exact re-matching
  batch_no             text,
  hex                  text,
  swatch_asset_id      uuid references public.assets(id) on delete set null,
  supplier_contact_id  uuid references public.contacts(id) on delete set null,
  supplier_text        text,
  label_asset_id       uuid references public.assets(id) on delete set null,  -- photo of the tin label
  leftover_l           numeric(6,2),          -- litres left over
  leftover             text,                  -- "Half a 4 L tin in garage"
  notes                text
);

create table public.finish_usages (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  finish_id     uuid not null references public.finishes(id) on delete cascade,
  space_id      uuid not null references public.spaces(id) on delete cascade,
  surface       text,                         -- walls, ceiling, trim, doors, floor
  applied_on    date
);

-- Always set project_id on items, even when linked via a task, so
-- project totals and the shopping list need no extra join.
create table public.items (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  project_id      uuid references public.projects(id) on delete cascade,
  task_id         uuid references public.tasks(id) on delete set null,
  name            text not null,
  store           text,                       -- chosen store; list lives in settings
  sku             text,                       -- store product code, e.g. Bunnings I/N
  unit_price      numeric(12,2),
  qty             numeric(10,2) not null default 1,
  unit            text,                       -- ea, m, L, box
  w_mm            int,
  d_mm            int,
  h_mm            int,
  colour          text,
  finish_id       uuid references public.finishes(id) on delete set null,
  image_asset_id  uuid references public.assets(id) on delete set null,
  status          text not null default 'considering'
                  check (status in ('considering','decided','ordered','delivered','installed','returned')),
  in_cart         boolean not null default false,
  ordered_on      date,
  expected_delivery date,
  delivered_on    date,
  warranty_until  date,
  notes           text,
  sort            int not null default 0
);

-- One or more product links per item (compare the same thing at two stores).
create table public.item_links (
  id             uuid primary key default gen_random_uuid(),
  household_id   uuid not null references public.households(id) on delete cascade,
  item_id        uuid not null references public.items(id) on delete cascade,
  url            text not null,
  retailer       text,                        -- derived from the domain, editable
  title          text,
  image_url      text,                        -- from link preview, phase 1
  price          numeric(12,2),
  sku            text,
  price_checked_on date,
  is_primary     boolean not null default false,
  sort           int not null default 0
);

create table public.item_alternatives (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  item_id       uuid not null references public.items(id) on delete cascade,
  alt_item_id   uuid not null references public.items(id) on delete cascade,
  unique (item_id, alt_item_id),
  check (item_id <> alt_item_id)
);

-- A paint applied (or planned) to a surface in a space.
create table public.paint_jobs (
  id                 uuid primary key default gen_random_uuid(),
  household_id       uuid not null references public.households(id) on delete cascade,
  finish_id          uuid not null references public.finishes(id) on delete restrict,  -- the paint
  primer_finish_id   uuid references public.finishes(id) on delete set null,
  space_id           uuid references public.spaces(id) on delete set null,
  project_id         uuid references public.projects(id) on delete set null,
  task_id            uuid references public.tasks(id) on delete set null,
  item_id            uuid references public.items(id) on delete set null,  -- the tins on the shopping list
  surface            text not null check (surface in ('walls','feature_wall','ceiling','skirting','architraves',
                                                      'doors','door_frames','windows','cabinetry','exterior','fence','other')),
  area_m2            numeric(7,2),
  coats              int not null default 2 check (coats > 0),
  coverage_m2_per_l  numeric(5,2) not null default 14 check (coverage_m2_per_l > 0),
  litres_needed      numeric(7,2) generated always as (round(area_m2 * coats / coverage_m2_per_l, 2)) stored,
  litres_bought      numeric(7,2),
  tins               text,                    -- "2 × 4 L, 1 × 1 L"
  status             text not null default 'planned'
                     check (status in ('planned','bought','in_progress','done')),
  applied_on         date,
  notes              text
);

-- Measurements. value = null means "still to measure" (shows on the To measure list).
create table public.measurements (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  space_id        uuid references public.spaces(id) on delete cascade,
  project_id      uuid references public.projects(id) on delete cascade,
  task_id         uuid references public.tasks(id) on delete set null,
  item_id         uuid references public.items(id) on delete set null,   -- "will it fit" checks
  group_name      text,                       -- "Skirting cut list", "Alcove for shelf"
  label           text not null,              -- "North wall", "Door 2 opening"
  kind            text not null default 'length'
                  check (kind in ('length','width','height','depth','area','perimeter','diameter','count','other')),
  value           numeric(10,2),
  unit            text not null default 'mm' check (unit in ('mm','cm','m','m2','ea')),
  qty             int not null default 1 check (qty > 0),   -- e.g. 2 identical walls
  measured_on     date,
  measured_by     uuid references auth.users(id) on delete set null,
  photo_asset_id  uuid references public.assets(id) on delete set null,
  notes           text,
  sort            int not null default 0,
  check (space_id is not null or project_id is not null)
);

create table public.documents (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  kind          text not null check (kind in ('receipt','invoice','warranty','manual','certificate','quote','council','contract','other')),
  title         text not null,
  asset_id      uuid references public.assets(id) on delete set null,
  doc_date      date,
  expires_on    date,
  project_id    uuid references public.projects(id) on delete set null,
  item_id       uuid references public.items(id) on delete set null,
  contact_id    uuid references public.contacts(id) on delete set null,
  notes         text
);

create table public.moodboard_elements (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  project_id    uuid references public.projects(id) on delete cascade,
  space_id      uuid references public.spaces(id) on delete cascade,
  kind          text not null check (kind in ('image','link','swatch','note','product')),
  asset_id      uuid references public.assets(id) on delete set null,
  url           text,
  link_title    text,
  hex           text,
  finish_id     uuid references public.finishes(id) on delete set null,
  item_id       uuid references public.items(id) on delete set null,
  body          text,
  caption       text,
  pinned        boolean not null default false,
  x             numeric, y numeric, w numeric, h numeric,   -- canvas layout (phase 2)
  sort          int not null default 0,
  check (project_id is not null or space_id is not null)
);

-- One reaction per person per thing.
create table public.reactions (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  target_type   text not null check (target_type in ('moodboard_element','item','quote','project','finish')),
  target_id     uuid not null,
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  value         text not null check (value in ('love','like','no')),
  unique (target_type, target_id, user_id)
);

create table public.quotes (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  contact_id      uuid references public.contacts(id) on delete set null,
  project_id      uuid references public.projects(id) on delete cascade,
  task_id         uuid references public.tasks(id) on delete set null,
  amount_inc_gst  numeric(12,2),
  scope           text,
  exclusions      text,
  valid_until     date,
  deposit_amount  numeric(12,2),
  document_id     uuid references public.documents(id) on delete set null,
  status          text not null default 'requested'
                  check (status in ('requested','received','accepted','declined'))
);

create table public.payments (
  id               uuid primary key default gen_random_uuid(),
  household_id     uuid not null references public.households(id) on delete cascade,
  project_id       uuid references public.projects(id) on delete cascade,
  task_id          uuid references public.tasks(id) on delete set null,
  quote_id         uuid references public.quotes(id) on delete set null,
  contact_id       uuid references public.contacts(id) on delete set null,
  amount           numeric(12,2) not null,
  paid_on          date,
  paid_by_user_id  uuid references auth.users(id) on delete set null,
  kind             text not null default 'expense'
                   check (kind in ('deposit','progress','final','variation','expense')),
  method           text,
  note             text
);

create table public.decisions (
  id                 uuid primary key default gen_random_uuid(),
  household_id       uuid not null references public.households(id) on delete cascade,
  project_id         uuid references public.projects(id) on delete cascade,
  question           text not null,
  status             text not null default 'open' check (status in ('open','decided')),
  outcome_option_id  uuid,                    -- FK added below
  reason             text,
  decided_on         date
);

create table public.decision_options (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  decision_id   uuid not null references public.decisions(id) on delete cascade,
  label         text not null,
  target_type   text check (target_type in ('moodboard_element','item','quote','finish')),
  target_id     uuid,
  sort          int not null default 0
);

alter table public.decisions
  add constraint decisions_outcome_fk foreign key (outcome_option_id)
  references public.decision_options(id) on delete set null;

create table public.decision_votes (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  decision_id   uuid not null references public.decisions(id) on delete cascade,
  option_id     uuid not null references public.decision_options(id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  unique (decision_id, user_id)
);

create table public.recurring_tasks (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  title         text not null,
  space_id      uuid references public.spaces(id) on delete set null,
  every_n       int not null default 12,
  every_unit    text not null default 'month' check (every_unit in ('week','month','year')),
  next_due      date,
  last_done     date,
  notes         text
);

create table public.comments (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  target_type   text not null check (target_type in ('project','task','item','moodboard_element','decision','quote')),
  target_id     uuid not null,
  body          text not null
);

create table public.activity (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  verb          text not null,                -- created, completed, reacted, uploaded...
  target_type   text not null,
  target_id     uuid,
  summary       text not null                 -- "Ticked off 'Sand hallway walls'"
);

-- Personal tokens for the iPhone "Add to House" Shortcut. Only the hash is stored;
-- the Edge Function 'capture' checks it and writes to the Inbox.
create table public.capture_tokens (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  label         text not null default 'iPhone Shortcut',
  token_hash    text not null unique,         -- sha256 hex of the token
  last_used_at  timestamptz,
  revoked_at    timestamptz
);

create table public.settings (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  key           text not null,
  value         jsonb not null,
  unique (household_id, key)
);


-- ---------------------------------------------------------------------
-- 3. Standard columns, sync index, updated_at trigger, RLS, realtime
-- ---------------------------------------------------------------------

do $$
declare
  t text;
  tbls text[] := array[
    'spaces','space_openings','categories','tags','assets','contacts',
    'projects','project_spaces','project_tags','tasks','task_dependencies',
    'checklist_items','finishes','finish_usages','items','item_links','item_alternatives',
    'paint_jobs','measurements',
    'documents','moodboard_elements','reactions','quotes','payments',
    'decisions','decision_options','decision_votes','recurring_tasks',
    'comments','activity','capture_tokens','settings'
  ];
begin
  foreach t in array tbls loop
    execute format($f$
      alter table public.%1$I
        add column created_by uuid default auth.uid() references auth.users(id) on delete set null,
        add column created_at timestamptz not null default now(),
        add column updated_at timestamptz not null default now(),
        add column deleted_at timestamptz
    $f$, t);

    -- Delta sync: "give me everything in my household changed since X"
    execute format('create index %I on public.%I (household_id, updated_at)', t || '_sync_idx', t);

    execute format(
      'create trigger %I before update on public.%I for each row execute function public.touch_updated_at()',
      t || '_touch', t);

    execute format('alter table public.%I enable row level security', t);

    execute format($f$
      create policy %1$I on public.%2$I
        for all to authenticated
        using (public.is_member(household_id))
        with check (public.is_member(household_id))
    $f$, t || '_household_members', t);

    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end
$$;

-- Helpful lookup indexes
create index tasks_project_idx           on public.tasks (project_id);
create index items_project_idx           on public.items (project_id);
create index items_status_idx            on public.items (household_id, status);
create index moodboard_project_idx       on public.moodboard_elements (project_id);
create index reactions_target_idx        on public.reactions (target_type, target_id);
create index comments_target_idx         on public.comments (target_type, target_id);
create index documents_expiry_idx        on public.documents (household_id, expires_on);
create index tasks_schedule_idx          on public.tasks (household_id, start_date, end_date);
create index projects_schedule_idx       on public.projects (household_id, start_date, end_date);
create index item_links_item_idx         on public.item_links (item_id);
create index measurements_space_idx      on public.measurements (space_id);
create index measurements_project_idx    on public.measurements (project_id);
create index paint_jobs_space_idx        on public.paint_jobs (space_id);


-- ---------------------------------------------------------------------
-- 4. RLS for the membership tables
-- ---------------------------------------------------------------------

alter table public.households        enable row level security;
alter table public.household_members enable row level security;
alter table public.household_invites enable row level security;

create policy households_select on public.households
  for select to authenticated using (public.is_member(id));
create policy households_update on public.households
  for update to authenticated using (public.is_member(id)) with check (public.is_member(id));
-- Insert only through create_household(); no delete from the client.

create policy members_select on public.household_members
  for select to authenticated using (public.is_member(household_id));
create policy members_update_self on public.household_members
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
-- Insert only through create_household() / accept_invites().

create policy invites_all on public.household_invites
  for all to authenticated
  using (public.is_member(household_id))
  with check (public.is_member(household_id));

alter publication supabase_realtime add table public.household_members;


-- ---------------------------------------------------------------------
-- 5. Functions the client calls (RPC)
-- ---------------------------------------------------------------------

-- Internal: default categories and settings for a new household.
create or replace function public.seed_household(hid uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into categories (household_id, name, sort) values
    (hid, 'Painting and finishes', 1),
    (hid, 'Carpentry and joinery', 2),
    (hid, 'Flooring', 3),
    (hid, 'Electrical and lighting', 4),
    (hid, 'Plumbing and gas', 5),
    (hid, 'Kitchen', 6),
    (hid, 'Bathroom and laundry', 7),
    (hid, 'Storage and furniture', 8),
    (hid, 'Decor and styling', 9),
    (hid, 'Garden and outdoor', 10),
    (hid, 'Structural and exterior', 11),
    (hid, 'Heating and cooling', 12),
    (hid, 'Cleaning and decluttering', 13),
    (hid, 'Admin and approvals', 14);

  insert into settings (household_id, key, value) values
    (hid, 'stores', '["Bunnings","IKEA","Officeworks","Beacon Lighting","Temple & Webster","Amazon","Kmart"]'::jsonb),
    (hid, 'nsw_rules', '{
        "licence_threshold_inc_gst": 5000,
        "written_contract_threshold_inc_gst": 5000,
        "hbc_insurance_threshold": 20000,
        "max_deposit_pct": 10,
        "specialist_work": ["electrical","plumbing","draining","gasfitting","air_conditioning","refrigeration"],
        "checked_on": "2026-12-10"
      }'::jsonb),
    (hid, 'paint_defaults', '{"coverage_m2_per_l": 14, "coats": 2, "tin_sizes_l": [1, 2, 4, 10, 15]}'::jsonb),
    (hid, 'skirting_defaults', '{"stock_length_m": 5.4, "waste_pct": 10}'::jsonb),
    (hid, 'wip_limit', '3'::jsonb);
end;
$$;

-- Create a household and make the caller its owner.
create or replace function public.create_household(p_name text, p_display_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  insert into households (name, created_by) values (p_name, auth.uid()) returning id into hid;
  insert into household_members (household_id, user_id, display_name, role)
    values (hid, auth.uid(), p_display_name, 'owner');
  perform seed_household(hid);
  return hid;
end;
$$;

-- Join any household that has invited the caller's email address.
create or replace function public.accept_invites(p_display_name text default null)
returns setof uuid language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  for r in
    select * from household_invites
    where lower(email) = lower(auth.jwt() ->> 'email') and accepted_at is null
  loop
    insert into household_members (household_id, user_id, display_name)
      values (r.household_id, auth.uid(),
              coalesce(p_display_name, r.display_name, split_part(r.email, '@', 1)))
      on conflict do nothing;
    update household_invites set accepted_at = now() where id = r.id;
    return next r.household_id;
  end loop;
end;
$$;

-- Cheap query for the weekly keep-alive job (free projects pause when idle).
create or replace function public.ping()
returns timestamptz language sql stable as $$ select now(); $$;

revoke execute on function public.seed_household(uuid) from public, anon, authenticated;
revoke execute on function public.create_household(text, text) from public, anon;
revoke execute on function public.accept_invites(text) from public, anon;
grant  execute on function public.create_household(text, text) to authenticated;
grant  execute on function public.accept_invites(text) to authenticated;
grant  execute on function public.ping() to anon, authenticated;


-- ---------------------------------------------------------------------
-- 6. Views (security_invoker = true so RLS still applies)
-- ---------------------------------------------------------------------

create or replace view public.project_summary with (security_invoker = true) as
select
  p.id,
  p.household_id,
  p.title,
  p.status,
  p.priority,
  p.budget_estimate,
  p.contingency_pct,
  (select count(*) from public.tasks t
     where t.project_id = p.id and t.deleted_at is null)                       as task_count,
  (select count(*) from public.tasks t
     where t.project_id = p.id and t.deleted_at is null and t.status = 'done') as tasks_done,
  (coalesce((select sum(coalesce(i.unit_price, 0) * i.qty) from public.items i
     where i.project_id = p.id and i.deleted_at is null
       and i.status in ('ordered','delivered','installed')), 0)
  + coalesce((select sum(pay.amount) from public.payments pay
     where pay.project_id = p.id and pay.deleted_at is null), 0))::numeric(12,2) as actual_spend
from public.projects p
where p.deleted_at is null and not p.is_template;

-- Everything still to buy, for the Shop tab.
create or replace view public.shopping_list with (security_invoker = true) as
select
  i.id, i.household_id, i.name, i.store, i.qty, i.unit, i.unit_price,
  i.in_cart, i.status, i.sku, i.image_asset_id,
  (select l.url from public.item_links l
     where l.item_id = i.id and l.deleted_at is null
     order by l.is_primary desc, l.sort limit 1) as primary_url,
  i.project_id, p.title as project_title, p.status as project_status
from public.items i
left join public.projects p on p.id = i.project_id
where i.deleted_at is null
  and i.status = 'decided'
  and (p.id is null or p.deleted_at is null);

-- Warranties and documents expiring in the next 90 days.
create or replace view public.upcoming_expiries with (security_invoker = true) as
select household_id, 'item' as source, id, name as title, warranty_until as expires_on
  from public.items
  where deleted_at is null and warranty_until between current_date and current_date + 90
union all
select household_id, 'document', id, title, expires_on
  from public.documents
  where deleted_at is null and expires_on between current_date and current_date + 90;


-- Everything with a date, for the Calendar and Timeline views.
create or replace view public.calendar_entries with (security_invoker = true) as
select household_id, 'project'::text as source, id as source_id, id as project_id,
       title, start_date, coalesce(end_date, target_date) as end_date,
       null::time as start_time, lead_user_id as person_id, status, false as is_milestone
  from public.projects
  where deleted_at is null and not is_template and (start_date is not null or end_date is not null)
union all
select household_id, 'task', id, project_id,
       title, coalesce(start_date, due_date), coalesce(end_date, start_date, due_date),
       start_time, assignee_user_id, status, is_milestone
  from public.tasks
  where deleted_at is null and (start_date is not null or due_date is not null)
union all
select household_id, 'delivery', id, project_id,
       'Delivery: ' || name, expected_delivery, expected_delivery,
       null, null, status, false
  from public.items
  where deleted_at is null and expected_delivery is not null and status = 'ordered'
union all
select household_id, 'home_care', id, null,
       title, next_due, next_due, null, null, 'todo', false
  from public.recurring_tasks
  where deleted_at is null and next_due is not null
union all
select household_id, 'quote_expiry', id, project_id,
       'Quote expires', valid_until, valid_until, null, null, status, false
  from public.quotes
  where deleted_at is null and valid_until is not null and status in ('requested','received');

-- Paint by room: the house passport's paint schedule.
create or replace view public.paint_schedule with (security_invoker = true) as
select
  pj.id, pj.household_id, pj.space_id, s.name as space_name, pj.surface,
  f.brand, f.product_range, f.name as colour_name, f.code, f.sheen, f.hex,
  f.product_type, pj.coats, pj.area_m2, pj.litres_needed, pj.litres_bought,
  pj.status, pj.applied_on, pj.project_id
from public.paint_jobs pj
join public.finishes f on f.id = pj.finish_id
left join public.spaces s on s.id = pj.space_id
where pj.deleted_at is null and f.deleted_at is null;

-- Measurements still to take.
create or replace view public.to_measure with (security_invoker = true) as
select m.id, m.household_id, m.label, m.group_name, m.kind, m.unit,
       m.space_id, s.name as space_name, m.project_id, p.title as project_title
from public.measurements m
left join public.spaces s on s.id = m.space_id
left join public.projects p on p.id = m.project_id
where m.deleted_at is null and m.value is null;


-- ---------------------------------------------------------------------
-- 7. Storage: private bucket, files under {household_id}/...
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('house', 'house', false, 5242880,
        array['image/webp','image/jpeg','image/png','image/heic','application/pdf'])
on conflict (id) do nothing;

create policy house_objects_select on storage.objects
  for select to authenticated
  using (bucket_id = 'house' and public.is_member(((storage.foldername(name))[1])::uuid));

create policy house_objects_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'house' and public.is_member(((storage.foldername(name))[1])::uuid));

create policy house_objects_update on storage.objects
  for update to authenticated
  using (bucket_id = 'house' and public.is_member(((storage.foldername(name))[1])::uuid));

create policy house_objects_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'house' and public.is_member(((storage.foldername(name))[1])::uuid));
