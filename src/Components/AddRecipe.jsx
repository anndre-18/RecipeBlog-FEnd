import React, { useRef, useState, useCallback } from "react";
import axios from "axios";
import api from "../utils/api";
import { useToast } from "../context/ToastContext";
import { validateCookingTime } from "../utils/cookingTime";
import ImageCropper from "./ImageCropper";
import { LuCloudUpload, LuPlus, LuTrash2, LuClock3, LuUsers } from "react-icons/lu";
import { IoArrowBack } from "react-icons/io5";
import { useNavigate } from "react-router";
import "./add-recipe.css";

const MAX_IMAGES = 3;
const CLOUDINARY_CLOUD_NAME =
  import.meta.env.VITE_CLOUDINARY_CLOUD_NAME ||
  import.meta.env.VITE_CLOUDINARY_NAME || "";
const CLOUDINARY_UPLOAD_PRESET =
  import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET ||
  import.meta.env.VITE_CLOUDINARY_PRESET || "";

const EMPTY_COOKING_TIME = { hours: "", minutes: "", seconds: "" };

/* ─── AddRecipe ─────────────────────────────────────────────────── */
const AddRecipe = () => {
  const toast    = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const dropZoneRef  = useRef(null);

  /* basic fields */
  const [formData, setFormData] = useState({
    recipeName: "",
    servings: "",
    description: "",
  });
  const [cookingTime, setCookingTime] = useState(EMPTY_COOKING_TIME);

  /* dynamic ingredient rows */
  const [ingredients, setIngredients] = useState([""]);

  /* dynamic instruction steps */
  const [steps, setSteps] = useState([""]);

  /* images */
  const [selectedImages, setSelectedImages] = useState([]);
  const [isDragging,     setIsDragging]     = useState(false);
  const [cropQueue,      setCropQueue]      = useState([]);
  const [currentCrop,    setCurrentCrop]    = useState(null);

  /* submission */
  const [isSubmitting, setIsSubmitting] = useState(false);

  /* ── Field helpers ── */
  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleTimeChange = (e) => {
    const { name, value } = e.target;
    if (value !== "" && (!/^\d+$/.test(value) || Number(value) < 0)) return;
    setCookingTime((prev) => ({ ...prev, [name]: value }));
  };

  /* ── Ingredient rows ── */
  const handleIngredientChange = (index, value) => {
    setIngredients((prev) => prev.map((v, i) => (i === index ? value : v)));
  };
  const addIngredient = () => setIngredients((prev) => [...prev, ""]);
  const removeIngredient = (index) => {
    if (ingredients.length === 1) return;
    setIngredients((prev) => prev.filter((_, i) => i !== index));
  };

  /* ── Instruction steps ── */
  const handleStepChange = (index, value) => {
    setSteps((prev) => prev.map((v, i) => (i === index ? value : v)));
  };
  const addStep = () => setSteps((prev) => [...prev, ""]);
  const removeStep = (index) => {
    if (steps.length === 1) return;
    setSteps((prev) => prev.filter((_, i) => i !== index));
  };

  /* ── Image queue helpers ── */
  const queueFiles = useCallback((files) => {
    const remaining = MAX_IMAGES - selectedImages.length;
    if (remaining <= 0) { toast.error("Maximum 3 images are allowed."); return; }
    const filesToAdd = files.slice(0, remaining);
    if (files.length > remaining) toast.info("Only 3 images are allowed. Extra files ignored.");
    const queued = filesToAdd.map((file) => ({
      id: `${file.name}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      file,
      rawUrl: URL.createObjectURL(file),
    }));
    setCurrentCrop(queued[0]);
    if (queued.length > 1) setCropQueue(queued.slice(1));
  }, [selectedImages.length, toast]);

  /* ── File input click ── */
  const handleAddImageClick = () => {
    if (selectedImages.length >= MAX_IMAGES) return;
    fileInputRef.current?.click();
  };

  const handleImageSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length) queueFiles(files);
    e.target.value = "";
  };

  /* ── Drag & drop ── */
  const handleDragOver  = (e) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = ()  => setIsDragging(false);
  const handleDrop      = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith("image/"));
    if (files.length) queueFiles(files);
  };

  /* ── Crop confirm / cancel ── */
  const handleCropConfirm = (blob) => {
    const previewUrl = URL.createObjectURL(blob);
    setSelectedImages((prev) => [
      ...prev,
      { id: currentCrop.id, file: new File([blob], "cropped.jpg", { type: "image/jpeg" }), previewUrl },
    ]);
    URL.revokeObjectURL(currentCrop.rawUrl);
    if (cropQueue.length > 0) {
      setCurrentCrop(cropQueue[0]);
      setCropQueue((prev) => prev.slice(1));
    } else {
      setCurrentCrop(null);
    }
  };

  const handleCropCancel = () => {
    URL.revokeObjectURL(currentCrop.rawUrl);
    cropQueue.forEach((item) => URL.revokeObjectURL(item.rawUrl));
    setCropQueue([]);
    setCurrentCrop(null);
  };

  const handleRemoveImage = (id) => {
    setSelectedImages((prev) => {
      const img = prev.find((i) => i.id === id);
      if (img?.previewUrl) URL.revokeObjectURL(img.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  };

  /* ── Cloudinary upload ── */
  const uploadImageToCloudinary = async (file) => {
    const form = new FormData();
    form.append("file", file);
    form.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
    const res = await axios.post(
      `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
      form,
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    return res.data.secure_url;
  };

  /* ── Validation ── */
  const validateForm = () => {
    if (!formData.recipeName.trim()) return "Recipe name is required.";
    if (!formData.description.trim()) return "Description is required.";

    const filledIngredients = ingredients.filter((v) => v.trim());
    if (filledIngredients.length === 0) return "At least one ingredient is required.";

    const filledSteps = steps.filter((v) => v.trim());
    if (filledSteps.length === 0) return "At least one instruction step is required.";

    const servingsNum = Number(formData.servings);
    if (!formData.servings || isNaN(servingsNum) || servingsNum < 1 || !Number.isInteger(servingsNum)) {
      return "Servings must be a positive whole number (e.g. 2, 4, 6).";
    }

    const timeError = validateCookingTime(cookingTime);
    if (timeError) return timeError;

    if (selectedImages.length < 1) return "At least 1 image is required.";
    if (selectedImages.length > MAX_IMAGES) return "Maximum 3 images are allowed.";

    if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET) {
      return "Cloudinary config missing. Check your .env file.";
    }
    return "";
  };

  /* ── Reset ── */
  const resetForm = () => {
    setFormData({ recipeName: "", servings: "", description: "" });
    setCookingTime(EMPTY_COOKING_TIME);
    setIngredients([""]);
    setSteps([""]);
    setSelectedImages((prev) => {
      prev.forEach((img) => { if (img.previewUrl) URL.revokeObjectURL(img.previewUrl); });
      return [];
    });
  };

  /* ── Submit ── */
  const handleSubmit = async (e) => {
    e.preventDefault();
    const err = validateForm();
    if (err) { toast.error(err); return; }
    setIsSubmitting(true);
    try {
      const urls = await Promise.all(selectedImages.map((img) => uploadImageToCloudinary(img.file)));
      const ct = {
        hours:   Number(cookingTime.hours)   || 0,
        minutes: Number(cookingTime.minutes) || 0,
        seconds: Number(cookingTime.seconds) || 0,
      };
      await api.post("/api/recipes", {
        recipeName:   formData.recipeName.trim(),
        cookingTime:  ct,
        servings:     Number(formData.servings),
        description:  formData.description.trim(),
        ingredients:  ingredients.filter((v) => v.trim()).join("\n"),
        instructions: steps.filter((v) => v.trim()).join("\n"),
        images:       urls,
        createdAt:    new Date(),
      });
      toast.success("Recipe published successfully!");
      resetForm();
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || "Failed to create recipe. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const imageCount       = selectedImages.length;
  const imageLimitReached = imageCount >= MAX_IMAGES;

  /* ── Render ── */
  return (
    <>
      <div className="ar-page">
        {/* ── Page header ── */}
        <div className="ar-page-header">
          <button className="ar-back-btn" type="button" onClick={() => navigate(-1)}>
            <IoArrowBack size={18} /> Back
          </button>
          <div>
            <h1 className="ar-page-title">Create New Recipe</h1>
            <p className="ar-page-sub">Share your culinary creation with the community</p>
          </div>
        </div>

        <form className="ar-layout" onSubmit={handleSubmit} noValidate>

          {/* ════════════════ LEFT COLUMN ════════════════ */}
          <div className="ar-left">

            {/* ── Image upload ── */}
            <div className="ar-card">
              <div className="ar-card-header">
                <h2 className="ar-card-title">Recipe Photos</h2>
                <span className="ar-badge">{imageCount}/{MAX_IMAGES}</span>
              </div>

              {/* Drop zone */}
              <div
                ref={dropZoneRef}
                className={`ar-dropzone ${isDragging ? "dragging" : ""} ${imageLimitReached ? "disabled" : ""}`}
                onClick={!imageLimitReached ? handleAddImageClick : undefined}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                role="button"
                tabIndex={imageLimitReached ? -1 : 0}
                aria-label="Upload recipe images"
                onKeyDown={(e) => { if (e.key === "Enter") handleAddImageClick(); }}
              >
                <LuCloudUpload size={32} className="ar-upload-icon" />
                <p className="ar-dropzone-title">
                  {imageLimitReached ? "Maximum 3 images reached" : "Drop images here or click to browse"}
                </p>
                <p className="ar-dropzone-sub">JPG, PNG, WEBP · Max 3 images · 4:3 ratio</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  hidden
                  onChange={handleImageSelect}
                />
              </div>

              {/* Previews */}
              {imageCount > 0 && (
                <div className="ar-preview-grid">
                  {selectedImages.map((img, idx) => (
                    <div key={img.id} className="ar-preview-item">
                      {idx === 0 && <span className="ar-preview-primary">Cover</span>}
                      <img src={img.previewUrl} alt={`Preview ${idx + 1}`} />
                      <button
                        type="button"
                        className="ar-preview-remove"
                        onClick={() => handleRemoveImage(img.id)}
                        aria-label="Remove image"
                      >
                        <LuTrash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Dot indicators */}
              <div className="ar-dots" aria-label="image slots">
                {Array.from({ length: MAX_IMAGES }).map((_, i) => (
                  <span key={i} className={`ar-dot ${i < imageCount ? "filled" : ""}`} />
                ))}
              </div>
            </div>

            {/* ── Cooking details card ── */}
            <div className="ar-card">
              <h2 className="ar-card-title">Recipe Details</h2>

              {/* Cooking time */}
              <div className="ar-field-group">
                <label className="ar-label">
                  <LuClock3 size={15} className="ar-label-icon" /> Cooking Time
                  <span className="ar-required">*</span>
                </label>
                <div className="ar-time-row">
                  {[
                    { name: "hours",   label: "hrs", max: undefined },
                    { name: "minutes", label: "min", max: 59 },
                    { name: "seconds", label: "sec", max: 59 },
                  ].map(({ name, label, max }) => (
                    <div key={name} className="ar-time-unit">
                      <input
                        type="number"
                        name={name}
                        value={cookingTime[name]}
                        onChange={handleTimeChange}
                        min="0"
                        max={max}
                        placeholder="0"
                        className="ar-input ar-time-input"
                        aria-label={label}
                      />
                      <span className="ar-time-label">{label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Servings */}
              <div className="ar-field-group">
                <label htmlFor="servings" className="ar-label">
                  <LuUsers size={15} className="ar-label-icon" /> Servings
                  <span className="ar-required">*</span>
                </label>
                <input
                  id="servings"
                  type="number"
                  name="servings"
                  value={formData.servings}
                  onChange={handleFieldChange}
                  min="1"
                  step="1"
                  placeholder="e.g. 4"
                  className="ar-input"
                />
              </div>
            </div>
          </div>

          {/* ════════════════ RIGHT COLUMN ════════════════ */}
          <div className="ar-right">

            {/* ── Basic information ── */}
            <div className="ar-card">
              <h2 className="ar-card-title">Basic Information</h2>

              <div className="ar-field-group">
                <label htmlFor="recipeName" className="ar-label">
                  Recipe Name <span className="ar-required">*</span>
                </label>
                <input
                  id="recipeName"
                  type="text"
                  name="recipeName"
                  value={formData.recipeName}
                  onChange={handleFieldChange}
                  placeholder="e.g. Creamy Garlic Pasta"
                  className="ar-input"
                />
              </div>

              <div className="ar-field-group">
                <label htmlFor="description" className="ar-label">
                  Description <span className="ar-required">*</span>
                </label>
                <textarea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleFieldChange}
                  rows={3}
                  placeholder="Tell people what makes this recipe special..."
                  className="ar-input ar-textarea"
                />
              </div>
            </div>

            {/* ── Ingredients ── */}
            <div className="ar-card">
              <div className="ar-card-header">
                <h2 className="ar-card-title">Ingredients</h2>
                <span className="ar-badge">{ingredients.filter((v) => v.trim()).length}</span>
              </div>
              <p className="ar-card-hint">List each ingredient on its own line. Include quantities and units.</p>

              <div className="ar-dynamic-list">
                {ingredients.map((value, index) => (
                  <div key={index} className="ar-dynamic-row">
                    <span className="ar-row-num">{index + 1}</span>
                    <input
                      type="text"
                      value={value}
                      onChange={(e) => handleIngredientChange(index, e.target.value)}
                      placeholder={`e.g. 2 cups flour`}
                      className="ar-input ar-row-input"
                    />
                    <button
                      type="button"
                      className="ar-row-remove"
                      onClick={() => removeIngredient(index)}
                      disabled={ingredients.length === 1}
                      aria-label="Remove ingredient"
                    >
                      <LuTrash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>

              <button type="button" className="ar-add-row-btn" onClick={addIngredient}>
                <LuPlus size={16} /> Add Ingredient
              </button>
            </div>

            {/* ── Instructions ── */}
            <div className="ar-card">
              <div className="ar-card-header">
                <h2 className="ar-card-title">Instructions</h2>
                <span className="ar-badge">{steps.filter((v) => v.trim()).length} steps</span>
              </div>
              <p className="ar-card-hint">Break your recipe into clear, numbered steps.</p>

              <div className="ar-dynamic-list">
                {steps.map((value, index) => (
                  <div key={index} className="ar-dynamic-row ar-step-row">
                    <span className="ar-step-num">{index + 1}</span>
                    <textarea
                      value={value}
                      onChange={(e) => handleStepChange(index, e.target.value)}
                      placeholder={`Step ${index + 1}: Describe what to do...`}
                      rows={2}
                      className="ar-input ar-row-input ar-textarea"
                    />
                    <button
                      type="button"
                      className="ar-row-remove"
                      onClick={() => removeStep(index)}
                      disabled={steps.length === 1}
                      aria-label="Remove step"
                    >
                      <LuTrash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>

              <button type="button" className="ar-add-row-btn" onClick={addStep}>
                <LuPlus size={16} /> Add Step
              </button>
            </div>

            {/* ── Submit actions ── */}
            <div className="ar-actions">
              <button
                type="button"
                className="ar-btn-secondary"
                onClick={resetForm}
                disabled={isSubmitting}
              >
                Clear Form
              </button>
              <button
                type="submit"
                className="ar-btn-primary"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <><span className="ar-spinner" /> Publishing…</>
                ) : (
                  "Publish Recipe"
                )}
              </button>
            </div>

          </div>
        </form>
      </div>

      {currentCrop && (
        <ImageCropper
          imageSrc={currentCrop.rawUrl}
          aspect={4 / 3}
          onCancel={handleCropCancel}
          onConfirm={handleCropConfirm}
        />
      )}
    </>
  );
};

export default AddRecipe;
