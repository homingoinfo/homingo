-- Create bargain_requests table for price negotiations
CREATE TABLE public.bargain_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  property_id UUID REFERENCES public.properties(id) ON DELETE CASCADE NOT NULL,
  requester_id UUID NOT NULL,
  owner_id UUID NOT NULL,
  original_price INTEGER NOT NULL,
  offered_price INTEGER NOT NULL,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'countered')),
  counter_price INTEGER,
  response_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.bargain_requests ENABLE ROW LEVEL SECURITY;

-- Policies for bargain_requests
CREATE POLICY "Users can view their own bargain requests"
ON public.bargain_requests FOR SELECT
USING (auth.uid() = requester_id OR auth.uid() = owner_id);

CREATE POLICY "Authenticated users can create bargain requests"
ON public.bargain_requests FOR INSERT
WITH CHECK (auth.uid() = requester_id);

CREATE POLICY "Property owners can update bargain responses"
ON public.bargain_requests FOR UPDATE
USING (auth.uid() = owner_id);

-- Trigger for updated_at
CREATE TRIGGER update_bargain_requests_updated_at
BEFORE UPDATE ON public.bargain_requests
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();