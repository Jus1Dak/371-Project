import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { auth, db } from "./firebase";
import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  serverTimestamp,
  updateDoc,
  doc,
  deleteDoc,
} from "firebase/firestore";

import Auth from "./components/auth";
import CreateSetModal, {
  type NewFlashcardSet,
} from "./components/CreateSetModal";
import StudyPage from "./components/StudyPage";

import "./App.css";
import "./pages.css";


type UserFlashcardSet = NewFlashcardSet & {
    id: string;
    isPublic: boolean;
  };

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [showCreateModal, setShowCreateModal] = useState(false);

  const [createdSets, setCreatedSets] = useState<UserFlashcardSet[]>([]);

  const [communitySets, setCommunitySets] = useState<
    (NewFlashcardSet & { id: string; ownerId: string; isPublic: boolean })[]
  >([]);

  const [searchTerm, setSearchTerm] = useState("");

  const [currentPage, setCurrentPage] = useState<
    "home" | "community" | "mysets"
  >("home");

  const [selectedSet, setSelectedSet] = useState<
    (NewFlashcardSet & { id: string }) | null
  >(null);

  const [recentSets, setRecentSets] = useState<
    (NewFlashcardSet & { id: string })[]
  >([]);



  // Check Firebase authentication
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);

      if (currentUser) {
        const savedRecentSets = localStorage.getItem(
          `blitzlang-recent-${currentUser.uid}`
        );

        setRecentSets(savedRecentSets ? JSON.parse(savedRecentSets) : []);
      } else {
        setRecentSets([]);
      }

      setCheckingAuth(false);
    });

    return unsubscribe;
  }, []);

  // Load flashcard sets from Firestore
  useEffect(() => {
    if (!user) {
      setCreatedSets([]);
      return;
    }

    const currentUser = user;

    async function loadSets() {
      try {
        const setsQuery = query(
          collection(db, "flashcardSets"),
          where("ownerId", "==", currentUser.uid)
        );

        const querySnapshot = await getDocs(setsQuery);

        const userSets = querySnapshot.docs.map((document) => {
          const data = document.data();

          return {
            id: document.id,
            title: data.title,
            description: data.description,
            cards: data.cards,
            isPublic: data.isPublic ?? false,
          };
        });

        setCreatedSets(userSets);
      } catch (error) {
        console.error("Error loading flashcard sets:", error);
      }
    }

    loadSets();
  }, [user]);

    // Load public Community Sets from Firestore
  useEffect(() => {
    async function loadCommunitySets() {
      try {
        const setsQuery = query(
          collection(db, "flashcardSets"),
          where("isPublic", "==", true)
        );

        const querySnapshot = await getDocs(setsQuery);

        const publicSets = querySnapshot.docs.map((document) => {
          const data = document.data();

          return {
            id: document.id,
            title: data.title,
            description: data.description,
            cards: data.cards,
            ownerId: data.ownerId,
            isPublic: data.isPublic,
          };
        });

        setCommunitySets(publicSets);
      } catch (error) {
        console.error("Error loading Community Sets:", error);
      }
    }

    loadCommunitySets();
  }, []);

  // Handle Chrome Back and Forward buttons
  useEffect(() => {
    function handlePopState(event: PopStateEvent) {
      if (event.state?.studyMode && event.state.setId) {
        const matchingSet = [...createdSets, ...communitySets].find(
          (set) => set.id === event.state.setId
        );

        setSelectedSet(matchingSet ?? null);
      } else {
        setSelectedSet(null);
      }
    }

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [createdSets, communitySets]);

  // Open a flashcard set
  function openStudySet(set: NewFlashcardSet & { id: string }) {
    const storageKey = `blitzlang-recent-${user ? user.uid : "guest"}`;

    const updatedRecentSets = [
      set,
      ...recentSets.filter((recentSet) => recentSet.id !== set.id),
    ].slice(0, 4);

    setRecentSets(updatedRecentSets);

    localStorage.setItem(
      storageKey,
      JSON.stringify(updatedRecentSets)
    );

    window.history.pushState(
      { studyMode: true, setId: set.id },
      "",
      `#study-${set.id}`
    );

    setSelectedSet(set);
  }

  // Log out or exit guest mode
  async function handleLogout() {
    if (user) {
      await signOut(auth);
    }

    setIsGuest(false);
    setSelectedSet(null);
  }

  // Create a flashcard set
  async function handleCreateSet(newSet: NewFlashcardSet) {
    try {
      if (user) {
        const documentRef = await addDoc(
          collection(db, "flashcardSets"),
          {
            title: newSet.title,
            description: newSet.description,
            cards: newSet.cards,
            ownerId: user.uid,
            isPublic: false,
            createdAt: serverTimestamp(),
          }
        );

        setCreatedSets((previousSets) => [
          ...previousSets,
          {
            id: documentRef.id,
            ...newSet,
            isPublic: false,
          },
        ]);
        } else {
          const guestSet = {
            id: Date.now().toString(),
            ...newSet,
            isPublic: false,
          };

          setCreatedSets((previousSets) => [
            ...previousSets,
            guestSet,
          ]);
        }

      setShowCreateModal(false);
    } catch (error) {
      console.error("Error creating flashcard set:", error);
      alert("Unable to save your flashcard set. Please try again.");
    }
  }

  // Publish or unpublish a flashcard set
  async function togglePublish(setId: string, currentlyPublic: boolean) {
    if (!user) {
      alert("You must have an account to publish sets.");
      return;
    }

    try {
      const newPublicStatus = !currentlyPublic;

      await updateDoc(doc(db, "flashcardSets", setId), {
        isPublic: newPublicStatus,
      });

      setCreatedSets((previousSets) =>
        previousSets.map((set) =>
          set.id === setId
            ? { ...set, isPublic: newPublicStatus }
            : set
        )
      );

      if (newPublicStatus) {
        const publishedSet = createdSets.find((set) => set.id === setId);

        if (publishedSet) {
          setCommunitySets((previousSets) => [
            ...previousSets.filter((set) => set.id !== setId),
            {
              ...publishedSet,
              ownerId: user.uid,
              isPublic: true,
            },
          ]);
        }

        alert("Your set is now public!");
      } else {
        setCommunitySets((previousSets) =>
          previousSets.filter((set) => set.id !== setId)
        );

        alert("Your set is now private.");
      }
    } catch (error) {
      console.error("Error updating publication status:", error);
      alert("Unable to update your set. Please try again.");
    }
  }

  const handleDeleteSet = async (setId: string) => {
  const confirmDelete = window.confirm(
    "Are you sure you want to delete this set? This cannot be undone."
  );

    if (!confirmDelete) return;

    try {
      await deleteDoc(doc(db, "flashcardSets", setId));

      setCreatedSets((prev) => prev.filter((set) => set.id !== setId));

      setCommunitySets((prev) => prev.filter((set) => set.id !== setId));

      setRecentSets((prev) => prev.filter((set) => set.id !== setId));

      alert("Set deleted successfully.");
    } catch (error) {
      console.error("Error deleting set:", error);
      alert("Could not delete the set. Please try again.");
    }
  };


  // Loading screen
  if (checkingAuth) {
    return <div className="auth-page">Loading BlitzLang...</div>;
  }

  // Login screen
  if (!user && !isGuest) {
    return <Auth onGuest={() => setIsGuest(true)} />;
  }

  // Standalone Study Mode
  if (selectedSet) {
    return (
      <StudyPage
        set={selectedSet}
        onBack={() => window.history.back()}
      />
    );
  }

  if (currentPage === "mysets") {
    return (
      <div className="my-sets-page">
        <div className="my-sets-topbar">
          <button
            className="secondary-action-button"
            onClick={() => setCurrentPage("home")}
          >
            <span aria-hidden="true">←</span> Back to Home
          </button>
        </div>

        <header className="my-sets-header">
          <div>
            <p className="page-eyebrow">YOUR LIBRARY</p>
            <h1>My Sets</h1>
            <p className="page-description">
              Create, manage, and study your flashcard sets.
            </p>
          </div>
          <button
            className="primary-action-button"
            onClick={() => setShowCreateModal(true)}
          >
            + Create Set
          </button>
        </header>

        <section className="my-sets-grid">
          {createdSets.length === 0 ? (
            <div className="my-sets-empty">
              <h3>No flashcard sets yet</h3>
              <p>Create your first set to start building your library.</p>
              <button
                className="primary-action-button"
                onClick={() => setShowCreateModal(true)}
              >
                + Create Set
              </button>
            </div>
          ) : (
            createdSets.map((set) => (
              <article className="my-set-card" key={set.id}>
                <div className="my-set-card-content">
                  <div className="my-set-card-heading">
                    <h3>{set.title}</h3>
                    <span className={`set-visibility ${set.isPublic ? "is-public" : "is-private"}`}>
                      {set.isPublic ? "Public" : "Private"}
                    </span>
                  </div>
                  <p className="my-set-description">
                    {set.description || "No description provided."}
                  </p>
                  <span className="my-set-count">
                    {set.cards.length} {set.cards.length === 1 ? "card" : "cards"}
                  </span>
                </div>

                <div className="my-set-actions">
                  <button
                    className="primary-action-button"
                    onClick={() => openStudySet(set)}
                  >
                    Study Set
                  </button>
                  {user && (
                    <button
                      className="secondary-action-button"
                      onClick={() => togglePublish(set.id, set.isPublic)}
                    >
                      {set.isPublic ? "Make Private" : "Publish"}
                    </button>
                  )}
                  <button
                    className="delete-set-button"
                    onClick={() => handleDeleteSet(set.id)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))
          )}
        </section>

        {showCreateModal && (
          <CreateSetModal
            onClose={() => setShowCreateModal(false)}
            onSave={handleCreateSet}
          />
        )}
      </div>
    );
  }

  const filteredCommunitySets = communitySets.filter((set) =>
    set.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    set.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Standalone Community Sets page
  if (currentPage === "community") {
    return (
      <div className="community-page">
        <header className="community-header">
          <button
            className="secondary-action-button"
            onClick={() => setCurrentPage("home")}
          >
            Back to Home
          </button>

          <h1>Explore Sets</h1>
          <p>Discover flashcard sets shared by other users.</p>

          <input
            className="community-search"
            type="text"
            placeholder="Search flashcard sets..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
        </header>

        <section className="community-list">
          {filteredCommunitySets.length === 0 ? (
            <p>No sets found. Try another search.</p>
          ) : (
            filteredCommunitySets.map((set) => (
              <button
                className="community-card"
                key={set.id}
                onClick={() => openStudySet(set)}
              >
                <h3>{set.title}</h3>
                <p>{set.description}</p>
                <span>{set.cards.length} cards</span>
              </button>
            ))
          )}
        </section>
      </div>
    );
  }

  // Main dashboard
  return (
    <div className="app">
      <aside className="sidebar">
        <h2>BlitzLang</h2>

        <nav>
          <a className="active" href="#home">Home</a>
          <a
            href="#sets"
            onClick={(event) => {
              event.preventDefault();
              setCurrentPage("mysets");
            }}
          >
            My Sets
          </a>
          <a href="#match">Match Game</a>
          <a href="#tests">Practice Tests</a>
          <a
          href="#explore"
          onClick={(event) => {
            event.preventDefault();
            setCurrentPage("community");
          }}
        >
          Explore Sets
        </a>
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
          <button
            className="action-card"
            onClick={() => setCurrentPage("mysets")}
          >
            <h3>My Sets</h3>
            <p>Create and manage your flashcard sets.</p>
          </button>
          <a href="#match" className="action-card">
            <h3>Match Game</h3>
            <p>Match terms and definitions to test your memory.</p>
          </a>

          <a href="#tests" className="action-card">
            <h3>Practice Tests</h3>
            <p>Test your knowledge with custom quizzes.</p>
          </a>

          <button
            className="action-card"
            onClick={() => setCurrentPage("community")}
          >
            <h3>Explore Sets</h3>
            <p>Discover flashcard sets created by other users.</p>
          </button>
        </section>

        <section className="sets-section">
          <div className="section-heading">
            <h2>Recently Studied</h2>
          </div>

          <div className="set-list">
            {recentSets.length === 0 ? (
              <p className="empty-message">
                You haven't studied any sets yet. Explore sets to get started!
              </p>
            ) : (
              recentSets.map((set) => (
                <button
                  className="set-card"
                  key={set.id}
                  onClick={() => openStudySet(set)}
                >
                  <h3>{set.title}</h3>
                  <span>{set.cards.length} cards</span>
                  <span className="arrow">›</span>
                </button>
              ))
            )}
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