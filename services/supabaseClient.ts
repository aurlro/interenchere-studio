
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://pgttwgozduwvjqblvpka.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBndHR3Z296ZHV3dmpxYmx2cGthIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE3MzAyMzIsImV4cCI6MjA3NzMwNjIzMn0.f1UrkclPO3bC2Lx9nj1RgPOC92W3ZQipJYLFwM-Mk6M';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);