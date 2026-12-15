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
import { useNavigate, useLocation } from "react-router-dom";
import "./App.css";
import "./pages.css";


type UserFlashcardSet = NewFlashcardSet & {
    id: string;
    isPublic: boolean;
  };

function App() {
  const navigate = useNavigate();
  const location = useLocation();

  const [user, setUser] = useState<User | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingSet, setEditingSet] = useState<UserFlashcardSet | null>(null);

  const [createdSets, setCreatedSets] = useState<UserFlashcardSet[]>([]);

  const [communitySets, setCommunitySets] = useState<
    (NewFlashcardSet & { id: string; ownerId: string; isPublic: boolean })[]
  >([]);

  const [searchTerm, setSearchTerm] = useState("");

  const [recentSets, setRecentSets] = useState<
    (NewFlashcardSet & { id: string })[]
  >([]);

  const [actionError, setActionError] = useState("");
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);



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

  // Open a flashcard set
  function openStudySet(set: NewFlashcardSet & { id: string }) {
    const storageKey = `blitzlang-recent-${user ? user.uid : "guest"}`;

    const updatedRecentSets = [
      set,
      ...recentSets.filter((recentSet) => recentSet.id !== set.id),
    ].slice(0, 4);

    setRecentSets(updatedRecentSets);

    localStorage.setItem(storageKey, JSON.stringify(updatedRecentSets));

    navigate(`/study/${set.id}`);
  }

  // Log out or exit guest mode
  async function handleLogout() {
    if (user) {
      await signOut(auth);
    }

    setIsGuest(false);
    navigate("/");
  }

  // Create a flashcard set
  async function handleCreateSet(newSet: NewFlashcardSet) {
    console.log("Creating flashcard set:", newSet);
    setActionError("");

    try {
      if (user) {
        console.log("Saving to Firestore for user:", user.uid);
        console.log("Firestore configuration:", {
          projectId: db.app.options.projectId,
          hasApiKey: Boolean(db.app.options.apiKey),
          appName: db.app.name,
        });

        const savePromise = addDoc(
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

        console.log("Firestore write started");

        const documentRef = await Promise.race([
          savePromise,
          new Promise<never>((_, reject) =>
            setTimeout(
              () => reject(new Error("Firestore write timed out after 10 seconds")),
              10000
            )
          ),
        ]);

        console.log("Firestore write completed:", documentRef.id);

        console.log("Flashcard set saved:", documentRef.id);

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
      console.error("Error saving flashcard set:", error);
      setActionError(
        error instanceof Error ? error.message : "Unable to save your flashcard set."
      );
    }
  }

    // Update an existing flashcard set
  async function handleUpdateSet(updatedSet: NewFlashcardSet) {
    setActionError("");
    if (!editingSet) return;

    try {
      if (user) {
        await updateDoc(doc(db, "flashcardSets", editingSet.id), {
          title: updatedSet.title,
          description: updatedSet.description,
          cards: updatedSet.cards,
          updatedAt: serverTimestamp(),
        });
      }

      setCreatedSets((previousSets) =>
        previousSets.map((set) =>
          set.id === editingSet.id
            ? { ...set, ...updatedSet }
            : set
        )
      );

      setCommunitySets((previousSets) =>
        previousSets.map((set) =>
          set.id === editingSet.id
            ? { ...set, ...updatedSet }
            : set
        )
      );

      setRecentSets((previousSets) =>
        previousSets.map((set) =>
          set.id === editingSet.id
            ? { ...set, ...updatedSet }
            : set
        )
      );

      const storageKey = `blitzlang-recent-${user ? user.uid : "guest"}`;

      const updatedRecentSets = recentSets.map((set) =>
        set.id === editingSet.id
          ? { ...set, ...updatedSet }
          : set
      );

      localStorage.setItem(storageKey, JSON.stringify(updatedRecentSets));

      setEditingSet(null);
      setShowCreateModal(false);
    } catch (error) {
      console.error("Error updating flashcard set:", error);
      setActionError("Unable to update your flashcard set. Please try again.");
    }
  }

  // Publish or unpublish a flashcard set
  async function togglePublish(setId: string, currentlyPublic: boolean) {
    if (!user) return;

    setActionError("");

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
            { ...publishedSet, ownerId: user.uid, isPublic: true },
          ]);
        }
      } else {
        setCommunitySets((previousSets) =>
          previousSets.filter((set) => set.id !== setId)
        );
      }
    } catch (error) {
      console.error("Error updating publication status:", error);
      setActionError("Unable to update your set. Please try again.");
    }
  }

  // Delete a flashcard set
  const handleDeleteSet = async (setId: string) => {
    setActionError("");

    try {
      if (user) {
        await deleteDoc(doc(db, "flashcardSets", setId));
      }

      setCreatedSets((previousSets) =>
        previousSets.filter((set) => set.id !== setId)
      );

      setCommunitySets((previousSets) =>
        previousSets.filter((set) => set.id !== setId)
      );

      setRecentSets((previousSets) =>
        previousSets.filter((set) => set.id !== setId)
      );

      const storageKey = `blitzlang-recent-${user ? user.uid : "guest"}`;

      const updatedRecentSets = recentSets.filter(
        (set) => set.id !== setId
      );

      localStorage.setItem(storageKey, JSON.stringify(updatedRecentSets));

      setConfirmingDeleteId(null);
    } catch (error) {
      console.error("Error deleting set:", error);
      setActionError("Could not delete the set. Please try again.");
    }
  };

  
  // Loading screen
  if (checkingAuth) {
    return <div className="auth-page">Loading BlitzLang...</div>;
  }

  // Login screen
  if ((!user || !user.emailVerified) && !isGuest) {
    return <Auth onGuest={() => setIsGuest(true)} />;
  }

  // Find the set requested by the URL
  const studySetId = location.pathname.startsWith("/study/")
    ? location.pathname.split("/")[2]
    : null;

  if (studySetId) {
    const studySet = [...createdSets, ...communitySets].find(
      (set) => set.id === studySetId
    );

    if (!studySet) {
      return <div className="auth-page">Loading flashcard set...</div>;
    }

    return (
      <StudyPage
        set={studySet}
        onBack={() => navigate(-1)}
      />
    );
  }

  // My Sets page
  if (location.pathname === "/my-sets") {
    return (
      <div className="my-sets-page">
        <div className="my-sets-topbar">
          <button
            className="secondary-action-button"
            onClick={() => {
              setConfirmingDeleteId(null);
              navigate("/");
            }}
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
            onClick={() => {
              setEditingSet(null);
              setShowCreateModal(true);
            }}
          >
            + Create Set
          </button>
        </header>
        {actionError && (
          <p className="action-error">{actionError}</p>
        )}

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
                    <span
                      className={`set-visibility ${
                        set.isPublic ? "is-public" : "is-private"
                      }`}
                    >
                      {set.isPublic ? "Public" : "Private"}
                    </span>
                  </div>

                  <p className="my-set-description">
                    {set.description || "No description provided."}
                  </p>

                  <span className="my-set-count">
                    {set.cards.length}{" "}
                    {set.cards.length === 1 ? "card" : "cards"}
                  </span>
                </div>

                <div className="my-set-actions">
                  <button
                    className="primary-action-button"
                    onClick={() => openStudySet(set)}
                  >
                    Study Set
                  </button>

                  <button
                    className="secondary-action-button"
                    onClick={() => {
                      setEditingSet(set);
                      setShowCreateModal(true);
                    }}
                  >
                    Edit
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
                    onClick={() => {
                      if (confirmingDeleteId === set.id) {
                        handleDeleteSet(set.id);
                      } else {
                        setConfirmingDeleteId(set.id);
                      }
                    }}
                  >
                    {confirmingDeleteId === set.id ? "Confirm Delete?" : "Delete"}
                  </button>
                </div>
              </article>
            ))
          )}
        </section>

        {showCreateModal && (
          <CreateSetModal
            key={editingSet?.id ?? "new"}
            initialSet={editingSet ?? undefined}
            onClose={() => {
              setShowCreateModal(false);
              setEditingSet(null);
            }}
            onSave={editingSet ? handleUpdateSet : handleCreateSet}
          />
        )}
      </div>
    );
  }

  // Explore Sets page
  if (location.pathname === "/explore") {
    const filteredCommunitySets = communitySets.filter(
      (set) =>
        set.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        set.description.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
      <div className="community-page">
        <header className="community-header">
          <button
            className="secondary-action-button"
            onClick={() => navigate("/")}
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
  if (location.pathname !== "/") {
    return <div className="auth-page">Page not found.</div>;
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <h2>BlitzLang</h2>

        <nav>
          <a className="active" href="/">Home</a>

          <a href="/my-sets" onClick={(event) => {
            event.preventDefault();
            navigate("/my-sets");
          }}>
            My Sets
          </a>

          <a href="#match">Match Game</a>
          <a href="#tests">Practice Tests</a>

          <a href="/explore" onClick={(event) => {
            event.preventDefault();
            navigate("/explore");
          }}>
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
          <span className="profile">{user ? user.email : "Guest"}</span>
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
            onClick={() => navigate("/my-sets")}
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
            onClick={() => navigate("/explore")}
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
    </div>
  );
}

export default App;