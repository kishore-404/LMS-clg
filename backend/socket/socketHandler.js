import { Server } from "socket.io";

export default function socketHandler(server) {
  const io = new Server(server, {
    // FIX: Match the path defined in your frontend (ChatRoom.tsx)
    path: "/api/socket/io", 
    cors: {
      origin: "http://localhost:5173", // Match your frontend URL
      methods: ["GET", "POST"],
      credentials: true
    },
  });

  io.on("connection", (socket) => {
    console.log(`Socket Connected: ${socket.id}`);

    // Join Course Room
    socket.on("join_room", (courseId) => {
      socket.join(courseId);
      console.log(`User joined room: ${courseId}`);
    });

    // Handle New Message
    socket.on("new_message", (data) => {
      // Broadcast to everyone in the room EXCEPT the sender
      socket.to(data.course).emit("receive_message", data);
    });

    // Handle Update
    socket.on("update_message", (data) => {
      socket.to(data.course).emit("receive_update", data);
    });

    // Handle Delete
    socket.on("delete_message", (data) => {
      socket.to(data.courseId).emit("receive_delete", data.messageId);
    });

    socket.on("disconnect", () => {
      console.log("User Disconnected", socket.id);
    });
  });

  return io;
}