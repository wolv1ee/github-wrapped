import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    GitHub({
      // read:user = public profile + contribution data. No repo access.
      authorization: { params: { scope: "read:user" } },
    }),
  ],
  callbacks: {
    // Keep the GitHub token inside the encrypted session cookie only.
    // It is never added to the session object, so the browser can't read it.
    async jwt({ token, account, profile }) {
      if (account?.access_token) token.accessToken = account.access_token;
      if (profile && "login" in profile) token.login = profile.login as string;
      return token;
    },
  },
  // Stated in the privacy policy: change both together.
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/" },
});
