import React, { useState, useEffect, useRef } from "react";
import io, { Socket } from "socket.io-client";
import { format } from "timeago.js";
import {
  Send,
  Image as ImageIcon,
  MoreVertical,
  Trash2,
  Edit2,
  X,
  Paperclip,
  Loader2,
  FileText,
  Download,
  CheckCheck
} from "lucide-react";

// Import your centralized API service
import api, { getStudentProfile } from "../../api/StudentApi";

// --- TYPES & INTERFACES ---
interface User {
  _id: string;
  name: string;
  profile_image?: string;
}

interface Message {
  _id: string;
  content: string;
  sender: User;
  course: string;
  messageType: "text" | "image" | "file";
  attachmentUrl?: string;
  attachmentPublicId?: string; // stored for deletion management if needed
  isEdited: boolean;
  isDeleted: boolean;
  createdAt: string;
}

interface CurrentUser {
  _id: string;
  name: string;
  profile_image: string;
  courseId: string;
}

// --- CONFIGURATION ---
const SOCKET_URL = "http://localhost:5000";
const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

// --- HELPER ---
const getAvatarUrl = (path?: string, name?: string) => {
  if (path) {
    return path.startsWith("http") ? path : `${API_BASE}${path}`;
  }
  return `https://ui-avatars.com/api/?name=${name || "User"}&background=random&color=fff`;
};

