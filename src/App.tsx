
import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { auth } from "./firebase";
import Auth from "./components/auth";
import "./App.css";
import CreateSetModal, {
  type NewFlashcardSet,
} from "./components/CreateSetModal";

const sets = [
  { id: 1, title: "Japanese Vocabulary", cards: 25 },
  { id: 2, title: "Genki Lesson 1", cards: 18 },
];

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setCheckingAuth(false);
    });

    return unsubscribe;
  }, []);

  const [showCreateModal, setShowCreateModal] = useState(false);

  const [createdSets, setCreatedSets] = useState<
    { id: number; title: string; cards: number }[]
  >([]);

  async function handleLogout() {
    if (user) {
      await signOut(auth);
    }

    setIsGuest(false);
  }

  function handleCreateSet(newSet: NewFlashcardSet) {
    const createdSet = {
      id: Date.now(),
      title: newSet.title,
      cards: newSet.cards.length,
    };

    setCreatedSets([...createdSets, createdSet]);
    setShowCreateModal(false);
  }

  if (checkingAuth) {
    return <div className="auth-page">Loading BlitzLang...</div>;
  }

  if (!user && !isGuest) {
    return <Auth onGuest={() => setIsGuest(true)} />;
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <h2>BlitzLang</h2>

        <nav>
          <a className="active" href="#home">Home</a>
          <a href="#sets">My Sets</a>
          <a href="#match">Match Game</a>
          <a href="#tests">Practice Tests</a>
          <a href="#explore">Explore Sets</a>
        </nav>

        <button className="logout" onClick={handleLogout}>
          {user ? "Log Out" : "Exit Guest Mode"}
        </button>
      </aside>

      <main className="main" id="home">
        <header className="topbar">
          <span>Language Learning</span>

          <span className="profile">
            {user ? user.email : "Guest"}
          </span>
        </header>

        <section className="welcome">
          <h1>
            Welcome to <span>BlitzLang!</span>
          </h1>

          <p>
            Study flashcards, practice your vocabulary, and
            improve your language skills. Start learning at
            your own pace.
          </p>
        </section>

        <section className="quick-actions">
          <a href="#sets" className="action-card">
            <h3>My Sets</h3>
            <p>Create and manage your flashcard sets.</p>
          </a>

          <a href="#match" className="action-card">
            <h3>Match Game</h3>
            <p>Match terms and definitions to test your memory.</p>
          </a>

          <a href="#tests" className="action-card">
            <h3>Practice Tests</h3>
            <p>Test your knowledge with custom quizzes.</p>
          </a>

          <a href="#explore" className="action-card">
            <h3>Explore Sets</h3>
            <p>Discover flashcard sets created by other users.</p>
          </a>
        </section>

        <section className="sets-section" id="sets">
          <div className="section-heading">
            <h2>Your Flashcard Sets</h2>

            <button onClick={() => setShowCreateModal(true)}>
              + Create Set
            </button>
          </div>

          <div className="set-list">
            {[...sets, ...createdSets].map((set) => (
              <a
                className="set-card"
                href={`#set-${set.id}`}
                key={set.id}
              >
                <h3>{set.title}</h3>
                <span>{set.cards} cards</span>
                <span className="arrow">›</span>
              </a>
            ))}
          </div>
        </section>
      </main>

        {showCreateModal && (
          <CreateSetModal
            onClose={() => setShowCreateModal(false)}
            onSave={handleCreateSet}
          />
        )}

    </div>
  );
}

export default App;