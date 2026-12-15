import { useEffect, useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { maxProfilePhotoBytes, profilePhotoSize } from "./photo";
import styles from "./Profile.module.css";

const center = { x: 0, y: 0 };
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
}: {
  file: File;
  onApply: (file: File) => void;
  onCancel: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; offset: typeof center }>(null);
  const [image, setImage] = useState<HTMLImageElement>();
  const [offset, setOffset] = useState(center);
  const [rotation, setRotation] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState(false);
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

  const size = profilePhotoSize;
  const side = rotation % 2 === 1;
  const imageWidth = image ? (side ? image.naturalHeight : image.naturalWidth) : 1;
  const imageHeight = image ? (side ? image.naturalWidth : image.naturalHeight) : 1;
  const scale = fit
    ? size / Math.max(imageWidth, imageHeight)
    : (size * zoom) / Math.min(imageWidth, imageHeight);
  const roomX = Math.max(0, (imageWidth * scale - size) / 2);
  const roomY = Math.max(0, (imageHeight * scale - size) / 2);
  const x = Math.min(roomX, Math.max(-roomX, offset.x * size));
  const y = Math.min(roomY, Math.max(-roomY, offset.y * size));

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context || !image) return;
    context.clearRect(0, 0, size, size);
    context.save();
    context.translate(size / 2 + x, size / 2 + y);
    context.rotate((rotation * Math.PI) / 2);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    context.drawImage(image, -width / 2, -height / 2, width, height);
    context.restore();
  }, [image, rotation, scale, size, x, y]);

  function move(next: typeof center) {
    setOffset({
      x: Math.min(roomX / size, Math.max(-roomX / size, next.x)),
      y: Math.min(roomY / size, Math.max(-roomY / size, next.y)),
    });
  }

  function apply() {
    const preview = canvas.current;
    if (!image || !preview) return;
    setEncoding(true);
    setError("");
    preview.toBlob(
      (blob) => {
        setEncoding(false);
        if (!blob || blob.size > maxProfilePhotoBytes) {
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
            width={size}
            height={size}
            tabIndex={0}
            aria-label="Photo preview"
            aria-describedby="rr-photo-crop-help"
            className={styles.rrCropPreview}
            data-fit={fit}
            onPointerDown={(event) => {
              if (fit || encoding || !event.isPrimary || event.button !== 0) return;
              drag.current = {
                x: event.clientX,
                y: event.clientY,
                offset: { x: x / size, y: y / size },
              };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (!event.isPrimary || !drag.current) return;
              const bounds = event.currentTarget.getBoundingClientRect();
              move({
                x: drag.current.offset.x + (event.clientX - drag.current.x) / bounds.width,
                y: drag.current.offset.y + (event.clientY - drag.current.y) / bounds.height,
              });
            }}
            onLostPointerCapture={() => {
              drag.current = null;
            }}
            onKeyDown={(event) => {
              const direction = arrows[event.key];
              if (!direction || fit || encoding) return;
              event.preventDefault();
              move({ x: x / size + direction.x, y: y / size + direction.y });
            }}
          />
          <p id="rr-photo-crop-help">
            {fit ? "The whole image is visible." : "Drag or use the arrow keys to reposition."}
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
                  setOffset({ x: x / size, y: y / size });
                  setZoom(Number(event.target.value));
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
              aria-pressed={fit}
              onClick={() => {
                setFit(!fit);
                setOffset(center);
              }}
            >
              Fit whole image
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
