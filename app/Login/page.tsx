import { redirect } from "next/navigation";

// Sign-in lives at the home route; old /Login bookmarks land there.
export default function LoginRedirect() {
  redirect("/");
}
