import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Explicitly load backend/.env using directory path, then fallback to current working directory
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();
