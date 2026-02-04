import { Server } from "socket.io";

export const config = {
  api: {
    bodyParser: false,
  },
};

const ioHandler = (req, res) => {
  if (!res.socket.server.io) {
    console.log("*Starting Socket.io Server*");

    const httpServer = res.socket.server;
    const io = new Server(httpServer, {
      path: "/api/socket/io",
      addTrailingSlash: false,
    });

    io.on("connection", (socket) => {
      // JOIN ROOM
      socket.on("join_room", (room) => {
        socket.join(room);
        console.log(`User joined room: ${room}`);
      });

      // NEW MESSAGE (Sent after DB save)
      socket.on("new_message", (data) => {
        // Broadcast to everyone in room EXCEPT sender
        socket.to(data.course).emit("receive_message", data);
      });

      // EDIT MESSAGE
      socket.on("update_message", (data) => {
        socket.to(data.course).emit("receive_update", data);
      });

      // DELETE MESSAGE
      socket.on("delete_message", (data) => {
        socket.to(data.courseId).emit("receive_delete", data.messageId);
      });
    });

    res.socket.server.io = io;
  }
  res.end();
};

export default ioHandler;