export default function ChatRoom() {
  // State
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  // Real User Data State
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [connectionStatus, setConnectionStatus] = useState<"connected" | "disconnected">("disconnected");

  // Refs
  const socket = useRef<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 1. FETCH USER PROFILE
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await getStudentProfile();
        // Handle different response structures based on your API
        const data = response.profile || response;
        
        // robustly get course ID
        const cId = typeof data.course === 'object' ? data.course?._id : data.course;

        if (data && cId) {
          setCurrentUser({
            _id: data._id,
            name: data.name,
            profile_image: data.profile_image,
            courseId: cId,
          });
        }
      } catch (error) {
        console.error("Failed to fetch user profile", error);
      } finally {
        setLoadingProfile(false);
      }
    };
    fetchProfile();
  }, []);

  // 2. SOCKET & HISTORY
  useEffect(() => {
    if (!currentUser || !currentUser.courseId) return;

    // A. Connect
    socket.current = io(SOCKET_URL, {
      path: "/api/socket/io",
      withCredentials: true,
    });

    socket.current.on("connect", () => setConnectionStatus("connected"));
    socket.current.on("disconnect", () => setConnectionStatus("disconnected"));
    
    socket.current.emit("join_room", currentUser.courseId);

    // B. Listeners
    socket.current.on("receive_message", (data: Message) => {
      setMessages((prev) => [...prev, data]);
      scrollToBottom();
    });

    socket.current.on("receive_update", (updatedMsg: Message) => {
      setMessages((prev) =>
        prev.map((m) => (m._id === updatedMsg._id ? updatedMsg : m))
      );
    });

    socket.current.on("receive_delete", (messageId: string) => {
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
    });

    // C. Fetch History
    const fetchHistory = async () => {
      try {
        const res = await api.get(`/chat/${currentUser.courseId}`);
        setMessages(res.data);
        // Initial scroll to bottom after loading history
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "auto" }), 100);
      } catch (err) {
        console.error("Failed to load chat history", err);
      }
    };
    fetchHistory();

    return () => {
      if (socket.current) socket.current.disconnect();
    };
  }, [currentUser]);

  // Helper: Smooth scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // 3. HANDLERS
  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!newMessage.trim() && !file) || !currentUser) return;

    // A. Edit Mode
    if (editingMessage) {
      try {
        const res = await api.put(`/chat/message/${editingMessage._id}`, {
          content: newMessage,
          userId: currentUser._id,
        });
        setMessages((prev) =>
          prev.map((m) => (m._id === editingMessage._id ? res.data : m))
        );
        socket.current?.emit("update_message", res.data);
        setEditingMessage(null);
        setNewMessage("");
      } catch (err) {
        console.error("Edit failed", err);
      }
      return;
    }

    // B. Send New Message
    setIsUploading(true);
    let attachmentUrl = null;
    let attachmentPublicId = null;
    let messageType = "text";

    try {
      if (file) {
        const formData = new FormData();
        formData.append("file", file);
        const uploadRes = await api.post(`/chat/upload`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        attachmentUrl = uploadRes.data.url;
        attachmentPublicId = uploadRes.data.public_id;
        // Simple type detection based on file MIME
        messageType = file.type.startsWith("image/") ? "image" : "file";
      }

      const payload = {
        courseId: currentUser.courseId,
        senderId: currentUser._id,
        content: newMessage,
        messageType,
        attachmentUrl,
        attachmentPublicId,
      };

      const res = await api.post(`/chat/${currentUser.courseId}`, payload);
      socket.current?.emit("new_message", res.data);
      
      setMessages((prev) => [...prev, res.data]);
      setNewMessage("");
      setFile(null);
      scrollToBottom();
      
      // Reset file input
      if(fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      console.error("Send failed", err);
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (messageId: string) => {
    if (!currentUser || !window.confirm("Are you sure you want to delete this message?")) return;
    try {
      await api.delete(`/chat/message/${messageId}`, {
        data: { userId: currentUser._id },
      });
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
      socket.current?.emit("delete_message", {
        courseId: currentUser.courseId,
        messageId,
      });
    } catch (err) {
      console.error("Delete failed", err);
    }
  };

  // --- SUB-COMPONENTS ---
  const FileAttachment = ({ url, isMe }: { url: string; isMe: boolean }) => (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`flex items-center gap-3 p-3 rounded-xl border mb-2 transition-colors ${
        isMe 
          ? "bg-white/10 border-white/20 text-white hover:bg-white/20" 
          : "bg-gray-50 border-gray-200 text-gray-800 hover:bg-gray-100"
      }`}
    >
      <div className={`p-2 rounded-lg ${isMe ? "bg-white/20" : "bg-blue-100 text-blue-600"}`}>
        <FileText size={20} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate max-w-[150px]">Attachment</p>
        <p className={`text-xs ${isMe ? "text-blue-100" : "text-gray-500"}`}>Click to download</p>
      </div>
      <Download size={16} className={isMe ? "text-blue-100" : "text-gray-400"} />
    </a>
  );

  // --- RENDER ---
  if (loadingProfile) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
          <p className="text-sm text-gray-500 font-medium">Loading secure chat...</p>
        </div>
      </div>
    );
  }

  if (!currentUser?.courseId) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50 p-4">
        <div className="text-center max-w-md w-full bg-white p-8 rounded-2xl shadow-xl border border-gray-100">
          <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <X className="text-red-500" size={32} />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">Access Restricted</h3>
          <p className="text-gray-500">You must be assigned to a course to access the group chat.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen max-h-screen bg-gray-50 sm:p-4">
      <div className="flex-1 flex flex-col bg-white sm:rounded-2xl sm:shadow-xl sm:border border-gray-200 overflow-hidden relative">
        
        {/* HEADER */}
        <header className="px-6 py-4 bg-white border-b border-gray-100 flex items-center justify-between sticky top-0 z-10 backdrop-blur-sm bg-white/90">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold border-2 border-white shadow-sm">
                #
              </div>
              <span className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white ${connectionStatus === 'connected' ? 'bg-green-500' : 'bg-orange-500'}`}></span>
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900 leading-tight">Class Discussion</h2>
              <p className="text-xs text-gray-500 font-medium flex items-center gap-1">
                {messages.length} messages &bull; {currentUser.name}
              </p>
            </div>
          </div>
        </header>

        {/* MESSAGES AREA */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 scroll-smooth bg-slate-50">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-400 opacity-60">
              <Send size={48} className="mb-4 text-gray-300" />
              <p>No messages yet. Start the conversation!</p>
            </div>
          ) : (
            messages.map((msg, index) => {
              const isMe = msg.sender._id === currentUser._id;
              const isSequence = index > 0 && messages[index - 1].sender._id === msg.sender._id;

              return (
                <div 
                  key={msg._id} 
                  className={`group flex w-full ${isMe ? "justify-end" : "justify-start"} ${isSequence ? "mt-1" : "mt-4"}`}
                >
                  <div className={`flex max-w-[85%] sm:max-w-[70%] gap-2 ${isMe ? "flex-row-reverse" : "flex-row"}`}>
                    
                    {/* Avatar (only show for first in sequence) */}
                    {!isMe && (
                      <div className="w-8 flex-shrink-0 flex flex-col justify-end">
                        {!isSequence ? (
                           <img
                             // Fixed the source attribute here!
                             src={getAvatarUrl(msg.sender.profile_image, msg.sender.name)}
                             alt="Avatar"
                             className="w-8 h-8 rounded-full object-cover shadow-sm border border-gray-200"
                           />
                        ) : <div className="w-8" />}
                      </div>
                    )}

                    {/* Message Bubble */}
                    <div className={`relative flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                      {!isMe && !isSequence && (
                        <span className="text-[11px] text-gray-500 ml-1 mb-1 font-semibold">{msg.sender.name}</span>
                      )}

                      <div
                        className={`px-4 py-3 shadow-sm text-[15px] leading-relaxed break-words relative
                        ${
                          isMe
                            ? "bg-indigo-600 text-white rounded-2xl rounded-tr-sm"
                            : "bg-white text-gray-800 border border-gray-100 rounded-2xl rounded-tl-sm"
                        }`}
                      >
                        {/* Attachments */}
                        {msg.attachmentUrl && (
                          <div className="mb-2">
                            {msg.messageType === "image" ? (
                              <img
                                src={msg.attachmentUrl}
                                alt="Shared"
                                className="max-w-full sm:max-w-xs rounded-lg cursor-pointer hover:opacity-95 transition-opacity border border-white/10"
                                onClick={() => window.open(msg.attachmentUrl!, "_blank")}
                              />
                            ) : (
                              <FileAttachment url={msg.attachmentUrl} isMe={isMe} />
                            )}
                          </div>
                        )}

                        {/* Text Content */}
                        {msg.content && <p className="whitespace-pre-wrap">{msg.content}</p>}
                        
                        {/* Meta Data */}
                        <div className={`flex items-center justify-end gap-1 mt-1 ${isMe ? "text-indigo-200" : "text-gray-400"}`}>
                          <span className="text-[10px]">{format(msg.createdAt)}</span>
                          {msg.isEdited && <span className="text-[10px] italic">(edited)</span>}
                          {isMe && <CheckCheck size={12} className="opacity-70" />}
                        </div>
                      </div>

                      {/* Actions Menu (Hover Only) */}
                      {isMe && (
                        <div className="absolute top-0 -left-8 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col gap-1">
                           <button
                             onClick={() => setActiveMenu(activeMenu === msg._id ? null : msg._id)}
                             className="p-1 hover:bg-gray-200 rounded-full text-gray-400 hover:text-gray-600"
                           >
                             <MoreVertical size={14} />
                           </button>
                           {activeMenu === msg._id && (
                             <div className="absolute top-6 right-0 bg-white shadow-lg border rounded-lg z-20 w-28 overflow-hidden py-1 animate-in fade-in zoom-in-95 duration-100">
                               <button onClick={() => { startEdit(msg); setActiveMenu(null); }} className="w-full text-left px-3 py-2 text-xs hover:bg-gray-50 flex items-center gap-2 text-gray-700">
                                 <Edit2 size={12} /> Edit
                               </button>
                               <button onClick={() => handleDelete(msg._id)} className="w-full text-left px-3 py-2 text-xs hover:bg-red-50 flex items-center gap-2 text-red-600">
                                 <Trash2 size={12} /> Delete
                               </button>
                             </div>
                           )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          {/* Scroll Anchor */}
          <div ref={messagesEndRef} />
        </div>

        {/* INPUT AREA */}
        <div className="bg-white p-4 border-t border-gray-100">
          <div className="max-w-4xl mx-auto w-full">
            
            {/* File Preview */}
            {file && (
              <div className="flex items-center gap-3 mb-3 p-3 bg-indigo-50 rounded-xl border border-indigo-100 w-fit animate-in slide-in-from-bottom-2">
                <div className="p-2 bg-white rounded-lg text-indigo-600 shadow-sm">
                  {file.type.startsWith("image/") ? <ImageIcon size={20} /> : <FileText size={20} />}
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-medium text-indigo-900 truncate max-w-[200px]">{file.name}</span>
                  <span className="text-xs text-indigo-500">{(file.size / 1024).toFixed(1)} KB</span>
                </div>
                <button onClick={() => { setFile(null); if(fileInputRef.current) fileInputRef.current.value = ""; }} className="p-1 hover:bg-indigo-100 rounded-full text-indigo-400 hover:text-red-500 ml-2 transition-colors">
                  <X size={16} />
                </button>
              </div>
            )}

            {/* Edit Indicator */}
            {editingMessage && (
              <div className="flex items-center justify-between mb-2 px-4 py-2 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                <span className="font-semibold flex items-center gap-2">
                  <Edit2 size={12} /> Editing message
                </span>
                <button onClick={() => { setEditingMessage(null); setNewMessage(""); }} className="hover:text-amber-900 font-bold px-2">Cancel</button>
              </div>
            )}

            {/* Input Form */}
            <form onSubmit={handleSend} className="flex items-end gap-2 bg-gray-50 p-2 rounded-[24px] border border-gray-200 focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500 transition-all shadow-inner">
              <label className="p-3 text-gray-400 hover:text-indigo-600 hover:bg-white rounded-full cursor-pointer transition-all active:scale-95">
                <Paperclip size={20} />
                <input 
                  type="file" 
                  className="hidden" 
                  ref={fileInputRef}
                  onChange={(e) => setFile(e.target.files?.[0] || null)} 
                />
              </label>

              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder={editingMessage ? "Update your message..." : "Type a message..."}
                className="flex-1 py-3 bg-transparent text-gray-800 placeholder-gray-400 focus:outline-none text-sm font-medium"
                autoComplete="off"
              />

              <button
                type="submit"
                disabled={(!newMessage.trim() && !file) || isUploading}
                className={`p-3 rounded-full text-white shadow-md flex items-center justify-center transition-all duration-200
                  ${(!newMessage.trim() && !file) || isUploading
                    ? "bg-gray-300 scale-95 opacity-70 cursor-not-allowed"
                    : "bg-indigo-600 hover:bg-indigo-700 active:scale-90 hover:shadow-lg"
                  }`}
              >
                {isUploading ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} className="ml-0.5" />}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
  
  function startEdit(msg: Message) {
    setEditingMessage(msg);
    setNewMessage(msg.content);
  }
}