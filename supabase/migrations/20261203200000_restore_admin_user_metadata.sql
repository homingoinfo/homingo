DO $$
BEGIN
  IF to_regtype('public.app_role') IS NULL THEN
    EXECUTE 'CREATE TYPE public.app_role AS ENUM (''tenant'', ''agent'', ''admin'', ''broker'')';
  END IF;
  IF to_regtype('public.user_trust_level') IS NULL THEN
    EXECUTE 'CREATE TYPE public.user_trust_level AS ENUM (''new'', ''verified'', ''trusted'', ''broker_flagged'')';
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'tenant',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

CREATE TABLE IF NOT EXISTS public.user_trust (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  trust_level public.user_trust_level NOT NULL DEFAULT 'new',
  daily_post_limit integer NOT NULL DEFAULT 1,
  total_posts integer NOT NULL DEFAULT 0,
  total_reports_received integer NOT NULL DEFAULT 0,
  total_reports_made integer NOT NULL DEFAULT 0,
  is_suspended boolean NOT NULL DEFAULT false,
  suspended_until timestamptz,
  suspension_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_trust ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.get_user_role(_user_id uuid)
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT role
  FROM public.user_roles
  WHERE user_id = _user_id
  ORDER BY created_at
  LIMIT 1
$$;

REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_user_role(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_role(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Users can view their own role" ON public.user_roles;
CREATE POLICY "Users can view their own role"
ON public.user_roles
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can view all roles" ON public.user_roles;
CREATE POLICY "Admins can view all roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');

DROP POLICY IF EXISTS "Admins can manage roles" ON public.user_roles;
CREATE POLICY "Admins can manage roles"
ON public.user_roles
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com')
WITH CHECK (public.has_role(auth.uid(), 'admin') OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');

DROP POLICY IF EXISTS "Users can view trust levels" ON public.user_trust;
CREATE POLICY "Users can view trust levels"
ON public.user_trust
FOR SELECT
USING (true);

DROP POLICY IF EXISTS "Admins can manage user trust" ON public.user_trust;
CREATE POLICY "Admins can manage user trust"
ON public.user_trust
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com')
WITH CHECK (public.has_role(auth.uid(), 'admin') OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');

REVOKE ALL ON public.user_roles FROM PUBLIC, anon;
REVOKE ALL ON public.user_trust FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated, service_role;
GRANT SELECT ON public.user_trust TO authenticated, anon;
GRANT INSERT, UPDATE, DELETE ON public.user_trust TO authenticated;

INSERT INTO public.user_roles (user_id, role)
SELECT id,
       CASE
         WHEN lower(email) = 'matakechannappa9611@gmail.com' THEN 'admin'::public.app_role
         ELSE 'tenant'::public.app_role
       END
FROM auth.users
ON CONFLICT (user_id, role) DO NOTHING;

INSERT INTO public.user_trust (user_id)
SELECT id FROM auth.users
ON CONFLICT (user_id) DO NOTHING;

DROP TRIGGER IF EXISTS initialize_user_admin_metadata ON auth.users;
CREATE OR REPLACE FUNCTION public.initialize_user_admin_metadata()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES (
    NEW.id,
    CASE
      WHEN lower(NEW.email) = 'matakechannappa9611@gmail.com' THEN 'admin'::public.app_role
      ELSE 'tenant'::public.app_role
    END
  )
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.user_trust (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER initialize_user_admin_metadata
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.initialize_user_admin_metadata();

DROP POLICY IF EXISTS "Primary admin can view all profiles" ON public.profiles;
CREATE POLICY "Primary admin can view all profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');

DROP POLICY IF EXISTS "Primary admin can view all properties" ON public.properties;
CREATE POLICY "Primary admin can view all properties"
ON public.properties
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');

DROP POLICY IF EXISTS "Primary admin can view all property alerts" ON public.property_alerts;
CREATE POLICY "Primary admin can view all property alerts"
ON public.property_alerts
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');

DROP POLICY IF EXISTS "Primary admin can delete property reviews" ON public.property_reviews;
CREATE POLICY "Primary admin can delete property reviews"
ON public.property_reviews
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');

DROP POLICY IF EXISTS "Primary admin can delete property comments" ON public.property_comments;
CREATE POLICY "Primary admin can delete property comments"
ON public.property_comments
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');

DROP POLICY IF EXISTS "Primary admin can view property reports" ON public.property_reports;
CREATE POLICY "Primary admin can view property reports"
ON public.property_reports
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');

DROP POLICY IF EXISTS "Primary admin can delete property reports" ON public.property_reports;
CREATE POLICY "Primary admin can delete property reports"
ON public.property_reports
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');
