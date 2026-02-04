import express from 'express';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import dotenv from 'dotenv';
import path from 'path'; // Import 'path' to help with extensions
import { protect } from '../../middleware/authMiddleware.js'; 

dotenv.config();

const router = express.Router();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: async (req, file) => {
    console.log(`Uploading: ${file.originalname} | MimeType: ${file.mimetype}`);

    // 1. Determine if it's an image
    const isImage = 
      file.mimetype.startsWith('image/') && 
      !file.mimetype.includes('pdf'); // Double check it's not a mislabeled PDF

    // 2. Generate a clean filename with the extension
    // Example: "my-assignment" + "-" + "123456789" + ".pdf"
    const fileExt = path.extname(file.originalname); // gets .pdf, .docx, etc.
    const fileName = path.basename(file.originalname, fileExt); // gets name without ext
    const publicId = `${fileName}-${Date.now()}${fileExt}`; // Manually add ext

    return {
      folder: 'lms_assignments',
      
      // Force 'raw' for non-images so strict security doesn't block downloads
      resource_type: isImage ? 'image' : 'raw', 
      
      // CRITICAL FIX: Manually set the public_id WITH the extension.
      // This ensures the Cloudinary URL ends in .pdf/.docx
      public_id: publicId, 
    };
  },
});

const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

router.post('/', protect, upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No file uploaded' });
  }

  res.status(200).json({ 
    message: 'File uploaded successfully',
    file_url: req.file.path, 
    file_name: req.file.originalname,
    file_type: req.file.mimetype
  });
});

export default router;