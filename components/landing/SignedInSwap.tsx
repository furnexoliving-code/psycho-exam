"use client";

import { useEffect, useState, type ReactNode } from "react";

/** The cookie the sign-in keeps in the browser, whole or cut into numbered parts. */
const SESSION_COOKIE = /(?:^|;\s*)sb-[^=;]+-auth-token(?:\.\d+)?=/;

/**
 * Shows one thing to a visitor and another to someone who is signed in.
 *
 * The public pages are built once and served to everyone, so the server
 * cannot know who is reading. The browser can: the sign-in leaves a cookie
 * there. Only its presence is looked at, nothing is read out of it and
 * nothing is sent anywhere; the pages behind the link check the account
 * themselves, so a cookie gone stale only leads to the login page.
 */
export function SignedInSwap({ visitor, signedIn }: { visitor: ReactNode; signedIn: ReactNode }) {
  const [known, setKnown] = useState(false);
  useEffect(() => {
    setKnown(SESSION_COOKIE.test(document.cookie));
  }, []);
  return <>{known ? signedIn : visitor}</>;
}
