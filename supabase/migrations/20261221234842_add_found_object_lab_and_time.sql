-- Existing reports have no laboratory or time slot. New registrations require both.
alter table public.found_objects alter column found_location drop not null;
alter table private.found_object_reports
  add column found_laboratory text check (found_laboratory in (
    'E20/P3/E003', 'E20/P3/E004', 'E20/P3/E005', 'E20/P3/E008', 'E20/P3/E009',
    'E20/P3/E010', 'E20/P4/E001', 'E20/P4/E010', 'E20/P5/E002', 'E20/P5/E003',
    'E20/P5/E004', 'Fuera de un laboratorio'
  )),
  add column found_time_slot text check (found_time_slot in (
    '07:00–09:00', '09:00–11:00', '11:00–13:00',
    '14:00–16:00', '16:00–18:00', '18:00–20:00', 'Fuera de horario'
  ));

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
    'found_time_slot', r.found_time_slot
  )
  into result from public.found_objects o
  join private.found_object_reports r on r.object_id = o.id
  where o.id = p_id;
  return result;
end;
$$;

drop function public.register_found_object(uuid, text, text, text, date, text, text);

create function public.register_found_object(
  p_id uuid, p_reporter_name text, p_description text,
  p_found_location text, p_found_on date, p_photo_path text, p_photo_name text,
  p_found_laboratory text, p_found_time_slot text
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
    ) then
      return public.get_internal_found_object(p_id);
    end if;
    raise exception 'Este identificador de registro ya se utilizó.' using errcode = '23505';
  end if;
  insert into public.found_objects(id, description, found_location, found_on, photo_path)
  values(p_id, btrim(p_description), location, p_found_on, p_photo_path);
  insert into private.found_object_reports(
    object_id, reporter_name, photo_original_name, created_by, found_laboratory, found_time_slot
  )
  values(p_id, btrim(p_reporter_name), btrim(p_photo_name), auth.uid(), p_found_laboratory, p_found_time_slot);
  return public.get_internal_found_object(p_id);
end;
$$;
revoke all on function public.register_found_object(uuid, text, text, text, date, text, text, text, text) from public, anon, authenticated;
grant execute on function public.register_found_object(uuid, text, text, text, date, text, text, text, text) to authenticated;
