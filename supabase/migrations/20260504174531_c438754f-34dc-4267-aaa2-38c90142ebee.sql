
CREATE TABLE public.submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES public.referrers(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('referral','instagram_story','x','linkedin')),
  url TEXT,
  tickets INT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified','rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_subs_referrer ON public.submissions(referrer_id);
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "deny all submissions" ON public.submissions FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
