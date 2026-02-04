import dbConnect from "../../../lib/dbConnect";
import Message from "../../../models/Message";
import User from "../../../models/User"; // Import User to populate data

export default async function handler(req, res) {
  await dbConnect();

  if (req.method === "GET") {
    try {
      const { courseId } = req.query;
      if (!courseId) return res.status(400).json({ error: "Course ID required" });

      // Fetch active messages
      const messages = await Message.find({ 
          course: courseId, 
          isDeleted: false 
      })
      .sort({ createdAt: 1 }) // Oldest first
      .populate("sender", "name profile_image user_id");

      return res.status(200).json({ success: true, data: messages });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === "POST") {
    try {
      const { 
        courseId, 
        senderId, 
        content, 
        messageType, 
        attachmentUrl, 
        attachmentPublicId 
      } = req.body;

      // Create new message
      const newMessage = await Message.create({
        course: courseId,
        sender: senderId,
        content: content,
        messageType: messageType || "text",
        attachmentUrl: attachmentUrl || null,
        attachmentPublicId: attachmentPublicId || null,
      });

      // Populate sender info for the UI
      await newMessage.populate("sender", "name profile_image user_id");

      return res.status(201).json({ success: true, data: newMessage });
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: "Method Not Allowed" });
}