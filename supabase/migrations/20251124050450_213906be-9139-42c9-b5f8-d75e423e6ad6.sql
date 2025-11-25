-- Enable Row Level Security on both tables
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Create policies to allow public access (since this is a public chatbot)
CREATE POLICY "Allow public access to conversations" ON public.conversations
  FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Allow public access to messages" ON public.messages
  FOR ALL USING (true) WITH CHECK (true);

-- Fix the function search path
CREATE OR REPLACE FUNCTION public.update_conversation_timestamp()
RETURNS TRIGGER 
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE public.conversations 
  SET updated_at = now() 
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;