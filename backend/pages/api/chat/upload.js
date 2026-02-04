import { v2 as cloudinary } from "cloudinary";
import formidable from "formidable";

// Config Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Disable default body parser so Formidable can handle the file
export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const form = formidable({});
    
    // Parse the file
    const [fields, files] = await form.parse(req);
    const file = files.file?.[0];

    if (!file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    // Upload to Cloudinary
    const data = await cloudinary.uploader.upload(file.filepath, {
      folder: "college-chat-app",
      resource_type: "auto",
    });

    // Return the URL to frontend
    return res.status(200).json({ 
      success: true, 
      url: data.secure_url, 
      public_id: data.public_id 
    });

  } catch (error) {
    console.error("Upload Error:", error);
    return res.status(500).json({ error: "Image upload failed" });
  }
}