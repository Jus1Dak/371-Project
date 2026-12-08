import { useState, type FormEvent } from "react";

export interface Flashcard {
  term: string;
  definition: string;
}

export interface NewFlashcardSet {
  title: string;
  description: string;
  cards: Flashcard[];
}

interface CreateSetModalProps {
  onClose: () => void;
  onSave: (newSet: NewFlashcardSet) => void;
}

function CreateSetModal({ onClose, onSave }: CreateSetModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const [cards, setCards] = useState<Flashcard[]>([
    { term: "", definition: "" },
  ]);

  function addCard() {
    setCards([
      ...cards,
      { term: "", definition: "" },
    ]);
  }

  function removeCard(index: number) {
    setCards(cards.filter((_, i) => i !== index));
  }

  function updateCard(
    index: number,
    field: keyof Flashcard,
    value: string
  ) {
    const updatedCards = [...cards];

    updatedCards[index] = {
      ...updatedCards[index],
      [field]: value,
    };

    setCards(updatedCards);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const completedCards = cards.filter(
      (card) => card.term.trim() && card.definition.trim()
    );

    if (!title.trim() || completedCards.length === 0) {
      return;
    }

    onSave({
      title: title.trim(),
      description: description.trim(),
      cards: completedCards,
    });
  }

  return (
    <div className="modal-overlay">
      <div className="create-set-modal">
        <div className="modal-heading">
          <div>
            <h2>Create Flashcard Set</h2>
            <p>Add a title and start building your flashcards.</p>
          </div>

          <button
            type="button"
            className="modal-close"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <label htmlFor="set-title">Set Title</label>
          <input
            id="set-title"
            type="text"
            placeholder="Example: Japanese Vocabulary"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
          />

          <label htmlFor="set-description">
            Description (Optional)
          </label>
          <textarea
            id="set-description"
            placeholder="What will you be studying?"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />

          <div className="flashcard-form-heading">
            <h3>Flashcards</h3>
            <span>{cards.length} cards</span>
          </div>

          {cards.map((card, index) => (
            <div className="flashcard-input-card" key={index}>
              <div className="flashcard-input-heading">
                <strong>Card {index + 1}</strong>

                {cards.length > 1 && (
                  <button
                    type="button"
                    className="remove-card"
                    onClick={() => removeCard(index)}
                  >
                    Remove
                  </button>
                )}
              </div>

              <label htmlFor={`term-${index}`}>Term</label>
              <input
                id={`term-${index}`}
                type="text"
                placeholder="Enter a word or question"
                value={card.term}
                onChange={(event) =>
                  updateCard(index, "term", event.target.value)
                }
              />

              <label htmlFor={`definition-${index}`}>
                Definition
              </label>
              <textarea
                id={`definition-${index}`}
                placeholder="Enter the meaning or answer"
                value={card.definition}
                onChange={(event) =>
                  updateCard(index, "definition", event.target.value)
                }
              />
            </div>
          ))}

          <button
            type="button"
            className="add-card-button"
            onClick={addCard}
          >
            + Add Another Card
          </button>

          <div className="modal-actions">
            <button
              type="button"
              className="cancel-button"
              onClick={onClose}
            >
              Cancel
            </button>

            <button type="submit" className="save-set-button">
              Create Set
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateSetModal;
