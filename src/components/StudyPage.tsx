
import { useState } from "react";
import type { NewFlashcardSet } from "./CreateSetModal";
import DrawingCanvas from "./DrawingCanvas";

interface StudyPageProps {
  set: NewFlashcardSet & { id: string };
  onBack: () => void;
}

function shuffleCards(cards: NewFlashcardSet["cards"]) {
  const shuffled = [...cards];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const randomIndex = Math.floor(Math.random() * (i + 1));

    [shuffled[i], shuffled[randomIndex]] = [
      shuffled[randomIndex],
      shuffled[i],
    ];
  }

  return shuffled;
}

function StudyPage({ set, onBack }: StudyPageProps) {
  const [remainingCards, setRemainingCards] = useState(() =>
    shuffleCards(set.cards)
  );

  const [knownCount, setKnownCount] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [studyMode, setStudyMode] = useState<"flip" | "write">("flip");
  const [writeDirection, setWriteDirection] = useState<
    "definition" | "term"
  >("definition");
  const [canvasKey, setCanvasKey] = useState(0);

  const currentCard = remainingCards[0];
  const totalCards = set.cards.length;

  function markKnown() {
    setRemainingCards((cards) => cards.slice(1));
    setKnownCount((count) => count + 1);
    setShowAnswer(false);
    setCanvasKey((key) => key + 1);
  }

  function markForPractice() {
    setRemainingCards((cards) => {
      if (cards.length <= 1) {
        return cards;
      }

      return [...cards.slice(1), cards[0]];
    });

    setShowAnswer(false);
    setCanvasKey((key) => key + 1);
  }

  function restartStudy() {
    setRemainingCards(shuffleCards(set.cards));
    setKnownCount(0);
    setShowAnswer(false);
    setCanvasKey((key) => key + 1);
  }

  const progress = (knownCount / totalCards) * 100;

  return (
    <div className="study-page">
      <header className="study-header">
        <button className="back-button" onClick={onBack}>
          ← Back to My Sets
        </button>

        <h2>BlitzLang</h2>

        <span className="study-card-count">
          {remainingCards.length === 0
            ? "Complete"
            : `${knownCount} / ${totalCards} mastered`}
        </span>
      </header>

      <main className="study-content">
        {remainingCards.length === 0 ? (
          <div className="study-complete">
            <h1>Study Session Complete!</h1>

            <p>
              You successfully reviewed all {totalCards} cards.
            </p>

            <div className="study-complete-buttons">
              <button onClick={restartStudy}>Restart</button>
              <button onClick={onBack}>Back to My Sets</button>
            </div>
          </div>
        ) : (
          <>
            <h1>{set.title}</h1>

            <p className="study-description">
              {set.description ||
                "Review your flashcards and test your memory."}
            </p>

            <div className="study-progress">
              <div
                className="study-progress-fill"
                style={{ width: `${progress}%` }}
              />
            </div>

            <p className="study-remaining">
              {remainingCards.length} cards remaining
            </p>

            <div className="study-mode-toggle">
              <button
                className={studyMode === "flip" ? "active-mode" : ""}
                onClick={() => {
                  setStudyMode("flip");
                  setShowAnswer(false);
                }}
              >
                Flip Mode
              </button>

              <button
                className={studyMode === "write" ? "active-mode" : ""}
                onClick={() => {
                  setStudyMode("write");
                  setShowAnswer(false);
                }}
              >
                Write Mode
              </button>
            </div>

            <div className="write-direction-toggle">
              <button
                className={
                  writeDirection === "definition" ? "active-mode" : ""
                }
                onClick={() => {
                  setWriteDirection("definition");
                  setShowAnswer(false);
                  setCanvasKey((key) => key + 1);
                }}
              >
                Definition
              </button>

              <button
                className={writeDirection === "term" ? "active-mode" : ""}
                onClick={() => {
                  setWriteDirection("term");
                  setShowAnswer(false);
                  setCanvasKey((key) => key + 1);
                }}
              >
                Term
              </button>
            </div>

            {studyMode === "flip" ? (
              <>
                <button
                  type="button"
                  className="study-card"
                  onClick={() => setShowAnswer(!showAnswer)}
                >
                  <span>
                    {showAnswer
                      ? writeDirection === "definition"
                        ? "DEFINITION"
                        : "TERM"
                      : writeDirection === "definition"
                        ? "TERM"
                        : "DEFINITION"}
                  </span>

                  <h3>
                    {showAnswer
                      ? writeDirection === "definition"
                        ? currentCard.definition
                        : currentCard.term
                      : writeDirection === "definition"
                        ? currentCard.term
                        : currentCard.definition}
                  </h3>

                  <p>
                    Click to {showAnswer ? "hide" : "reveal"} the answer
                  </p>
                </button>

                {showAnswer && (
                  <div className="study-rating-buttons">
                    <button
                      className="practice-button"
                      onClick={markForPractice}
                    >
                      Need Practice
                    </button>

                    <button
                      className="known-button"
                      onClick={markKnown}
                    >
                      Got It
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="write-mode">
                <div className="write-prompt">
                  <span>
                    {writeDirection === "definition"
                      ? "WRITE THE DEFINITION FOR:"
                      : "WRITE THE TERM FOR:"}
                  </span>

                  <h3>
                    {writeDirection === "definition"
                      ? currentCard.term
                      : currentCard.definition}
                  </h3>
                </div>

                <DrawingCanvas key={canvasKey} />

                {!showAnswer ? (
                  <button
                    className="reveal-answer-button"
                    onClick={() => setShowAnswer(true)}
                  >
                    Reveal Answer
                  </button>
                ) : (
                  <>
                    <div className="write-answer">
                      <span>CORRECT ANSWER</span>
                      <h3>
                        {writeDirection === "definition"
                          ? currentCard.definition
                          : currentCard.term}
                      </h3>
                    </div>

                    <div className="study-rating-buttons">
                      <button
                        className="practice-button"
                        onClick={markForPractice}
                      >
                        Need Practice
                      </button>

                      <button
                        className="known-button"
                        onClick={markKnown}
                      >
                        Got It
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default StudyPage;
