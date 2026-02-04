import express from "express";
import { v2 as cloudinary } from "cloudinary";
import formidable from "formidable";
import Message from "../../models/Message.js"; 

const router = express.Router();

// ======================================================
// 1. UPLOAD ROUTE (With 10MB Restriction)
// ======================================================
router.post("/upload", async (req, res) => {
  // Configure formidable with specific limits
  const form = formidable({ 
    multiples: false,
    maxFileSize: 10 * 1024 * 1024, // 10 MB in bytes
    keepExtensions: true // Keeps .pdf, .ppt, .mp4 extensions
  });

  form.parse(req, async (err, fields, files) => {
    // 1. Handle File Size Errors explicitly
    if (err) {
      // Formidable specific error code for size limit is often 1009 or recognizable by message
      if (err.httpCode === 413 || err.code === 1009 || err.toString().includes("maxFileSize")) {
        return res.status(413).json({ error: "File too large. Maximum limit is 10MB." });
      }
      return res.status(500).json({ error: "File parse error" });
    }

    // Handle file object (formidable v2/v3 compatibility)
    const file = files.file?.[0] || files.file; 

    if (!file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    try {
      // 2. Upload to Cloudinary
      // resource_type: "auto" is CRITICAL here. 
      // It allows Cloudinary to automatically detect if it's a PDF (image), PPT (raw), or Video.
      const data = await cloudinary.uploader.upload(file.filepath, {
        folder: "college-chat-app",
        resource_type: "auto", // Automatically handles images, videos, PDFs, and raw files
      });

      res.status(200).json({ 
        url: data.secure_url, 
        public_id: data.public_id,
        // Optional: Send back the detected format so your frontend knows if it's a video or image
        format: data.format, 
        resource_type: data.resource_type 
      });

    } catch (uploadErr) {
      console.error("Cloudinary Error:", uploadErr);
      res.status(500).json({ error: "Cloudinary upload failed" });
    }
  });
});

// ======================================================
// 2. DYNAMIC ROUTES (Unchanged)
// ======================================================

// GET MESSAGES
router.get("/:courseId", async (req, res) => {
  try {
    const { courseId } = req.params;
    
    if (courseId === "upload") return res.status(400).json({ error: "Invalid ID" });

    const messages = await Message.find({ 
        course: courseId, 
        isDeleted: false 
    })
    .sort({ createdAt: 1 }) 
    .populate("sender", "name profile_image user_id"); 

    res.status(200).json(messages);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// SEND MESSAGE
router.post("/:courseId", async (req, res) => {
  try {
    const { courseId } = req.params;
    
    if (courseId === "upload") return; 

    const { 
      senderId, 
      content, 
      messageType, 
      attachmentUrl, 
      attachmentPublicId 
    } = req.body;

    const newMessage = await Message.create({
      course: courseId,
      sender: senderId,
      content,
      messageType: messageType || "text",
      attachmentUrl,
      attachmentPublicId
    });

    await newMessage.populate("sender", "name profile_image user_id");
    
    res.status(201).json(newMessage);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// EDIT MESSAGE
router.put("/message/:messageId", async (req, res) => {
  try {
    const { messageId } = req.params;
    const { content, userId } = req.body;

    const message = await Message.findById(messageId);
    if (!message) return res.status(404).json({ error: "Message not found" });

    if (message.sender.toString() !== userId) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    message.content = content;
    message.isEdited = true;
    await message.save();
    
    await message.populate("sender", "name profile_image user_id");
    res.status(200).json(message);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE MESSAGE
router.delete("/message/:messageId", async (req, res) => {
  try {
    const { messageId } = req.params;
    const { userId } = req.body; 

    const message = await Message.findById(messageId);
    if (!message) return res.status(404).json({ error: "Message not found" });

    if (message.sender.toString() !== userId) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    message.isDeleted = true;
    await message.save();

    res.status(200).json({ message: "Message deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;