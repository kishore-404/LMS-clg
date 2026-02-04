import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
      index: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    // Message text (optional if sending only an image)
    content: {
      type: String,
      trim: true,
      default: "",
    },
    // Type of message
    messageType: {
      type: String,
      enum: ["text", "image", "file"],
      default: "text",
    },
    // Cloudinary Secure URL
    attachmentUrl: {
      type: String,
      default: null,
    },
    // Cloudinary Public ID (For deleting from cloud later)
    attachmentPublicId: {
      type: String,
      default: null,
    },
    // Status flags
    isEdited: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const Message = mongoose.models.Message || mongoose.model("Message", messageSchema);
export default Message;