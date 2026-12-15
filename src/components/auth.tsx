import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  reload,
} from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "../firebase";

type AuthProps = {
  onGuest: () => void;
};

function Auth({ onGuest }: AuthProps) {
  const [verificationSent, setVerificationSent] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      let userCredential;

      if (isRegistering) {
        userCredential = await createUserWithEmailAndPassword(
          auth,
          email,
          password
        );

        await sendEmailVerification(userCredential.user);

        setVerificationSent(true);
        setError("");
        return; 
      } else {
        userCredential = await signInWithEmailAndPassword(
          auth,
          email,
          password
        );

        await reload(userCredential.user);

        if (!userCredential.user.emailVerified) {
          setError("Please verify your email before logging in.");
          return;
        }
      }

      const userData: {
        email: string;
        createdAt?: ReturnType<typeof serverTimestamp>;
      } = {
        email: userCredential.user.email || email,
      };

      await setDoc(
        doc(db, "users", userCredential.user.uid),
        userData,
        { merge: true }
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Something went wrong.";

      setError(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>BlitzLang</h1>
        <p className="auth-subtitle">
          {isRegistering
            ? "Create an account to save your progress."
            : "Welcome back! Ready to keep learning?"}
        </p>

        {verificationSent ? (
          <div className="verification-message">
            <h3>Check your email!</h3>
            <p>
              We've sent a verification link to {email}.
              Check your inbox and spam folder.
            </p>

            <button
              type="button"
              className="auth-submit"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                setError("");

                try {
                  if (!auth.currentUser) return;

                  await reload(auth.currentUser);

                  if (auth.currentUser.emailVerified) {
                    setVerificationSent(false);
                    setIsRegistering(false);
                    setPassword("");
                    await auth.signOut();
                    setError("Email verified! You can now log in.");
                  } else {
                    setError("Your email hasn't been verified yet.");
                  }
                } catch {
                  setError("Unable to check verification. Please try again.");
                } finally {
                  setLoading(false);
                }
              }}
            >
              {loading ? "Checking..." : "I've verified my email"}
            </button>

            {error && <p className="auth-error">{error}</p>}
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              required
            />

            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              minLength={6}
              required
            />

            {error && <p className="auth-error">{error}</p>}

            <button className="auth-submit" type="submit" disabled={loading}>
              {loading
                ? "Please wait..."
                : isRegistering
                  ? "Create Account"
                  : "Log In"}
            </button>
          </form>
        )}

        <p className="auth-switch">
          {isRegistering
            ? "Already have an account?"
            : "Don't have an account?"}{" "}
          <button
            type="button"
            onClick={() => {
              setIsRegistering(!isRegistering);
              setError("");
            }}
          >
            {isRegistering ? "Log In" : "Sign Up"}
          </button>
        </p>

        <div className="auth-divider">
          <span>OR</span>
        </div>

        <button className="guest-button" onClick={onGuest}>
          Continue as Guest
        </button>
      </div>
    </div>
  );
}

export default Auth;
