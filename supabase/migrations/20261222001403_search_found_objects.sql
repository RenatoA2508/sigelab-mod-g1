create function public.search_found_objects(p_description text, p_location text)
returns setof public.found_objects
language sql stable security invoker set search_path = ''
as $$
  select o.*
  from public.found_objects o
  where o.status = 'available'
    and (p_description = '' or strpos(lower(o.description), lower(p_description)) > 0)
    and (p_location = '' or strpos(lower(o.found_location), lower(p_location)) > 0);
$$;

revoke all on function public.search_found_objects(text, text) from public, anon, authenticated;
grant execute on function public.search_found_objects(text, text) to anon, authenticated;
