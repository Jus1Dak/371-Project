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
  initialSet?: NewFlashcardSet;
}


function parseFlashcardFile(content: string): Flashcard[] {
  const lines = content
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.startsWith("#"));

  return lines
    .map((line) => {
      const separator = line.includes("\t") ? "\t" : ",";

      const parts = line.split(separator);

      return {
        term: parts[0]?.trim().replace(/^"|"$/g, "") || "",
        definition: parts[1]?.trim().replace(/^"|"$/g, "") || "",
      };
    })
    .filter((card) => card.term && card.definition);
}


function CreateSetModal({
  onClose,
  onSave,
  initialSet,
}: CreateSetModalProps) {
  const [title, setTitle] = useState(initialSet?.title || "");
  const [importError, setImportError] = useState("");
  const [importSuccess, setImportSuccess] = useState("");
  const [description, setDescription] = useState(
    initialSet?.description || ""
  );

  const [cards, setCards] = useState<Flashcard[]>(
    initialSet?.cards || [{ term: "", definition: "" }]
  );

  const isEditing = !!initialSet;

  function addCard() {
    setCards([...cards, { term: "", definition: "" }]);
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

  function handleFileImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedExtensions = [".csv", ".txt", ".tsv"];
    const extension = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();

    if (!allowedExtensions.includes(extension)) {
      setImportError("Please upload a CSV, TXT, or TSV file.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const content = reader.result;

      if (typeof content !== "string") {
        setImportError("Unable to read this file.");
        return;
      }

      const importedCards = parseFlashcardFile(content);

      if (importedCards.length === 0) {
        setImportError("No valid flashcards found. Check your file format.");
        return;
      }

      setCards(importedCards);
      setImportError("");
      setImportSuccess(`Successfully imported ${importedCards.length} flashcards.`);
    };

    reader.onerror = () => {
      setImportError("Something went wrong while reading the file.");
    };

    reader.readAsText(file);
    event.target.value = "";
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
            <h2>{isEditing ? "Edit Flashcard Set" : "Create Flashcard Set"}</h2>
            <p>
              {isEditing
                ? "Update your flashcard set."
                : "Add a title and start building your flashcards."}
            </p>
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

          <div className="import-section">
          <label htmlFor="flashcard-file">Import Existing Flashcards</label>

          <input
            id="flashcard-file"
            type="file"
            accept=".csv,.txt,.tsv"
            onChange={handleFileImport}
          />

          <p>Upload a CSV, TSV, or TXT file containing terms and definitions.</p>

          {importError && <p className="import-error">{importError}</p>}
          {importSuccess && <p className="import-success">{importSuccess}</p>}
        </div>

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
              {isEditing ? "Save Changes" : "Create Set"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateSetModal;
