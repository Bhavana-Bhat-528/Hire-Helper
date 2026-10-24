import { useState, useEffect } from 'react';
import './SubmitRequest.css';
import Card from '../components/common/Card/Card.jsx';
import Button from '../components/common/Button/Button.jsx';
import Input from '../components/common/Input/Input.jsx';
import api from '../utils/api.js';

const CATEGORIES = [
  'Plumbing',
  'Electrical',
  'Cleaning',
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
  const getInitialDeadline = () => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    d.setHours(12, 0, 0, 0);
    return d.toISOString().slice(0, 16);
  };

  const [formData, setFormData] = useState({
    title: '',
    category: preselectedCategory || 'Cleaning',
    description: '',
    budget: '',
    deadline: getInitialDeadline(),
    location: '',
  });

  const [targetProvider, setTargetProvider] = useState(preselectedProvider || null);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState(null);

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
      newErrors.budget = 'Please enter an estimated budget';
    } else if (Number(formData.budget) < 0 || isNaN(Number(formData.budget))) {
      newErrors.budget = 'Budget must be a non-negative number';
    }

    if (!formData.deadline) {
      newErrors.deadline = 'Preferred deadline date and time is required';
    } else {
      const deadlineDate = new Date(formData.deadline);
      if (isNaN(deadlineDate.getTime()) || deadlineDate.getTime() <= Date.now()) {
        newErrors.deadline = 'Deadline must be in the future (at least 1 hour from now)';
      }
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError(null);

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
        requestedProviderId: targetProvider ? (targetProvider.id || targetProvider._id) : null,
      };

      const response = await api.post('/tasks', payload);

      if (response && response.success) {
        showToast(
          targetProvider
            ? `Service request created and sent to ${targetProvider.name}! Waiting for provider to respond.`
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
              label="Estimated Budget ($ USD) *"
              type="number"
              min="0"
              step="5"
              placeholder="e.g. 150"
              value={formData.budget}
              onChange={(e) => handleChange('budget', e.target.value)}
              error={errors.budget}
              helperText="Estimated price for work and materials"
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
              label="Service Location or Neighborhood"
              type="text"
              placeholder="e.g. Downtown, 4th Ave Apt 5B"
              value={formData.location}
              onChange={(e) => handleChange('location', e.target.value)}
              helperText="Providers use this to check service area"
            />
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
