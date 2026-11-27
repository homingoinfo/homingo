INSERT INTO public.admin_premium_settings (setting_key, setting_value)
VALUES ('global_free_premium', 'true')
ON CONFLICT (setting_key) DO UPDATE
SET setting_value = EXCLUDED.setting_value,
    updated_at = now();
