import { useState, useRef } from "react";
import { Upload, RefreshCw, Trash2, Sparkles, CheckCircle2, AlertTriangle, Loader2, Download } from "lucide-react";
import { api } from "./api.js";

let poseLandmarkerPromise = null;

async function getPoseLandmarker() {
  if (!poseLandmarkerPromise) {
    poseLandmarkerPromise = (async () => {
      const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
      const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/wasm"
      );
      return PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
          delegate: "GPU",
        },
        runningMode: "IMAGE",
        numPoses: 1,
      });
    })().catch(async () => {
      const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
      const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/wasm"
      );
      return PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
          delegate: "CPU",
        },
        runningMode: "IMAGE",
        numPoses: 1,
      });
    });
  }
  return poseLandmarkerPromise;
}

function isVisible(lm) {
  if (!lm) return false;
  const vis = typeof lm.visibility === "number" ? lm.visibility : 1;
  return vis >= 0.45 && lm.x >= -0.05 && lm.x <= 1.05 && lm.y >= -0.05 && lm.y <= 1.05;
}

async function checkFullBody(dataUrl) {
  const img = new Image();
  img.src = dataUrl;
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
  });

  const landmarker = await getPoseLandmarker();
  const res = landmarker.detect(img);
  const lm = res?.landmarks?.[0];
  if (!lm || lm.length < 29) {
    return {
      status: "none",
      message: "No person detected. Please upload a clear full-length photo standing straight.",
    };
  }

  const hasHead = isVisible(lm[0]);
  const hasShoulders = isVisible(lm[11]) || isVisible(lm[12]);
  const hasHips = isVisible(lm[23]) || isVisible(lm[24]);
  const hasKnees = isVisible(lm[25]) || isVisible(lm[26]);
  const hasAnkles = isVisible(lm[27]) || isVisible(lm[28]);

  if (hasHead && hasShoulders && hasHips && hasKnees && hasAnkles) {
    return {
      status: "full",
      message: "Full-body photo detected — ready for AI kurthi try-on.",
    };
  }

  const missing = [];
  if (!hasHead) missing.push("head");
  if (!hasShoulders) missing.push("shoulders");
  if (!hasHips) missing.push("hips");
  if (!hasKnees) missing.push("knees");
  if (!hasAnkles) missing.push("ankles");

  return {
    status: "partial",
    message: `Partial photo detected (missing: ${missing.join(", ")}). Please upload a full-length photo from head to ankles for accurate fitting.`,
  };
}

