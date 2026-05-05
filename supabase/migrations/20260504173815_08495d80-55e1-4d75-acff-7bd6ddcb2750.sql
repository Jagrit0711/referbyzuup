
CREATE POLICY "deny all referrers" ON public.referrers FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY "deny all clicks" ON public.referral_clicks FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
