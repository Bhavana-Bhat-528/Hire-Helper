import { useState, useEffect, useRef } from 'react';
import {
  UserCheck,
  AlertCircle,
  UploadCloud,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import './SubmitRequest.css';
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
        newErrors.deadline = 'Deadline must be in the future';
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
          showToast('Task photo attached successfully!');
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
            : 'Service request posted successfully!'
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
      <div className="submit-header-intro">
        <h2>Post a Service Request</h2>
        <p>
          Share what you need help with so local service providers can review the details and offer assistance.
        </p>
      </div>

      <div className="submit-form-card">
        {serverError && (
          <div className="submission-error-banner">
            <AlertCircle size={16} />
            <span>{serverError}</span>
          </div>
        )}

        {targetProvider && (
          <div className="preselected-provider-banner">
            <div className="preselected-provider-left">
              <UserCheck size={16} />
              <span>
                <strong>Direct Request:</strong> Sending directly to {targetProvider.name}
              </span>
            </div>
            <button
              type="button"
              className="preselected-clear-btn"
              onClick={() => setTargetProvider(null)}
            >
              Post as open request instead
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          {/* Section 1: Task Details */}
          <div className="form-section-block">
            <div>
              <h3 className="form-section-title">1. What do you need help with?</h3>
              <p className="form-section-subtitle">
                A clear title and description help the right specialist respond faster.
              </p>
            </div>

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

              <Input
                label="Estimated Budget (₹ INR) *"
                type="number"
                min="0"
                step="50"
                placeholder="e.g. 1500"
                value={formData.budget}
                onChange={(e) => handleChange('budget', e.target.value)}
                error={errors.budget}
                helperText="Expected budget in Indian Rupees"
                required
              />
            </div>

            <Input
              as="textarea"
              rows={4}
              label="Detailed Description *"
              placeholder="Describe the task, access instructions, or any materials needed..."
              value={formData.description}
              onChange={(e) => handleChange('description', e.target.value)}
              error={errors.description}
              required
            />
          </div>

          {/* Section 2: Timing & Location */}
          <div className="form-section-block">
            <div>
              <h3 className="form-section-title">2. When and where?</h3>
              <p className="form-section-subtitle">
                Let providers know your preferred completion time and neighborhood.
              </p>
            </div>

            <div className="form-grid-two">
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

              <Input
                label="Service Location or Neighborhood *"
                type="text"
                placeholder="e.g. Indiranagar, 12th Main"
                value={formData.location}
                onChange={(e) => handleChange('location', e.target.value)}
                error={errors.location}
                helperText="Used by providers to check service area"
                required
              />
            </div>
          </div>

          {/* Section 3: Photo Upload */}
          <div className="form-section-block">
            <div>
              <h3 className="form-section-title">3. Add a photo (optional)</h3>
              <p className="form-section-subtitle">
                A quick photo helps providers bring the right tools and give accurate estimates.
              </p>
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
                      <span>Uploading...</span>
                    </div>
                  )}
                </div>

                <div className="photo-preview-details">
                  <div>
                    {uploadingImage ? (
                      <span className="badge-loading">Uploading photo...</span>
                    ) : (
                      <span className="badge-ready">
                        <CheckCircle2 size={14} />
                        <span>Photo attached {uploadProvider === 'cloudinary' ? '(Cloudinary)' : ''}</span>
                      </span>
                    )}
                  </div>
                  <p className="photo-preview-hint">This photo will be visible to providers reviewing your request.</p>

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
                      <Trash2 size={13} />
                      <span>Remove</span>
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <div
                  className={`photo-dropzone ${isDragOver ? 'drag-active' : ''}`}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => !uploadingImage && fileInputRef.current?.click()}
                >
                  <div className="dropzone-content">
                    <UploadCloud size={28} strokeWidth={1.6} className="dropzone-icon" />
                    <div className="dropzone-primary-text">
                      <span>Click to upload</span> or drag and drop a photo
                    </div>
                    <div className="dropzone-secondary-text">
                      PNG, JPG, WEBP or GIF up to 10MB
                    </div>
                  </div>
                </div>

                <div className="url-toggle-wrap">
                  <button
                    type="button"
                    className="url-toggle-btn"
                    onClick={() => setShowUrlInput(!showUrlInput)}
                  >
                    {showUrlInput ? 'Hide image URL input' : 'Or paste a direct image URL'}
                  </button>
                </div>

                {showUrlInput && (
                  <div style={{ marginTop: '10px' }}>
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
              {submitting ? 'Submitting...' : 'Submit Request'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
