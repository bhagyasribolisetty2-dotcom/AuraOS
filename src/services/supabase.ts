
import { createClient } from "@supabase/supabase-js";

import { auth } from "./firebase";

import {
  ensureStorageAccess,
} from "./storageAccessService";

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL;

const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {

  throw new Error(
    "Supabase environment variables are missing."
  );
}

export const supabase = createClient(
  supabaseUrl,
  supabaseKey,
  {
    accessToken: async () => {

      const user = auth.currentUser;

      if (!user) {
        return null;
      }

      return await ensureStorageAccess();
    },
  }
);

export const DOCUMENT_BUCKET =
  "auraos-documents";
