-- The checklist page saves drafts and completes inspections through the
-- authenticated Supabase client. RLS policies already restrict these writes
-- to authorised staff and workshop draft ownership. These grants restore the
-- table/sequence privileges required for those policies to be evaluated.

grant select, insert, update, delete
on table public.job_condition_reports
to authenticated;

grant usage, select
on sequence public.job_condition_checklist_number_seq
to authenticated;
