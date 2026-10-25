import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

/**
 * Checks whether Cloudinary credentials have been populated in the environment.
 */
export const isCloudinaryConfigured = () => {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  return Boolean(
    CLOUDINARY_CLOUD_NAME &&
    CLOUDINARY_API_KEY &&
    CLOUDINARY_API_SECRET &&
    !CLOUDINARY_CLOUD_NAME.includes('your_') &&
    !CLOUDINARY_API_KEY.includes('your_')
  );
};

/**
 * Streams an in-memory buffer to Cloudinary
 * @param {Buffer} buffer - File buffer
 * @param {string} folder - Target Cloudinary folder
 * @returns {Promise<object>} Cloudinary upload result
 */
export const uploadImageStream = (buffer, folder = 'hire-helper') => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    uploadStream.end(buffer);
  });
};

/**
 * Fallback to local storage if Cloudinary is not configured yet or fails
 * @param {Buffer} buffer - File buffer
 * @param {string} originalname - Original file name
 * @param {string} prefix - Subfolder or filename prefix
 * @returns {Promise<string>} Public URL path
 */
export const saveLocallyFallback = async (buffer, originalname, prefix = 'img') => {
  const uploadsDir = path.join(__dirname, '..', 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const ext = path.extname(originalname) || '.jpg';
  const cleanBase = path.basename(originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `${prefix}-${Date.now()}-${cleanBase || 'file'}${ext}`;
  const filePath = path.join(uploadsDir, filename);

  await fs.promises.writeFile(filePath, buffer);
  return `/uploads/${filename}`;
};

export default cloudinary;
