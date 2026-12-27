-- Create role enum
CREATE TYPE public.app_role AS ENUM ('tenant', 'agent', 'admin');

-- Create user_roles table (separate from profiles for security)
CREATE TABLE public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role app_role NOT NULL DEFAULT 'tenant',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE (user_id, role)
);

-- Enable RLS
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Security definer function to check if user has a role (prevents RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Function to get user's role
CREATE OR REPLACE FUNCTION public.get_user_role(_user_id UUID)
RETURNS app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.user_roles
  WHERE user_id = _user_id
  LIMIT 1
$$;

-- RLS Policies for user_roles
CREATE POLICY "Users can view their own role"
ON public.user_roles
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all roles"
ON public.user_roles
FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "System can insert roles"
ON public.user_roles
FOR INSERT
WITH CHECK (true);

CREATE POLICY "Admins can update roles"
ON public.user_roles
FOR UPDATE
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete roles"
ON public.user_roles
FOR DELETE
USING (public.has_role(auth.uid(), 'admin'));

-- Create agent_limits table for tracking agent posting limits
CREATE TABLE public.agent_limits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
    active_listings INTEGER NOT NULL DEFAULT 0,
    max_listings INTEGER NOT NULL DEFAULT 5,
    is_blocked BOOLEAN NOT NULL DEFAULT false,
    blocked_until TIMESTAMP WITH TIME ZONE,
    block_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.agent_limits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own limits"
ON public.agent_limits
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "System can manage limits"
ON public.agent_limits
FOR ALL
USING (true);

-- Create tenant_contacts table for tracking daily contact limits
CREATE TABLE public.tenant_contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    property_id UUID NOT NULL,
    contacted_at DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE (user_id, property_id, contacted_at)
);

ALTER TABLE public.tenant_contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own contacts"
ON public.tenant_contacts
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "System can manage contacts"
ON public.tenant_contacts
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Create image_hashes table for duplicate detection
CREATE TABLE public.image_hashes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    property_id UUID,
    image_url TEXT NOT NULL,
    perceptual_hash TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.image_hashes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view image hashes"
ON public.image_hashes
FOR SELECT
USING (true);

CREATE POLICY "Agents can insert their image hashes"
ON public.image_hashes
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Create property_alerts table for tenant alarms/notifications
CREATE TABLE public.property_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    requirement TEXT NOT NULL,
    location TEXT NOT NULL,
    min_budget NUMERIC,
    max_budget NUMERIC,
    bhk_type TEXT,
    property_type TEXT,
    start_date DATE,
    end_date DATE,
    is_active BOOLEAN NOT NULL DEFAULT true,
    last_checked TIMESTAMP WITH TIME ZONE,
    matches_found INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.property_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own alerts"
ON public.property_alerts
FOR ALL
USING (auth.uid() = user_id);

-- Create sponsored_properties table for paid ads
CREATE TABLE public.sponsored_properties (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID REFERENCES public.properties(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    ad_type TEXT NOT NULL DEFAULT 'featured', -- featured, top, highlighted
    starts_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    ends_at TIMESTAMP WITH TIME ZONE NOT NULL,
    amount_paid NUMERIC NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.sponsored_properties ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active sponsored properties"
ON public.sponsored_properties
FOR SELECT
USING (is_active = true AND ends_at > now());

CREATE POLICY "Users can manage their own sponsored properties"
ON public.sponsored_properties
FOR ALL
USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage all sponsored properties"
ON public.sponsored_properties
FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

-- Function to count daily contacts for a tenant
CREATE OR REPLACE FUNCTION public.get_daily_contact_count(_user_id UUID)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(COUNT(*)::INTEGER, 0)
  FROM public.tenant_contacts
  WHERE user_id = _user_id
    AND contacted_at = CURRENT_DATE
$$;

-- Function to check if tenant can contact (under 5/day limit)
CREATE OR REPLACE FUNCTION public.can_tenant_contact(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.get_daily_contact_count(_user_id) < 5
$$;

-- Function to count active listings for an agent
CREATE OR REPLACE FUNCTION public.get_agent_active_listings(_user_id UUID)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(*)::INTEGER
  FROM public.properties
  WHERE user_id = _user_id
    AND status = 'active'
$$;

-- Function to check if agent can post (under 5 active limit)
CREATE OR REPLACE FUNCTION public.can_agent_post(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.get_agent_active_listings(_user_id) < 5
    AND NOT EXISTS (
      SELECT 1 FROM public.agent_limits
      WHERE user_id = _user_id
        AND is_blocked = true
        AND (blocked_until IS NULL OR blocked_until > now())
    )
$$;

-- Trigger to auto-create role for new users (default: tenant)
CREATE OR REPLACE FUNCTION public.handle_new_user_role()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'tenant');
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created_role
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_role();