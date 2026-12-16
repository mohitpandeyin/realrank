import { type PointerEvent, useEffect, useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { maxProfilePhotoBytes, profilePhotoSize } from "./photo";
import styles from "./Profile.module.css";

const center = { x: 0, y: 0 };
type Point = typeof center;
type CropPose = { offset: Point; zoom: number };

function pointerPosition(event: PointerEvent<HTMLCanvasElement>): Point {
  const bounds = event.currentTarget.getBoundingClientRect();
  return {
    x: (event.clientX - bounds.left) / bounds.width - 0.5,
    y: (event.clientY - bounds.top) / bounds.height - 0.5,
  };
}

function pointerFrame(pointers: Map<number, Point>) {
  const [first, second] = pointers.values();
  if (!first) return null;
  if (!second) return { midpoint: first, distance: 0 };
  return {
    midpoint: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
    distance: Math.hypot(first.x - second.x, first.y - second.y),
  };
}

const arrows: Record<string, typeof center> = {
  ArrowLeft: { x: -0.04, y: 0 },
  ArrowRight: { x: 0.04, y: 0 },
  ArrowUp: { x: 0, y: -0.04 },
  ArrowDown: { x: 0, y: 0.04 },
};

export function ProfilePhotoCrop({
  file,
  onApply,
  onCancel,
  project = false,
}: {
  file: File;
  onApply: (file: File) => void;
  onCancel: () => void;
  project?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<{
    frame: NonNullable<ReturnType<typeof pointerFrame>>;
    initial: CropPose;
    current: CropPose;
  }>(null);
  const [image, setImage] = useState<HTMLImageElement>();
  const [offset, setOffset] = useState(center);
  const [rotation, setRotation] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState(project);
  const [error, setError] = useState("");
  const [encoding, setEncoding] = useState(false);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const source = new Image();
    const unreadable = "We couldn’t open this image. Choose another photo.";
    source.onload = () => {
      if (source.naturalWidth * source.naturalHeight > 50_000_000) {
        setError("Choose a photo smaller than 50 megapixels.");
        return;
      }
      setImage(source);
    };
    source.onerror = () => setError(unreadable);
    source.src = url;
    return () => {
      source.onload = null;
      source.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    if (image) canvas.current?.focus();
  }, [image]);

  const width = project ? 1200 : profilePhotoSize;
  const height = project ? 900 : profilePhotoSize;
  const side = rotation % 2 === 1;
  const imageWidth = image ? (side ? image.naturalHeight : image.naturalWidth) : 1;
  const imageHeight = image ? (side ? image.naturalWidth : image.naturalHeight) : 1;
  const scale = fit
    ? Math.min(width / imageWidth, height / imageHeight)
    : Math.max(width / imageWidth, height / imageHeight) * zoom;
  const roomX = Math.max(0, (imageWidth * scale - width) / 2);
  const roomY = Math.max(0, (imageHeight * scale - height) / 2);
  const x = Math.min(roomX, Math.max(-roomX, offset.x * width));
  const y = Math.min(roomY, Math.max(-roomY, offset.y * height));

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context || !image) return;
    context.clearRect(0, 0, width, height);
    context.save();
    context.translate(width / 2 + x, height / 2 + y);
    context.rotate((rotation * Math.PI) / 2);
    const drawnWidth = image.naturalWidth * scale;
    const drawnHeight = image.naturalHeight * scale;
    context.drawImage(image, -drawnWidth / 2, -drawnHeight / 2, drawnWidth, drawnHeight);
    context.restore();
  }, [image, rotation, scale, width, height, x, y]);

  function clampOffset(next: Point, nextZoom: number) {
    const nextScale = Math.max(width / imageWidth, height / imageHeight) * nextZoom;
    const limitX = Math.max(0, ((imageWidth * nextScale) / width - 1) / 2);
    const limitY = Math.max(0, ((imageHeight * nextScale) / height - 1) / 2);
    return {
      x: Math.min(limitX, Math.max(-limitX, next.x)),
      y: Math.min(limitY, Math.max(-limitY, next.y)),
    };
  }

  function rebaseGesture() {
    const frame = pointerFrame(pointers.current);
    const pose = gesture.current?.current ?? { offset: { x: x / width, y: y / height }, zoom };
    gesture.current = frame ? { frame, initial: pose, current: pose } : null;
  }

  function startPointer(event: PointerEvent<HTMLCanvasElement>) {
    if (fit || encoding || event.button !== 0 || pointers.current.size >= 2) return;
    if (pointers.current.size && event.pointerType !== "touch") return;
    pointers.current.set(event.pointerId, pointerPosition(event));
    rebaseGesture();
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function movePointer(event: PointerEvent<HTMLCanvasElement>) {
    const active = gesture.current;
    if (fit || encoding || !active || !pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, pointerPosition(event));
    const frame = pointerFrame(pointers.current);
    if (!frame) return;

    const { initial, frame: start } = active;
    const pinchScale = start.distance > 0 ? frame.distance / start.distance : 1;
    const nextZoom = Math.min(3, Math.max(1, Math.round(initial.zoom * pinchScale * 20) / 20));
    const ratio = nextZoom / initial.zoom;
    const nextOffset = clampOffset(
      {
        x: frame.midpoint.x + (initial.offset.x - start.midpoint.x) * ratio,
        y: frame.midpoint.y + (initial.offset.y - start.midpoint.y) * ratio,
      },
      nextZoom,
    );
    active.current = { offset: nextOffset, zoom: nextZoom };
    setOffset(nextOffset);
    setZoom(nextZoom);
  }

  function endPointer(event: PointerEvent<HTMLCanvasElement>) {
    if (pointers.current.delete(event.pointerId)) rebaseGesture();
  }

  function apply() {
    const preview = canvas.current;
    if (!image || !preview) return;
    setEncoding(true);
    setError("");
    let output = preview;
    if (project && fit) {
      output = document.createElement("canvas");
      const exportScale = Math.min(1600 / Math.max(imageWidth, imageHeight), 1);
      output.width = Math.max(1, Math.round(imageWidth * exportScale));
      output.height = Math.max(1, Math.round(imageHeight * exportScale));
      const context = output.getContext("2d");
      if (!context) {
        setEncoding(false);
        setError("We couldn’t prepare this photo.");
        return;
      }
      context.translate(output.width / 2, output.height / 2);
      context.rotate((rotation * Math.PI) / 2);
      const drawnWidth = side ? output.height : output.width;
      const drawnHeight = side ? output.width : output.height;
      context.drawImage(image, -drawnWidth / 2, -drawnHeight / 2, drawnWidth, drawnHeight);
    }
    output.toBlob(
      (blob) => {
        setEncoding(false);
        if (!blob || blob.size > (project ? 5 * 1024 * 1024 : maxProfilePhotoBytes)) {
          setError("We couldn’t prepare this photo. Try a different image.");
          return;
        }
        onApply(
          new File([blob], blob.type === "image/webp" ? "profile.webp" : "profile.png", {
            type: blob.type,
          }),
        );
      },
      "image/webp",
      0.86,
    );
  }

  return (
    <section
      className={styles.rrPhotoCrop}
      aria-labelledby="rr-photo-crop-title"
      aria-busy={encoding}
    >
      <h3 id="rr-photo-crop-title">Adjust photo</h3>
      {image && (
        <>
          <canvas
            ref={canvas}
            width={width}
            height={height}
            tabIndex={0}
            aria-label="Photo preview"
            aria-describedby="rr-photo-crop-help"
            className={styles.rrCropPreview}
            data-fit={fit}
            onPointerDown={startPointer}
            onPointerMove={movePointer}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
            onLostPointerCapture={endPointer}
            onKeyDown={(event) => {
              const direction = arrows[event.key];
              if (!direction || fit || encoding) return;
              event.preventDefault();
              setOffset(
                clampOffset({ x: x / width + direction.x, y: y / height + direction.y }, zoom),
              );
            }}
          />
          <p id="rr-photo-crop-help">
            {fit
              ? "The whole image is visible."
              : "Drag or use the arrow keys to move. Pinch or use the slider to zoom."}
          </p>
          <div className={styles.rrCropControls}>
            <label>
              Zoom
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                disabled={fit || encoding}
                onChange={(event) => {
                  const nextZoom = Number(event.target.value);
                  setOffset(clampOffset({ x: x / width, y: y / height }, nextZoom));
                  setZoom(nextZoom);
                }}
              />
            </label>
            <Button
              type="button"
              disabled={encoding}
              onClick={() => {
                setRotation((value) => (value + 1) % 4);
                setOffset(center);
              }}
            >
              <RotateCw size={16} aria-hidden="true" /> Rotate
            </Button>
            <Button
              type="button"
              disabled={encoding}
              aria-pressed={project ? undefined : fit}
              onClick={() => {
                setFit(!fit);
                setOffset(center);
              }}
            >
              {project ? (fit ? "Crop photo" : "Keep whole image") : "Fit whole image"}
            </Button>
          </div>
        </>
      )}
      {!image && !error && <p role="status">Preparing preview…</p>}
      {error && (
        <p className={styles.rrError} role="alert">
          {error}
        </p>
      )}
      <div className={styles.rrCropButtons}>
        <Button type="button" disabled={encoding} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" variant="primary" disabled={!image || encoding} onClick={apply}>
          Use photo
        </Button>
      </div>
    </section>
  );
}
