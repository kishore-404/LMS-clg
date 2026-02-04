import dbConnect from "../../../lib/dbConnect";
import Message from "../../../models/Message";

export default async function handler(req, res) {
  await dbConnect();
  const { messageId } = req.query;

  // EDIT MESSAGE
  if (req.method === "PUT") {
    try {
      const { content, userId } = req.body;
      const message = await Message.findById(messageId);

      if (!message) return res.status(404).json({ error: "Message not found" });
      if (message.sender.toString() !== userId) return res.status(403).json({ error: "Unauthorized" });

      message.content = content;
      message.isEdited = true;
      await message.save();

      return res.status(200).json({ success: true, data: message });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }

  // DELETE MESSAGE
  if (req.method === "DELETE") {
    try {
      // In DELETE requests, bodies are tricky. Use headers or query if body fails, 
      // but standard Fetch supports body in DELETE.
      const { userId } = req.body; 
      const message = await Message.findById(messageId);

      if (!message) return res.status(404).json({ error: "Message not found" });
      if (message.sender.toString() !== userId) return res.status(403).json({ error: "Unauthorized" });

      // Soft delete
      message.isDeleted = true;
      await message.save();

      return res.status(200).json({ success: true, message: "Deleted" });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }
}