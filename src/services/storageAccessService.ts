
import { auth } from "./firebase";

const API_BASE_URL = (
  import.meta.env.VITE_AI_API_URL ||
  "http://127.0.0.1:5001"
).replace(/\/+$/, "").replace(/\/api$/, "");

export async function ensureStorageAccess():
  Promise<string> {

  const user = auth.currentUser;

  if (!user) {
    throw new Error(
      "Please sign in to access document storage."
    );
  }

  const tokenResult =
    await user.getIdTokenResult();

  // ALREADY HAS STORAGE ACCESS

  if (
    tokenResult.claims.role === "authenticated"
  ) {
    return tokenResult.token;
  }

  // REQUEST STORAGE ACCESS FROM BACKEND

  const response = await fetch(
    `${API_BASE_URL}/api/auth/storage-access`,
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",

        Authorization:
          `Bearer ${tokenResult.token}`,
      },

      signal: AbortSignal.timeout(30000),
    }
  );

  const data = await response.json();

  if (!response.ok || !data.success) {

    throw new Error(
      data.error ||
      "Unable to configure storage access."
    );
  }

  if (auth.currentUser?.uid !== user.uid) {

    throw new Error(
      "Your account has changed."
    );
  }

  // FORCE REFRESH FIREBASE ID TOKEN

  const refreshedToken =
    await user.getIdTokenResult(true);

  if (
    refreshedToken.claims.role !== "authenticated"
  ) {

    throw new Error(
      "Document storage permission is not available."
    );
  }

  if (auth.currentUser?.uid !== user.uid) {
    throw new Error(
      "Your account has changed."
    );
  }

  return refreshedToken.token;
}
