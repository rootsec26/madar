-- Migration: Add attachments column (safe for existing databases)
ALTER TABLE todos ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb;

-- Create Supabase Storage bucket for task attachments
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'task-attachments',
  'task-attachments',
  true,
  10485760,
  ARRAY['application/pdf','text/plain','text/markdown','text/html','text/css','text/javascript','application/json','image/png','image/jpeg','image/gif','image/svg+xml','application/javascript','text/typescript','text/x-python','text/x-java','text/x-c','text/x-c++','application/x-typescript','application/javascript']
)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload files
CREATE POLICY "Users can upload attachments"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'task-attachments');

-- Allow public read access to attachments
CREATE POLICY "Public read access for attachments"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'task-attachments');

-- Allow users to delete their own attachments
CREATE POLICY "Users can delete own attachments"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'task-attachments');
