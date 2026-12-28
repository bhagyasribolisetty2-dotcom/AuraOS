
import { FirebaseError } from "firebase/app";

export function getAuthError(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case "auth/invalid-email":
        return "Please enter a valid email address.";

      case "auth/invalid-credential":
      case "auth/wrong-password":
      case "auth/user-not-found":
        return "Incorrect email address or password.";

      case "auth/email-already-in-use":
        return "An account already exists with this email.";

      case "auth/weak-password":
        return "Please choose a stronger password.";

      case "auth/too-many-requests":
        return "Too many attempts. Please try again later.";

      case "auth/popup-closed-by-user":
        return "Google sign-in was cancelled.";

      case "auth/popup-blocked":
        return "Please allow popups in your browser.";

      case "auth/network-request-failed":
        return "Check your internet connection and try again.";

      case "auth/unauthorized-domain":
        return "This domain is not authorized in Firebase.";

      case "auth/operation-not-allowed":
        return "This sign-in method is not enabled.";

      case "auth/user-disabled":
        return "This account has been disabled.";

      case "permission-denied":
      case "firestore/permission-denied":
        return "Database access was denied. Check Firestore permissions.";

      default:
        return "Something went wrong. Please try again.";
    }
  }

  return "An unexpected error occurred.";
}
