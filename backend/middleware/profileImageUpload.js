import multer from 'multer';

const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (!allowedTypes.has(file.mimetype.toLowerCase())) {
      callback(new Error('Upload a JPEG, PNG, or WEBP image.'));
      return;
    }
    callback(null, true);
  },
});

function hasValidImageSignature(file) {
  const buffer = file.buffer;
  if (file.mimetype === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (file.mimetype === 'image/png') {
    return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  return buffer.length >= 12
    && buffer.toString('ascii', 0, 4) === 'RIFF'
    && buffer.toString('ascii', 8, 12) === 'WEBP';
}

export const uploadProfileImage = (req, res, next) => {
  upload.single('image')(req, res, (error) => {
    if (error) {
      return res.status(error instanceof multer.MulterError ? 400 : 415).json({
        message: error.code === 'LIMIT_FILE_SIZE'
          ? 'Images must be 5 MB or smaller.'
          : error.message,
      });
    }
    if (req.file && !hasValidImageSignature(req.file)) {
      return res.status(415).json({ message: 'The uploaded file is not a valid JPEG, PNG, or WEBP image.' });
    }
    return next();
  });
};
