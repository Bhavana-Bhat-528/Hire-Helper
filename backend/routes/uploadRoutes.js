import express from 'express';
import { uploadSingleImage } from '../middleware/upload.js';
import { authMiddleware } from '../middleware/auth.js';
import { isCloudinaryConfigured, uploadImageStream, saveLocallyFallback } from '../config/cloudinary.js';

const router = express.Router();

/**
 * POST /api/upload
 * Expects multipart/form-data with field 'image' and optional field 'type' ('task' or 'avatar')
 */
router.post('/', authMiddleware, (req, res) => {
  uploadSingleImage(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ success: false, message: err.message });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No image file uploaded. Please select an image.' });
    }

    try {
      const type = req.body?.type || req.query?.type || 'task';
      const folder = type === 'avatar' ? 'hire-helper/avatars' : 'hire-helper/tasks';

      if (isCloudinaryConfigured()) {
        try {
          const result = await uploadImageStream(req.file.buffer, folder);
          return res.status(200).json({
            success: true,
            imageUrl: result.secure_url,
            provider: 'cloudinary',
            message: 'Image uploaded to Cloudinary successfully',
          });
        } catch (cloudErr) {
          console.warn('Cloudinary upload failed, using local storage fallback:', cloudErr.message);
          const localUrl = await saveLocallyFallback(req.file.buffer, req.file.originalname, type);
          return res.status(200).json({
            success: true,
            imageUrl: localUrl,
            provider: 'local',
            message: `Image saved locally. (Cloudinary failed: ${cloudErr.message})`,
          });
        }
      } else {
        const localUrl = await saveLocallyFallback(req.file.buffer, req.file.originalname, type);
        return res.status(200).json({
          success: true,
          imageUrl: localUrl,
          provider: 'local',
          message: 'Image saved locally. Add CLOUDINARY_* keys to .env to upload to Cloudinary.',
        });
      }
    } catch (uploadError) {
      console.error('Image upload error:', uploadError);
      return res.status(500).json({
        success: false,
        message: uploadError.message || 'Server error processing image upload',
      });
    }
  });
});

export default router;
