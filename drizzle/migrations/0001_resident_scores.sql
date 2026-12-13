CREATE TABLE public.case_results (
  user_id uuid NOT NULL,
  case_id uuid NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  best_score integer NOT NULL DEFAULT 0,
  attempts integer NOT NULL DEFAULT 0,
  last_correct boolean NOT NULL DEFAULT false,
  ever_correct boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, case_id)
);
CREATE INDEX case_results_case_id_idx ON public.case_results (case_id);

GRANT SELECT ON public.case_results TO authenticated;
GRANT ALL ON public.case_results TO service_role;
ALTER TABLE public.case_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Residents read their own results" ON public.case_results
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

DROP POLICY "Anyone can read cases" ON public.cases;
REVOKE SELECT ON public.cases FROM anon;
CREATE POLICY "Signed-in residents can read cases" ON public.cases
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Signed-in residents can view case images" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'case-images');