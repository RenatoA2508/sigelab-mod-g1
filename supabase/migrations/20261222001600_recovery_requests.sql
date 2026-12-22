-- Existing reports can have no recorded private traits.
alter table private.found_object_reports
  add column reserved_traits text check (length(btrim(reserved_traits)) between 1 and 2000);

create or replace function public.get_internal_found_object(p_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare result jsonb;
begin
  if not public.is_labfis_staff() then
    raise exception 'Acceso exclusivo para personal autorizado de LABFIS.' using errcode = '42501';
  end if;
  select to_jsonb(o) || jsonb_build_object(
    'reporter_name', r.reporter_name,
    'photo_original_name', r.photo_original_name,
    'found_laboratory', r.found_laboratory,
    'found_time_slot', r.found_time_slot,
    'reserved_traits', r.reserved_traits
  )
  into result from public.found_objects o
  join private.found_object_reports r on r.object_id = o.id
  where o.id = p_id;
  return result;
end;
$$;

drop function public.register_found_object(uuid, text, text, text, date, text, text, text, text);

create function public.register_found_object(
  p_id uuid, p_reporter_name text, p_description text,
  p_found_location text, p_found_on date, p_photo_path text, p_photo_name text,
  p_found_laboratory text, p_found_time_slot text, p_reserved_traits text
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  existing_report private.found_object_reports;
  location text := nullif(btrim(p_found_location), '');
begin
  if not public.is_labfis_staff() then
    raise exception 'Acceso exclusivo para personal autorizado de LABFIS.' using errcode = '42501';
  end if;
  if p_id is null or p_found_on is null or
     p_reporter_name is null or length(btrim(p_reporter_name)) not between 1 and 200 or
     p_description is null or length(btrim(p_description)) not between 1 and 2000 or
     p_reserved_traits is null or length(btrim(p_reserved_traits)) not between 1 and 2000 or
     length(location) > 200 or
     p_found_laboratory is null or p_found_time_slot is null or
     p_photo_name is null or length(btrim(p_photo_name)) not between 1 and 255 then
    raise exception 'Completa los datos obligatorios del hallazgo.' using errcode = '22023';
  end if;
  if p_photo_path is null or p_photo_path not in (
    auth.uid()::text || '/' || p_id::text || '/photo.jpg',
    auth.uid()::text || '/' || p_id::text || '/photo.png',
    auth.uid()::text || '/' || p_id::text || '/photo.webp'
  ) then
    raise exception 'La fotografía no corresponde a este registro.' using errcode = '22023';
  end if;
  if p_photo_path is null or
     split_part(p_photo_path, '/', 1) <> auth.uid()::text or
     split_part(p_photo_path, '/', 2) <> p_id::text or
     array_length(string_to_array(p_photo_path, '/'), 1) <> 3 then
    raise exception 'Adjunta una fotografía del objeto.' using errcode = '22023';
  end if;
  if not exists (
    select 1 from storage.objects s where s.bucket_id = 'found-object-photos'
      and s.name = p_photo_path
      and s.metadata->>'mimetype' in ('image/jpeg', 'image/png', 'image/webp')
  ) then
    raise exception 'La fotografía no se ha cargado correctamente.' using errcode = '22023';
  end if;
  -- Serialize the same client operation; retries after a lost response never duplicate it.
  perform pg_advisory_xact_lock(hashtextextended(p_id::text, 0));
  select * into existing_report from private.found_object_reports where object_id = p_id;
  if found then
    if existing_report.created_by = auth.uid() and exists (
      select 1 from public.found_objects o where o.id = p_id and o.photo_path = p_photo_path
        and o.description = btrim(p_description) and o.found_location is not distinct from location
        and o.found_on = p_found_on and existing_report.reporter_name = btrim(p_reporter_name)
        and existing_report.photo_original_name = btrim(p_photo_name)
        and existing_report.found_laboratory = p_found_laboratory
        and existing_report.found_time_slot = p_found_time_slot
        and existing_report.reserved_traits = btrim(p_reserved_traits)
    ) then
      return public.get_internal_found_object(p_id);
    end if;
    raise exception 'Este identificador de registro ya se utilizó.' using errcode = '23505';
  end if;
  insert into public.found_objects(id, description, found_location, found_on, photo_path)
  values(p_id, btrim(p_description), location, p_found_on, p_photo_path);
  insert into private.found_object_reports(
    object_id, reporter_name, photo_original_name, created_by, found_laboratory, found_time_slot, reserved_traits
  )
  values(p_id, btrim(p_reporter_name), btrim(p_photo_name), auth.uid(), p_found_laboratory, p_found_time_slot, btrim(p_reserved_traits));
  return public.get_internal_found_object(p_id);
end;
$$;
revoke all on function public.register_found_object(uuid, text, text, text, date, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.register_found_object(uuid, text, text, text, date, text, text, text, text, text) to authenticated;

create table private.recovery_requests (
  id uuid primary key default gen_random_uuid(),
  object_id uuid not null references public.found_objects(id),
  tracking_hash bytea not null unique,
  claimant_name text not null check (length(claimant_name) between 1 and 200),
  claimant_id text not null check (claimant_id ~ '^[0-9]{10}$'),
  lost_on date not null check (lost_on between date '0001-01-01' and date '9999-12-31'),
  lost_at time not null check (lost_at < time '24:00'),
  status text not null default 'pending' check (status in (
    'pending', 'verified', 'rejected', 'returned'
  )),
  created_at timestamptz not null default now(),
  verification_note text check (length(verification_note) between 1 and 2000),
  verified_by uuid references auth.users(id),
  verified_at timestamptz,
  returned_by uuid references auth.users(id),
  returned_at timestamptz,
  handover_staff_name text check (length(handover_staff_name) between 1 and 200),
  handover_photo_path text unique
);
alter table private.recovery_requests enable row level security;
revoke all on private.recovery_requests from public, anon, authenticated;

create index recovery_requests_object_idx on private.recovery_requests(object_id);
create index recovery_requests_created_idx on private.recovery_requests(created_at desc, id desc);
create unique index recovery_requests_one_active_idx on private.recovery_requests(object_id)
  where status in ('pending', 'verified', 'returned');

create function public.submit_recovery_request(
  p_object_id uuid, p_tracking_token uuid, p_claimant_name text, p_claimant_id text,
  p_lost_on date, p_lost_at time
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  current_status public.found_object_status;
  token_hash bytea := sha256(convert_to(p_tracking_token::text, 'UTF8'));
  existing private.recovery_requests;
begin
  if p_object_id is null or p_tracking_token is null
     or p_claimant_name is null or length(btrim(p_claimant_name)) not between 1 and 200
     or p_claimant_id is null or p_claimant_id !~ '^[0-9]{10}$'
     or p_lost_on is null or p_lost_on not between date '0001-01-01' and date '9999-12-31'
     or p_lost_at is null or p_lost_at >= time '24:00' then
    raise exception 'Completa los datos de la solicitud.' using errcode = '22023';
  end if;

  select o.status into current_status
  from public.found_objects o where o.id = p_object_id for no key update;

  select r.* into existing
  from private.recovery_requests r where r.tracking_hash = token_hash;
  if found then
    if existing.object_id = p_object_id and existing.claimant_name = btrim(p_claimant_name)
       and existing.claimant_id = p_claimant_id and existing.lost_on = p_lost_on
       and existing.lost_at = p_lost_at then
      return;
    end if;
    raise exception 'La operación ya se utilizó.' using errcode = '23505';
  end if;

  if current_status is distinct from 'available' then
    raise exception 'El objeto ya no está disponible.' using errcode = 'P0002';
  end if;
  insert into private.recovery_requests(object_id, tracking_hash, claimant_name, claimant_id, lost_on, lost_at)
  values (p_object_id, token_hash, btrim(p_claimant_name), p_claimant_id, p_lost_on, p_lost_at);
end;
$$;

create function public.get_recovery_status(p_tracking_token uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('status', r.status, 'created_at', r.created_at)
  from private.recovery_requests r
  where r.tracking_hash = sha256(convert_to(p_tracking_token::text, 'UTF8'));
$$;

revoke all on function public.submit_recovery_request(uuid, uuid, text, text, date, time) from public, anon, authenticated;
revoke all on function public.get_recovery_status(uuid) from public, anon, authenticated;
grant execute on function public.submit_recovery_request(uuid, uuid, text, text, date, time) to anon, authenticated;
grant execute on function public.get_recovery_status(uuid) to anon, authenticated;

create function public.list_recovery_requests()
returns table(id uuid, description text, status text, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_labfis_staff() then
    raise exception 'Acceso exclusivo para personal autorizado de LABFIS.' using errcode = '42501';
  end if;
  return query
    select r.id, o.description, r.status, r.created_at
    from private.recovery_requests r join public.found_objects o on o.id = r.object_id;
end;
$$;

create function public.get_staff_recovery_request(p_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare result jsonb;
begin
  if not public.is_labfis_staff() then
    raise exception 'Acceso exclusivo para personal autorizado de LABFIS.' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'id', r.id, 'object_id', o.id, 'description', o.description, 'object_status', o.status,
    'found_location', o.found_location, 'found_on', o.found_on, 'reserved_traits', f.reserved_traits,
    'claimant_name', r.claimant_name, 'claimant_id', r.claimant_id,
    'lost_on', r.lost_on, 'lost_at', r.lost_at,
    'status', r.status, 'created_at', r.created_at,
    'verification_note', r.verification_note, 'verified_at', r.verified_at,
    'handover_staff_name', r.handover_staff_name, 'handed_over_at', r.returned_at,
    'handover_photo_path', r.handover_photo_path
  ) into result
  from private.recovery_requests r
  join public.found_objects o on o.id = r.object_id
  join private.found_object_reports f on f.object_id = o.id
  where r.id = p_id;
  return result;
end;
$$;

create function public.verify_recovery_request(p_id uuid, p_confirmed boolean, p_note text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  current_status public.found_object_status;
  request private.recovery_requests;
  note text := nullif(btrim(p_note), '');
  decision text := case when p_confirmed then 'verified' else 'rejected' end;
begin
  if not public.is_labfis_staff() then
    raise exception 'Acceso exclusivo para personal autorizado de LABFIS.' using errcode = '42501';
  end if;
  if p_confirmed is null or length(note) > 2000 then
    raise exception 'Revisa el resultado de la verificación.' using errcode = '22023';
  end if;

  select o.status into current_status
  from public.found_objects o join private.recovery_requests r on r.object_id = o.id
  where r.id = p_id for no key update of o;
  if current_status is distinct from 'available' then
    raise exception 'El objeto ya no está disponible.' using errcode = 'P0002';
  end if;
  select r.* into request from private.recovery_requests r where r.id = p_id;
  if request.status = decision and request.verified_by = auth.uid()
     and request.verification_note is not distinct from note then
    return;
  end if;
  if request.status <> 'pending' then
    raise exception 'La solicitud ya fue revisada.' using errcode = 'P0001';
  end if;
  update private.recovery_requests
  set status = decision, verification_note = note, verified_by = auth.uid(), verified_at = now()
  where id = p_id;
end;
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('return-evidence', 'return-evidence', false, 10485760, array['image/jpeg','image/png','image/webp']);

create function public.is_registered_return_photo(p_path text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_labfis_staff() and exists (
    select 1 from private.recovery_requests r where r.handover_photo_path = p_path
  );
$$;

create policy return_evidence_staff_upload on storage.objects for insert to authenticated
with check (
  bucket_id = 'return-evidence'
  and (select public.is_labfis_staff())
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy return_evidence_staff_read on storage.objects for select to authenticated
using (
  bucket_id = 'return-evidence'
  and (select public.is_labfis_staff())
  and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_registered_return_photo(name))
);

create policy return_evidence_staff_cleanup on storage.objects for delete to authenticated
using (
  bucket_id = 'return-evidence'
  and (select public.is_labfis_staff())
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and not public.is_registered_return_photo(name)
);

create function public.confirm_object_return(
  p_id uuid, p_staff_name text, p_operation_id uuid, p_photo_path text
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  current_status public.found_object_status;
  request private.recovery_requests;
  actor uuid := auth.uid();
  path_base text := actor::text || '/' || p_id::text || '/' || p_operation_id::text;
begin
  if not public.is_labfis_staff() then
    raise exception 'Acceso exclusivo para personal autorizado de LABFIS.' using errcode = '42501';
  end if;
  if p_id is null or p_staff_name is null or length(btrim(p_staff_name)) not between 1 and 200
     or p_operation_id is null or p_photo_path is null
     or p_photo_path not in (path_base || '.jpg', path_base || '.png', path_base || '.webp') then
    raise exception 'Ingresa el personal que entrega y adjunta la fotografía.' using errcode = '22023';
  end if;

  select o.status into current_status
  from public.found_objects o join private.recovery_requests r on r.object_id = o.id
  where r.id = p_id for no key update of o;
  select r.* into request from private.recovery_requests r where r.id = p_id;
  if current_status = 'returned' then
    if request.status = 'returned' and request.returned_by = actor
       and request.handover_staff_name = btrim(p_staff_name)
       and request.handover_photo_path = p_photo_path then
      return;
    end if;
    raise exception 'El objeto ya fue devuelto.' using errcode = 'P0002';
  end if;
  if current_status is distinct from 'available' or request.status <> 'verified' then
    raise exception 'Confirma la propiedad antes de registrar la entrega.' using errcode = 'P0001';
  end if;
  perform 1 from storage.objects s
    where s.bucket_id = 'return-evidence' and s.name = p_photo_path
      and s.metadata->>'mimetype' in ('image/jpeg', 'image/png', 'image/webp')
    for update;
  if not found then
    raise exception 'No se encontró la fotografía de la entrega.' using errcode = '22023';
  end if;
  update private.recovery_requests set
    status = 'returned', returned_by = actor, returned_at = now(),
    handover_staff_name = btrim(p_staff_name), handover_photo_path = p_photo_path
  where id = p_id;
  update public.found_objects set status = 'returned' where id = request.object_id;
end;
$$;

revoke all on function public.list_recovery_requests() from public, anon, authenticated;
revoke all on function public.get_staff_recovery_request(uuid) from public, anon, authenticated;
revoke all on function public.verify_recovery_request(uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.is_registered_return_photo(text) from public, anon, authenticated;
revoke all on function public.confirm_object_return(uuid, text, uuid, text) from public, anon, authenticated;
grant execute on function public.list_recovery_requests() to authenticated;
grant execute on function public.get_staff_recovery_request(uuid) to authenticated;
grant execute on function public.verify_recovery_request(uuid, boolean, text) to authenticated;
grant execute on function public.is_registered_return_photo(text) to authenticated;
grant execute on function public.confirm_object_return(uuid, text, uuid, text) to authenticated;
