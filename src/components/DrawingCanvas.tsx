
import { useEffect, useRef, useState } from "react";

interface DrawingCanvasProps {
  onClear?: () => void;
}

function DrawingCanvas({ onClear }: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [tool, setTool] = useState<"pen" | "eraser">("pen");
  const [isDrawing, setIsDrawing] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const undoHistory = useRef<ImageData[]>([]);
  const redoHistory = useRef<ImageData[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) return;

    const context = canvas.getContext("2d");

    if (!context) return;

    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = 3;
    context.strokeStyle = "#00ff50";
  }, []);

  function saveState() {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");

    if (!canvas || !context) return;

    const image = context.getImageData(
      0,
      0,
      canvas.width,
      canvas.height
    );

    undoHistory.current.push(image);
    redoHistory.current = [];

    setCanUndo(true);
    setCanRedo(false);
  }

  function getPoint(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();

    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function startDrawing(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");

    if (!canvas || !context) return;

    canvas.setPointerCapture(event.pointerId);

    saveState();

    const point = getPoint(event);
    if (!point) return;

    lastPoint.current = point;
    setIsDrawing(true);

    context.beginPath();
    context.moveTo(point.x, point.y);
  }

  function draw(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!isDrawing) return;

    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");

    if (!canvas || !context || !lastPoint.current) return;

    const point = getPoint(event);
    if (!point) return;

    context.globalCompositeOperation =
      tool === "eraser" ? "destination-out" : "source-over";

    context.strokeStyle = "#00ff50";
    context.lineWidth = tool === "eraser" ? 22 : 3;

    context.lineTo(point.x, point.y);
    context.stroke();

    lastPoint.current = point;
  }

  function stopDrawing() {
    setIsDrawing(false);
    lastPoint.current = null;
  }

  function undo() {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");

    if (!canvas || !context || undoHistory.current.length === 0) return;

    const currentImage = context.getImageData(
      0,
      0,
      canvas.width,
      canvas.height
    );

    redoHistory.current.push(currentImage);

    const previousImage = undoHistory.current.pop();

    if (previousImage) {
      context.putImageData(previousImage, 0, 0);
    }

    setCanUndo(undoHistory.current.length > 0);
    setCanRedo(true);
  }

  function redo() {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");

    if (!canvas || !context || redoHistory.current.length === 0) return;

    const currentImage = context.getImageData(
      0,
      0,
      canvas.width,
      canvas.height
    );

    undoHistory.current.push(currentImage);

    const nextImage = redoHistory.current.pop();

    if (nextImage) {
      context.putImageData(nextImage, 0, 0);
    }

    setCanUndo(true);
    setCanRedo(redoHistory.current.length > 0);
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");

    if (!canvas || !context) return;

    saveState();

    context.clearRect(0, 0, canvas.width, canvas.height);

    onClear?.();
  }

  return (
    <div className="drawing-canvas-container">
      <div className="drawing-toolbar">
        <button
          type="button"
          className={tool === "pen" ? "active-tool" : ""}
          onClick={() => setTool("pen")}
        >
          Pen
        </button>

        <button
          type="button"
          className={tool === "eraser" ? "active-tool" : ""}
          onClick={() => setTool("eraser")}
        >
          Eraser
        </button>

        <button type="button" onClick={undo} disabled={!canUndo}>
          Undo
        </button>

        <button type="button" onClick={redo} disabled={!canRedo}>
          Redo
        </button>

        <button type="button" onClick={clearCanvas}>
          Clear
        </button>
      </div>

      <canvas
        ref={canvasRef}
        width={900}
        height={400}
        className="drawing-canvas"
        onPointerDown={startDrawing}
        onPointerMove={draw}
        onPointerUp={stopDrawing}
        onPointerCancel={stopDrawing}
        onPointerLeave={stopDrawing}
      />
    </div>
  );
}

export default DrawingCanvas;
