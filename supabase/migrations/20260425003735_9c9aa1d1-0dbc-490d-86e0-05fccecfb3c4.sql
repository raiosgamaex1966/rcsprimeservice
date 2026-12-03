-- Create reviews table
CREATE TABLE public.professional_reviews (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  professional_id UUID NOT NULL REFERENCES public.professionals(id) ON DELETE CASCADE,
  quote_id UUID NOT NULL REFERENCES public.service_quotes(id) ON DELETE CASCADE,
  client_user_id UUID NOT NULL,
  rating SMALLINT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT professional_reviews_quote_unique UNIQUE (quote_id),
  CONSTRAINT professional_reviews_comment_len CHECK (comment IS NULL OR length(comment) <= 1000)
);

CREATE INDEX idx_reviews_professional ON public.professional_reviews(professional_id, created_at DESC);
CREATE INDEX idx_reviews_client ON public.professional_reviews(client_user_id);

-- Enable RLS
ALTER TABLE public.professional_reviews ENABLE ROW LEVEL SECURITY;

-- Public can read all reviews
CREATE POLICY reviews_select_public ON public.professional_reviews
  FOR SELECT TO anon, authenticated
  USING (true);

-- Authenticated client can insert review only for their own closed quote
CREATE POLICY reviews_insert_client_owner ON public.professional_reviews
  FOR INSERT TO authenticated
  WITH CHECK (
    client_user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.service_quotes q
      WHERE q.id = quote_id
        AND q.professional_id = professional_reviews.professional_id
        AND q.client_user_id = auth.uid()
        AND q.status = 'closed'
    )
  );

-- Updated_at trigger
CREATE TRIGGER reviews_set_updated_at
BEFORE UPDATE ON public.professional_reviews
FOR EACH ROW
EXECUTE FUNCTION public.tg_set_updated_at();

-- Recompute aggregate function
CREATE OR REPLACE FUNCTION public.recompute_professional_rating(_pro_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_avg NUMERIC;
  v_count INTEGER;
BEGIN
  SELECT COALESCE(AVG(rating)::numeric(3,2), 0), COUNT(*)
    INTO v_avg, v_count
    FROM public.professional_reviews
    WHERE professional_id = _pro_id;

  UPDATE public.professionals
     SET rating_avg = v_avg,
         rating_count = v_count,
         updated_at = now()
   WHERE id = _pro_id;
END;
$$;

-- Trigger to keep aggregates fresh
CREATE OR REPLACE FUNCTION public.tg_reviews_recompute()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.recompute_professional_rating(OLD.professional_id);
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' AND OLD.professional_id <> NEW.professional_id THEN
    PERFORM public.recompute_professional_rating(OLD.professional_id);
    PERFORM public.recompute_professional_rating(NEW.professional_id);
    RETURN NEW;
  ELSE
    PERFORM public.recompute_professional_rating(NEW.professional_id);
    RETURN NEW;
  END IF;
END;
$$;

CREATE TRIGGER reviews_recompute_aggregates
AFTER INSERT OR UPDATE OR DELETE ON public.professional_reviews
FOR EACH ROW
EXECUTE FUNCTION public.tg_reviews_recompute();