-- 0029_application_review_detail (applied to DEV and PROD on 15 Dec 2026). Purpose: the staff "Review" page for one membership application.
-- The list function staff_list_applications() does not return the applicant's user id, and only the admin ROLE may read
-- membership_applications directly. So a reviewer who holds admission.record cannot be shown the applicant's documents
-- (photo, ID scan) that the existing, separately permissioned functions admin_get_applicant_private() and
-- admin_get_applicant_id_document() can open by user id. This adds ONE read-only function for the people who may already
-- review applications. It returns no phone, email, date of birth or ID number (those stay behind applicant_private.view).
-- Additive only: no table, column, policy or existing function is changed.

create function public.staff_application_detail(p_id uuid)
returns table (
  id uuid, reference text, user_id uuid, full_name text, applicant_type text, applicant_type_other text, requested_category text,
  region text, district text, ward text, village text, occupation text, status text, review_note text, reviewed_at timestamptz, created_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('admission.record') then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select a.id, a.reference, a.user_id, a.full_name, a.applicant_type::text, a.applicant_type_other, a.requested_category::text,
           a.region, a.district, a.ward, a.village, a.occupation, a.status::text, a.review_note, a.reviewed_at, a.created_at
    from public.membership_applications a where a.id = p_id;
end $$;

revoke all on function public.staff_application_detail(uuid) from public, anon;
grant execute on function public.staff_application_detail(uuid) to authenticated;