export default function TryOnStudio({ product }) {
  const [photo, setPhoto] = useState(null);
  const [check, setCheck] = useState({ status: "idle", message: "" });
  const [mode, setMode] = useState("original"); // 'original' | 'ai' | 'manual'
  const [aiImage, setAiImage] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [t, setT] = useState({ x: 0, y: 0, scale: 1, rotate: 0, opacity: 0.92 });
  const stageRef = useRef(null);
  const dragRef = useRef(null);

  const onFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      setPhoto(dataUrl);
      setAiImage(null);
      setAiError("");
      setMode("original");
      setT({ x: 0, y: 0, scale: 1, rotate: 0, opacity: 0.92 });
      setCheck({ status: "checking", message: "Checking if this is a full-body photo..." });
      try {
        const result = await checkFullBody(dataUrl);
        setCheck(result);
      } catch {
        setCheck({
          status: "fallback",
          message: "Could not run browser pose detection. You can still try AI fitting if your photo is full-length.",
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const runAiTryOn = async () => {
    if (!photo || aiLoading) return;
    setAiLoading(true);
    setAiError("");
    try {
      const garmentImg = product.img.startsWith("/")
        ? `${window.location.origin}${product.img}`
        : product.img;
      const data = await api("try-on", {
        method: "POST",
        body: JSON.stringify({
          personImage: photo,
          garmentImage: garmentImg,
          garmentDescription: `${product.name || "Indian ethnic kurthi"} ${product.category || ""} ${product.color || ""}`.trim(),
        }),
      });
      setAiImage(data.image);
      setMode("ai");
    } catch (err) {
      setAiError(err.message || "AI try-on is temporarily unavailable. You can use the manual preview below.");
    } finally {
      setAiLoading(false);
    }
  };

  const clearAll = () => {
    setPhoto(null);
    setCheck({ status: "idle", message: "" });
    setAiImage(null);
    setAiError("");
    setMode("original");
  };

  const onPointerDown = (e) => {
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: t.x, origY: t.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setT((prev) => ({ ...prev, x: dragRef.current.origX + dx, y: dragRef.current.origY + dy }));
  };
  const onPointerUp = () => {
    dragRef.current = null;
  };
  const reset = () => setT({ x: 0, y: 0, scale: 1, rotate: 0, opacity: 0.92 });

  const canTryOn = check.status === "full" || check.status === "fallback";

  return (
    <div className="tryon">
      {!photo ? (
        <label className="dropzone">
          <Upload size={26} strokeWidth={1.4} />
          <span>Upload a full-length photo</span>
          <span className="dropzone-sub">
            Stand straight from head to ankles · JPG, PNG, or WEBP
          </span>
          <input type="file" accept="image/*" onChange={onFile} hidden />
        </label>
      ) : (
        <>
          <div className={`tryon-check tryon-check-${check.status}`}>
            {check.status === "checking" && <Loader2 size={14} className="tryon-spin" />}
            {check.status === "full" && <CheckCircle2 size={14} />}
            {(check.status === "partial" || check.status === "none" || check.status === "fallback") && (
              <AlertTriangle size={14} />
            )}
            <span>{check.message}</span>
          </div>

          <div className="tryon-stage" ref={stageRef}>
            {mode === "ai" && aiImage ? (
              <img className="tryon-photo" src={aiImage} alt={`AI try-on of ${product.name}`} />
            ) : (
              <>
                <img className="tryon-photo" src={photo} alt="Uploaded" />
                {mode === "manual" && (
                  <img
                    className="tryon-garment"
                    src={product.img}
                    alt={product.name}
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    style={{
                      transform: `translate(-50%, -50%) translate(${t.x}px, ${t.y}px) rotate(${t.rotate}deg) scale(${t.scale})`,
                      opacity: t.opacity,
                    }}
                    draggable={false}
                  />
                )}
              </>
            )}
          </div>

          {aiError && <div className="vx-error" style={{ marginTop: 10 }}>{aiError}</div>}

          <div className="tryon-actions" style={{ marginTop: 12 }}>
            <button
              className="vx-solid"
              onClick={runAiTryOn}
              disabled={!canTryOn || aiLoading}
              title={!canTryOn ? "Upload a full-body photo first" : "Fit this kurthi using AI"}
            >
              {aiLoading ? (
                <>
                  <Loader2 size={14} className="tryon-spin" /> Fitting with AI… (20–60s)
                </>
              ) : (
                <>
                  <Sparkles size={14} /> {aiImage ? "Try On Again" : "AI Try On"}
                </>
              )}
            </button>

            {aiImage && (
              <a className="btn-ghost small as-label" href={aiImage} download={`vixara-tryon-${product.id || "look"}.png`}>
                <Download size={14} /> Save look
              </a>
            )}

            <button
              className={`btn-ghost small ${mode === "manual" ? "active" : ""}`}
              onClick={() => setMode(mode === "manual" ? (aiImage ? "ai" : "original") : "manual")}
            >
              {mode === "manual" ? "Exit manual" : "Manual preview"}
            </button>

            {aiImage && mode !== "original" && (
              <button className="btn-ghost small" onClick={() => setMode(mode === "ai" ? "original" : "ai")}>
                {mode === "ai" ? "View original" : "View AI fit"}
              </button>
            )}
          </div>

          {mode === "manual" && (
            <div className="tryon-controls">
              <label>
                Size{" "}
                <input
                  type="range"
                  min="0.5"
                  max="1.8"
                  step="0.01"
                  value={t.scale}
                  onChange={(e) => setT((p) => ({ ...p, scale: parseFloat(e.target.value) }))}
                />
              </label>
              <label>
                Angle{" "}
                <input
                  type="range"
                  min="-25"
                  max="25"
                  step="1"
                  value={t.rotate}
                  onChange={(e) => setT((p) => ({ ...p, rotate: parseFloat(e.target.value) }))}
                />
              </label>
              <label>
                Opacity{" "}
                <input
                  type="range"
                  min="0.4"
                  max="1"
                  step="0.01"
                  value={t.opacity}
                  onChange={(e) => setT((p) => ({ ...p, opacity: parseFloat(e.target.value) }))}
                />
              </label>
              <button className="btn-ghost small" onClick={reset}>
                <RefreshCw size={14} /> Reset position
              </button>
            </div>
          )}

          <div className="tryon-actions">
            <label className="btn-ghost small as-label">
              <Upload size={14} /> Replace photo
              <input type="file" accept="image/*" onChange={onFile} hidden />
            </label>
            <button className="btn-ghost small" onClick={clearAll}>
              <Trash2 size={14} /> Remove
            </button>
          </div>
        </>
      )}
      <p className="tryon-note">
        <Sparkles size={13} /> We first check that your photo shows your full body in the browser (MediaPipe Pose),
        then fit the kurthi onto your photo using a free Hugging Face AI Virtual Try-On model (IDM-VTON).
      </p>
    </div>
  );
}
