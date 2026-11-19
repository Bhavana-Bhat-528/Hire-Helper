import { useState, useEffect, useRef } from 'react';
import './SubmitRequest.css';
import Card from '../components/common/Card/Card.jsx';
import Button from '../components/common/Button/Button.jsx';
import Input from '../components/common/Input/Input.jsx';
import api from '../utils/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { getFormDraft, saveFormDraft, clearFormDraft } from '../utils/formDrafts.js';

const CATEGORIES = [
  'Plumbing',
  'Electrical',
  'Cleaning',
  'Carpentry',
  'Painting',
  'Home Repair',
  'Tutoring',
  'Delivery',
  'Design',
  'Other',
];

export default function SubmitRequest({
  onNavigate,
  showToast,
  preselectedProvider,
  preselectedCategory,
  onClearPreselection,
}) {
  const { user } = useAuth();
  const userId = user?._id || user?.id || '';

  const getInitialDeadline = () => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    d.setHours(12, 0, 0, 0);
    return d.toISOString().slice(0, 16);
  };

  const [formData, setFormData] = useState(() => {
    const draft = getFormDraft(userId, 'submit_request');
    if (draft && !preselectedCategory) {
      return draft;
    }
    return {
      title: '',
      category: preselectedCategory || 'Cleaning',
      description: '',
      budget: '',
      deadline: getInitialDeadline(),
      location: user?.location || '',
      imageUrl: '',
    };
  });

  const [targetProvider, setTargetProvider] = useState(preselectedProvider || null);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState(null);

  // Auto-populate location from profile if not yet set
  useEffect(() => {
    if (user?.location && !formData.location) {
      setFormData((prev) => {
        if (!prev.location) {
          return { ...prev, location: user.location };
        }
        return prev;
      });
    }
  }, [user?.location]);

  // Photo upload state
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageUploadError, setImageUploadError] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [uploadProvider, setUploadProvider] = useState(null);

  useEffect(() => {
    if (userId) {
      const hasContent = Boolean(
        formData.title?.trim() || formData.description?.trim() || formData.budget || formData.location?.trim()
      );
      if (hasContent) {
        saveFormDraft(userId, 'submit_request', formData);
      } else {
        clearFormDraft(userId, 'submit_request');
      }
    }
  }, [formData, userId]);

  useEffect(() => {
    if (preselectedCategory) {
      setFormData((prev) => ({ ...prev, category: preselectedCategory }));
    }
  }, [preselectedCategory]);

  useEffect(() => {
    if (preselectedProvider) {
      setTargetProvider(preselectedProvider);
    }
  }, [preselectedProvider]);

  const validate = () => {
    const newErrors = {};

    if (!formData.title.trim()) {
      newErrors.title = 'Please provide a clear title for your service request';
    } else if (formData.title.trim().length > 120) {
      newErrors.title = 'Title must be 120 characters or fewer';
    }

    if (!formData.category || !CATEGORIES.includes(formData.category)) {
      newErrors.category = 'Please select a valid service category';
    }

    if (!formData.description.trim()) {
      newErrors.description = 'Please describe the required work in detail';
    } else if (formData.description.trim().length < 15) {
      newErrors.description = 'Please provide at least 15 characters describing the task';
    }

    if (formData.budget === '' || formData.budget === null) {
      newErrors.budget = 'Please enter an estimated budget in INR (₹)';
    } else if (Number(formData.budget) < 0 || isNaN(Number(formData.budget))) {
      newErrors.budget = 'Budget must be a non-negative amount in INR (₹)';
    }

    if (!formData.deadline) {
      newErrors.deadline = 'Preferred deadline date and time is required';
    } else {
      const deadlineDate = new Date(formData.deadline);
      if (isNaN(deadlineDate.getTime()) || deadlineDate.getTime() <= Date.now()) {
        newErrors.deadline = 'Deadline must be in the future (at least 1 hour from now)';
      }
    }

    if (!formData.location || !formData.location.trim()) {
      newErrors.location = 'Service location or neighborhood is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: null }));
    }
  };

  const fileInputRef = useRef(null);

  const handleFileUpload = async (file) => {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setImageUploadError('Please select a valid image file (PNG, JPG, WEBP, GIF, SVG).');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setImageUploadError('Image size exceeds 10MB limit. Please choose a smaller photo.');
      return;
    }

    setImageUploadError(null);
    const localPreview = URL.createObjectURL(file);
    setImagePreview(localPreview);

    try {
      setUploadingImage(true);
      const data = new FormData();
      data.append('image', file);
      data.append('type', 'task');

      const response = await api.upload('/upload?type=task', data);
      if (response && response.imageUrl) {
        setFormData((prev) => ({ ...prev, imageUrl: response.imageUrl }));
        setUploadProvider(response.provider || 'cloudinary');
        if (showToast) {
          showToast(
            response.provider === 'cloudinary'
              ? 'Task photo successfully uploaded to Cloudinary!'
              : 'Task photo attached successfully!'
          );
        }
      }
    } catch (err) {
      console.error('Task photo upload error:', err);
      setImageUploadError(err.message || 'Failed to upload photo to server. Please try again.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) handleFileUpload(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileUpload(file);
  };

  const handleRemovePhoto = () => {
    setImagePreview(null);
    setFormData((prev) => ({ ...prev, imageUrl: '' }));
    setImageUploadError(null);
    setUploadProvider(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError(null);

    if (uploadingImage) {
      setServerError('Please wait for the photo to finish uploading.');
      return;
    }

    if (!validate()) {
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        title: formData.title.trim(),
        category: formData.category,
        description: formData.description.trim(),
        budget: Number(formData.budget),
        deadline: new Date(formData.deadline).toISOString(),
        location: formData.location.trim(),
        imageUrl: (formData.imageUrl || '').trim(),
        requestedProviderId: targetProvider ? (targetProvider.id || targetProvider._id) : null,
      };

      const response = await api.post('/tasks', payload);

      if (response && response.success) {
        clearFormDraft(userId, 'submit_request');
        showToast(
          targetProvider
            ? `Request sent successfully to ${targetProvider.name}!`
            : 'Service request posted successfully! You can now ask providers to help.'
        );
        if (onClearPreselection) onClearPreselection();
        onNavigate('my-requests');
      }
    } catch (err) {
      console.error('Error submitting task:', err);
      setServerError(err.message || 'Failed to submit service request. Please check your fields.');
    } finally {
      setSubmitting(false);
    }
  };

  const minDateTime = new Date(Date.now() + 30 * 60 * 1000).toISOString().slice(0, 16);

  return (
    <div className="submit-request-container">
      <Card className="submit-form-card">
        <div className="form-header-intro">
          <h2>Create a Service Request</h2>
          <p>
            Describe the task or repair you need done. You can post a general request or ask a specific provider to work on it.
          </p>
        </div>

        {serverError && <div className="submission-error-banner">{serverError}</div>}

        {targetProvider && (
          <div className="preselected-provider-banner">
            <div>
              <strong>Target Provider:</strong> Sending request directly to {targetProvider.name} (Waiting for provider response)
            </div>
            <button
              type="button"
              onClick={() => setTargetProvider(null)}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--coral)',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '13px',
              }}
            >
              Post as open request instead
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          {/* Title */}
          <Input
            label="Task or Service Title *"
            type="text"
            placeholder="e.g. Fix leaking under-sink drain pipe"
            value={formData.title}
            onChange={(e) => handleChange('title', e.target.value)}
            error={errors.title}
            helperText="Maximum 120 characters"
            maxLength={120}
            required
          />

          <div className="form-grid-two">
            {/* Category Dropdown */}
            <Input
              as="select"
              label="Service Category *"
              value={formData.category}
              onChange={(e) => handleChange('category', e.target.value)}
              error={errors.category}
              required
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Input>

            {/* Budget */}
            <Input
              label="Estimated Budget (₹ INR) *"
              type="number"
              min="0"
              step="50"
              placeholder="e.g. 1500"
              value={formData.budget}
              onChange={(e) => handleChange('budget', e.target.value)}
              error={errors.budget}
              helperText="Estimated price in Indian Rupees (₹) for work and materials"
              required
            />
          </div>

          {/* Description */}
          <Input
            as="textarea"
            rows={5}
            label="Detailed Description of Work *"
            placeholder="Provide context on the problem, dimensions, materials needed, access requirements, or any specific instructions..."
            value={formData.description}
            onChange={(e) => handleChange('description', e.target.value)}
            error={errors.description}
            required
          />

          <div className="form-grid-two">
            {/* Preferred Date & Time */}
            <Input
              label="Preferred Completion Deadline *"
              type="datetime-local"
              min={minDateTime}
              value={formData.deadline}
              onChange={(e) => handleChange('deadline', e.target.value)}
              error={errors.deadline}
              helperText="Must be set in the future"
              required
            />

            {/* Location */}
            <Input
              label="Service Location or Neighborhood *"
              type="text"
              placeholder="e.g. Downtown, 4th Ave Apt 5B"
              value={formData.location}
              onChange={(e) => handleChange('location', e.target.value)}
              error={errors.location}
              required
              helperText="Providers use this to check service area (prefilled from profile if available)"
            />
          </div>

          {/* Task Photo Upload Section */}
          <div className="task-photo-upload-section">
            <div className="photo-section-header">
              <label className="photo-section-label">Task Photo (Optional)</label>
              <span className="photo-section-hint">Helps providers assess required tools and give accurate estimates</span>
            </div>

            {imageUploadError && (
              <div className="photo-upload-error">{imageUploadError}</div>
            )}

            <input
              type="file"
              ref={fileInputRef}
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
              onChange={handleFileInputChange}
              style={{ display: 'none' }}
            />

            {formData.imageUrl || imagePreview ? (
              <div className="photo-preview-card">
                <div className="photo-preview-img-wrap">
                  <img
                    src={formData.imageUrl || imagePreview}
                    alt="Task visual"
                    className="photo-preview-img"
                  />
                  {uploadingImage && (
                    <div className="photo-uploading-overlay">
                      <div className="upload-spinner" />
                      <span>Uploading photo...</span>
                    </div>
                  )}
                </div>

                <div className="photo-preview-details">
                  <div className="photo-status-badge">
                    {uploadingImage ? (
                      <span className="badge-loading">Uploading...</span>
                    ) : (
                      <span className="badge-ready">
                        ✓ Photo attached {uploadProvider === 'cloudinary' ? '(Cloudinary CDN)' : ''}
                      </span>
                    )}
                  </div>
                  <p className="photo-preview-hint">This photo will be displayed to providers viewing your request.</p>

                  <div className="photo-preview-actions">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Change Photo
                    </Button>
                    <Button
                      type="button"
                      variant="danger-outline"
                      size="sm"
                      disabled={uploadingImage}
                      onClick={handleRemovePhoto}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <div
                  className={`photo-dropzone ${isDragOver ? 'drag-active' : ''} ${uploadingImage ? 'uploading' : ''}`}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => !uploadingImage && fileInputRef.current?.click()}
                >
                  {uploadingImage ? (
                    <div className="dropzone-content">
                      <div className="upload-spinner" />
                      <div className="dropzone-primary-text">Uploading photo to Cloudinary...</div>
                    </div>
                  ) : (
                    <div className="dropzone-content">
                      <div className="dropzone-icon">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                          <rect x="3" y="3" width="18" height="18" rx="3" ry="3" />
                          <circle cx="8.5" cy="8.5" r="1.5" />
                          <polyline points="21 15 16 10 5 21" />
                        </svg>
                      </div>
                      <div className="dropzone-primary-text">
                        <span>Click to upload</span> or drag and drop a photo
                      </div>
                      <div className="dropzone-secondary-text">
                        PNG, JPG, WEBP or GIF up to 10MB
                      </div>
                      <div className="cloudinary-pill">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z" />
                        </svg>
                        Cloudinary Storage Enabled
                      </div>
                    </div>
                  )}
                </div>

                <div className="url-toggle-wrap">
                  <button
                    type="button"
                    className="url-toggle-btn"
                    onClick={() => setShowUrlInput(!showUrlInput)}
                  >
                    {showUrlInput ? 'Hide image URL input' : 'Or paste a direct image URL instead'}
                  </button>
                </div>

                {showUrlInput && (
                  <div style={{ marginTop: '12px' }}>
                    <Input
                      label="Image Web URL"
                      type="url"
                      placeholder="https://example.com/item-photo.jpg"
                      value={formData.imageUrl}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormData((prev) => ({ ...prev, imageUrl: val }));
                        setImagePreview(val);
                      }}
                      helperText="Paste a publicly reachable URL to an image"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="form-actions-bar">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => onNavigate('my-requests')}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={submitting}
            >
              {submitting ? 'Submitting Request...' : 'Submit Request'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
