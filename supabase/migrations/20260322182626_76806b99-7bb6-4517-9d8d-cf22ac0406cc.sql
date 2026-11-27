CREATE POLICY "Admins can delete ai conversations" ON public.ai_chat_conversations FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update ai conversations" ON public.ai_chat_conversations FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));