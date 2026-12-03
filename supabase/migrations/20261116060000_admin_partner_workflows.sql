begin;

create function public.admin_review_partner(
  target_partner_id uuid,
  target_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  reviewed_owner_id uuid;
  current_status public.partner_status;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Seul un administrateur peut examiner un partenaire.'
      using errcode = '42501';
  end if;

  if target_status is null or target_status not in ('approved', 'rejected') then
    raise exception 'Statut de partenaire invalide.'
      using errcode = '22023';
  end if;

  select owner_user_id, status
    into reviewed_owner_id, current_status
  from public.partners
  where id = target_partner_id
  for update;

  if not found then
    raise exception 'Partenaire introuvable.'
      using errcode = 'P0002';
  end if;

  if current_status <> 'pending' then
    raise exception 'Cette demande partenaire a déjà été examinée.'
      using errcode = '23514';
  end if;

  update public.partners
  set status = target_status::public.partner_status
  where id = target_partner_id;

  if target_status = 'approved' then
    insert into public.user_roles (user_id, role)
    values (reviewed_owner_id, 'partner')
    on conflict (user_id, role) do nothing;
  elsif not exists (
    select 1
    from public.partners
    where owner_user_id = reviewed_owner_id
      and status = 'approved'
      and id <> target_partner_id
  ) then
    delete from public.user_roles
    where user_id = reviewed_owner_id
      and role = 'partner';
  end if;

  insert into public.audit_logs (
    actor_id, action, entity_table, entity_id, details
  )
  values (
    (select auth.uid()),
    'partner.' || target_status,
    'partners',
    target_partner_id::text,
    jsonb_build_object('owner_user_id', reviewed_owner_id)
  );
end;
$$;

create function public.admin_review_transport_offer(
  target_offer_id uuid,
  target_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  offer_partner_id uuid;
  offer_departure_at timestamptz;
  offer_total_seats integer;
  offer_manual_confirmation boolean;
  offer_status public.listing_status;
  offer_partner_status public.partner_status;
begin
  if (select auth.uid()) is null or not public.is_admin() then
    raise exception 'Seul un administrateur peut examiner une offre de transport.'
      using errcode = '42501';
  end if;

  if target_status is null or target_status not in ('published', 'rejected') then
    raise exception 'Statut d’offre de transport invalide.'
      using errcode = '22023';
  end if;

  select
    offer.partner_id,
    offer.departure_at,
    offer.total_seats,
    offer.manual_confirmation,
    offer.status,
    partner.status
  into
    offer_partner_id,
    offer_departure_at,
    offer_total_seats,
    offer_manual_confirmation,
    offer_status,
    offer_partner_status
  from public.transport_offers as offer
  join public.partners as partner on partner.id = offer.partner_id
  where offer.id = target_offer_id
  for update of offer, partner;

  if not found then
    raise exception 'Offre de transport introuvable.'
      using errcode = 'P0002';
  end if;

  if offer_status <> 'pending_review' then
    raise exception 'Cette offre de transport n’est plus en attente.'
      using errcode = '23514';
  end if;

  if target_status = 'published'
    and (
      offer_partner_status <> 'approved'
      or offer_departure_at is null
      or offer_departure_at <= now()
      or offer_total_seats is null
      or not offer_manual_confirmation
    )
  then
    raise exception 'L’offre doit appartenir à un partenaire approuvé, avoir un départ futur, une capacité déclarée et une confirmation manuelle.'
      using errcode = '23514';
  end if;

  update public.transport_offers
  set status = target_status::public.listing_status
  where id = target_offer_id;

  insert into public.audit_logs (
    actor_id, action, entity_table, entity_id, details
  )
  values (
    (select auth.uid()),
    'transport_offer.' || target_status,
    'transport_offers',
    target_offer_id::text,
    jsonb_build_object('partner_id', offer_partner_id)
  );
end;
$$;

insert into public.user_roles (user_id, role)
select distinct owner_user_id, 'partner'
from public.partners
where status = 'approved'
on conflict (user_id, role) do nothing;

revoke all on function public.admin_review_partner(uuid, text) from public, anon;
revoke all on function public.admin_review_transport_offer(uuid, text) from public, anon;
grant execute on function public.admin_review_partner(uuid, text) to authenticated;
grant execute on function public.admin_review_transport_offer(uuid, text) to authenticated;

commit;
