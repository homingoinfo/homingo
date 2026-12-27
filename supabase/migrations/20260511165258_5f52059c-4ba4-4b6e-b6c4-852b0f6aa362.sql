INSERT INTO public.admin_premium_settings (setting_key, setting_value)
VALUES
  ('free_message_limit', '5'),
  ('free_post_limit', '2'),
  ('free_contact_limit', '5')
ON CONFLICT (setting_key) DO NOTHING;