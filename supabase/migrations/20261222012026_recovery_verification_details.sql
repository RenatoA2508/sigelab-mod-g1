-- Historical requests keep their original values. New submissions and decisions require the new fields.
alter table private.recovery_requests
  add column lost_location text check (length(btrim(lost_location)) between 1 and 200),
  add column verification_question text check (length(btrim(verification_question)) between 1 and 2000),
  add column verification_answer text check (length(btrim(verification_answer)) between 1 and 2000),
  add constraint recovery_requests_complete_verification
    check ((verification_question is null) = (verification_answer is null));

drop function public.submit_recovery_request(uuid, uuid, text, text, date, time);
drop function public.verify_recovery_request(uuid, boolean, text);

create function public.submit_recovery_request(
  p_object_id uuid, p_tracking_token uuid, p_claimant_name text, p_claimant_id text,
  p_lost_on date, p_lost_at time, p_lost_location text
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
     or p_lost_at is null or p_lost_at >= time '24:00'
     or p_lost_location is null or length(btrim(p_lost_location)) not between 1 and 200 then
    raise exception 'Completa los datos de la solicitud.' using errcode = '22023';
  end if;

  select o.status into current_status
  from public.found_objects o where o.id = p_object_id for no key update;

  select r.* into existing
  from private.recovery_requests r where r.tracking_hash = token_hash;
  if found then
    if existing.object_id = p_object_id and existing.claimant_name = btrim(p_claimant_name)
       and existing.claimant_id = p_claimant_id and existing.lost_on = p_lost_on
       and existing.lost_at = p_lost_at and existing.lost_location = btrim(p_lost_location) then
      return;
    end if;
    raise exception 'La operación ya se utilizó.' using errcode = '23505';
  end if;

  if current_status is distinct from 'available' then
    raise exception 'El objeto ya no está disponible.' using errcode = 'P0002';
  end if;
  insert into private.recovery_requests(object_id, tracking_hash, claimant_name, claimant_id, lost_on, lost_at, lost_location)
  values (p_object_id, token_hash, btrim(p_claimant_name), p_claimant_id, p_lost_on, p_lost_at, btrim(p_lost_location));
end;
$$;

create or replace function public.get_staff_recovery_request(p_id uuid)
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
    'lost_on', r.lost_on, 'lost_at', r.lost_at, 'lost_location', r.lost_location,
    'status', r.status, 'created_at', r.created_at,
    'verification_question', r.verification_question, 'verification_answer', r.verification_answer,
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

create function public.verify_recovery_request(p_id uuid, p_confirmed boolean, p_question text, p_answer text, p_note text)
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
  if p_confirmed is null or length(note) > 2000
     or p_question is null or length(btrim(p_question)) not between 1 and 2000
     or p_answer is null or length(btrim(p_answer)) not between 1 and 2000 then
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
     and request.verification_question = btrim(p_question)
     and request.verification_answer = btrim(p_answer)
     and request.verification_note is not distinct from note then
    return;
  end if;
  if request.status <> 'pending' and not (
    request.status = 'verified' and request.verification_question is null
  ) then
    raise exception 'La solicitud ya fue revisada.' using errcode = 'P0001';
  end if;
  update private.recovery_requests
  set status = decision, verification_question = btrim(p_question), verification_answer = btrim(p_answer),
      verification_note = note, verified_by = auth.uid(), verified_at = now()
  where id = p_id;
end;
$$;

create or replace function public.confirm_object_return(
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
  if current_status is distinct from 'available' or request.status <> 'verified'
     or request.verification_question is null or request.verification_answer is null then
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

revoke all on function public.submit_recovery_request(uuid, uuid, text, text, date, time, text)
  from public, anon, authenticated;
grant execute on function public.submit_recovery_request(uuid, uuid, text, text, date, time, text)
  to anon, authenticated;

revoke all on function public.verify_recovery_request(uuid, boolean, text, text, text)
  from public, anon, authenticated;
grant execute on function public.verify_recovery_request(uuid, boolean, text, text, text)
  to authenticated;
